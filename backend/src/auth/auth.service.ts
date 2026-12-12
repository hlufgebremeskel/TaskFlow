import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { parseDurationToMs } from '../common/utils/duration.util';
import type { AuthConfig } from '../config/auth.config';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { UserProfileDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshToken } from './entities/refresh-token.entity';
import type {
  AccessTokenPayload,
  RefreshTokenPayload,
} from './interfaces/jwt-payload.interface';

const DUMMY_BCRYPT_HASH =
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export interface IssuedSession {
  user: UserProfileDto;
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  accessMaxAgeMs: number;
  refreshMaxAgeMs: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly authConfig: AuthConfig;
  private readonly accessTtlMs: number;
  private readonly refreshTtlMs: number;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
  ) {
    this.authConfig = this.configService.getOrThrow<AuthConfig>('auth');
    this.accessTtlMs = parseDurationToMs(this.authConfig.accessExpiresIn);
    this.refreshTtlMs = parseDurationToMs(this.authConfig.refreshExpiresIn);
  }

  async register(dto: RegisterDto): Promise<IssuedSession> {
    const existingUser = await this.usersService.findByEmail(dto.email);
    if (existingUser) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(
      dto.password,
      this.authConfig.bcryptSaltRounds,
    );

    let createdUser: User;
    try {
      createdUser = await this.usersService.create({
        fullName: dto.fullName,
        email: dto.email,
        passwordHash,
      });
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string } | undefined)?.code === '23505'
      ) {
        throw new ConflictException(
          'An account with this email already exists.',
        );
      }
      throw error;
    }

    return this.createSession(createdUser);
  }

  async login(dto: LoginDto): Promise<IssuedSession> {
    const user = await this.usersService.findByEmailWithPassword(dto.email);

    if (!user) {
      // Constant-time mitigation against user enumeration via response timing
      await bcrypt.compare(dto.password, DUMMY_BCRYPT_HASH);
      throw new UnauthorizedException('Invalid email or password.');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    return this.createSession(user);
  }

  async refresh(rawRefreshToken?: string): Promise<IssuedSession> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is missing.');
    }

    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        rawRefreshToken,
        {
          secret: this.authConfig.refreshSecret,
        },
      );
    } catch {
      throw new UnauthorizedException('Refresh token is invalid or expired.');
    }

    if (
      payload.type !== 'refresh' ||
      !payload.sub ||
      !payload.jti ||
      !payload.familyId
    ) {
      throw new UnauthorizedException('Malformed refresh token.');
    }

    const storedToken = await this.refreshTokenRepository.findOne({
      where: { id: payload.jti },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Refresh session no longer exists.');
    }

    // Reuse detection: if an already-rotated token is presented again, revoke the entire family
    if (storedToken.isRevoked) {
      this.logger.warn(
        `Refresh token reuse detected for user ${storedToken.userId}, revoking family ${storedToken.familyId}`,
      );
      await this.revokeTokenFamily(storedToken.familyId);
      throw new UnauthorizedException(
        'Refresh token reuse detected. Session has been revoked.',
      );
    }

    const presentedHash = this.hashToken(rawRefreshToken);
    if (
      storedToken.userId !== payload.sub ||
      storedToken.expiresAt.getTime() <= Date.now() ||
      !this.hashesMatch(storedToken.tokenHash, presentedHash)
    ) {
      await this.revokeTokenFamily(storedToken.familyId);
      throw new UnauthorizedException('Refresh token is invalid or expired.');
    }

    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      await this.revokeTokenFamily(storedToken.familyId);
      throw new UnauthorizedException('User account no longer exists.');
    }

    return this.rotateSessionToken(user, storedToken);
  }

  async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }

    try {
      const payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        rawRefreshToken,
        {
          secret: this.authConfig.refreshSecret,
          ignoreExpiration: true,
        },
      );

      if (payload.type === 'refresh' && payload.familyId) {
        await this.revokeTokenFamily(payload.familyId);
      }
    } catch {
      // Invalid or tampered token on logout should still clear client cookies cleanly
    }
  }

  async getProfile(userId: string): Promise<UserProfileDto> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User account no longer exists.');
    }
    return this.toUserProfile(user);
  }

  generateCsrfToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  private async createSession(user: User): Promise<IssuedSession> {
    const familyId = crypto.randomUUID();
    const tokenId = crypto.randomUUID();

    const { accessToken, refreshToken } = await this.signTokenPair(
      user,
      tokenId,
      familyId,
    );

    const tokenEntity = this.refreshTokenRepository.create({
      id: tokenId,
      userId: user.id,
      familyId,
      tokenHash: this.hashToken(refreshToken),
      isRevoked: false,
      revokedAt: null,
      replacedByTokenId: null,
      expiresAt: new Date(Date.now() + this.refreshTtlMs),
    });

    await this.refreshTokenRepository.save(tokenEntity);

    return {
      user: this.toUserProfile(user),
      accessToken,
      refreshToken,
      csrfToken: this.generateCsrfToken(),
      accessMaxAgeMs: this.accessTtlMs,
      refreshMaxAgeMs: this.refreshTtlMs,
    };
  }

  private async rotateSessionToken(
    user: User,
    previousToken: RefreshToken,
  ): Promise<IssuedSession> {
    const newTokenId = crypto.randomUUID();
    const { accessToken, refreshToken } = await this.signTokenPair(
      user,
      newTokenId,
      previousToken.familyId,
    );

    const newRefreshHash = this.hashToken(refreshToken);
    const now = new Date();
    const newExpiresAt = new Date(now.getTime() + this.refreshTtlMs);

    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(RefreshToken);
      await repo.update(
        { id: previousToken.id, isRevoked: false },
        {
          isRevoked: true,
          revokedAt: now,
          replacedByTokenId: newTokenId,
        },
      );

      const nextEntity = repo.create({
        id: newTokenId,
        userId: user.id,
        familyId: previousToken.familyId,
        tokenHash: newRefreshHash,
        isRevoked: false,
        revokedAt: null,
        replacedByTokenId: null,
        expiresAt: newExpiresAt,
      });

      await repo.save(nextEntity);
    });

    return {
      user: this.toUserProfile(user),
      accessToken,
      refreshToken,
      csrfToken: this.generateCsrfToken(),
      accessMaxAgeMs: this.accessTtlMs,
      refreshMaxAgeMs: this.refreshTtlMs,
    };
  }

  private async signTokenPair(
    user: User,
    tokenId: string,
    familyId: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const accessPayload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      type: 'access',
    };

    const refreshPayload: RefreshTokenPayload = {
      sub: user.id,
      jti: tokenId,
      familyId,
      type: 'refresh',
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.authConfig.accessSecret,
        expiresIn: Math.floor(this.accessTtlMs / 1000),
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.authConfig.refreshSecret,
        expiresIn: Math.floor(this.refreshTtlMs / 1000),
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private async revokeTokenFamily(familyId: string): Promise<void> {
    await this.refreshTokenRepository.update(
      { familyId, isRevoked: false },
      { isRevoked: true, revokedAt: new Date() },
    );
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private hashesMatch(storedHash: string, candidateHash: string): boolean {
    const storedBuf = Buffer.from(storedHash, 'utf8');
    const candidateBuf = Buffer.from(candidateHash, 'utf8');
    if (storedBuf.length !== candidateBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(storedBuf, candidateBuf);
  }

  private toUserProfile(user: User): UserProfileDto {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
