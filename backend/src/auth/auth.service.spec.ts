import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { DataSource } from 'typeorm';
import { CookieSameSite } from '../config/env.validation';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { RefreshToken } from './entities/refresh-token.entity';

describe('AuthService', () => {
  let authService: AuthService;
  let jwtService: JwtService;
  let mockUsersService: {
    findById: jest.Mock;
    findByEmail: jest.Mock;
    findByEmailWithPassword: jest.Mock;
    create: jest.Mock;
  };
  let mockRefreshRepo: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
  };
  let mockDataSource: { transaction: jest.Mock };

  const authConfig = {
    accessSecret: 'test-access-secret-at-least-32-characters-long',
    accessExpiresIn: '15m',
    refreshSecret: 'test-refresh-secret-at-least-32-characters-long',
    refreshExpiresIn: '7d',
    cookieSecure: false,
    cookieSameSite: CookieSameSite.Lax,
    bcryptSaltRounds: 8,
  };

  const sampleUser: User = {
    id: '11111111-1111-4111-8111-111111111111',
    fullName: 'Alex Morgan',
    email: 'alex@taskflow.dev',
    password: '',
    categories: [],
    tasks: [],
    createdAt: new Date('2026-12-01T10:00:00Z'),
    updatedAt: new Date('2026-12-01T10:00:00Z'),
  };

  beforeEach(async () => {
    sampleUser.password = await bcrypt.hash('StrongPass123', 8);

    mockUsersService = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      findByEmailWithPassword: jest.fn(),
      create: jest.fn(),
    };

    mockRefreshRepo = {
      create: jest.fn((entity: Partial<RefreshToken>) => entity),
      save: jest.fn((entity: Partial<RefreshToken>) => Promise.resolve(entity)),
      findOne: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    mockDataSource = {
      transaction: jest.fn(
        async (
          cb: (manager: {
            getRepository: () => typeof mockRefreshRepo;
          }) => Promise<unknown>,
        ) => cb({ getRepository: () => mockRefreshRepo }),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        JwtService,
        { provide: UsersService, useValue: mockUsersService },
        {
          provide: ConfigService,
          useValue: { getOrThrow: jest.fn().mockReturnValue(authConfig) },
        },
        { provide: DataSource, useValue: mockDataSource },
        {
          provide: getRepositoryToken(RefreshToken),
          useValue: mockRefreshRepo,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    jwtService = module.get<JwtService>(JwtService);
  });

  describe('register', () => {
    it('should hash password, store hashed refresh token, and return safe user profile', async () => {
      mockUsersService.findByEmail.mockResolvedValueOnce(null);
      mockUsersService.create.mockResolvedValueOnce(sampleUser);

      const session = await authService.register({
        fullName: 'Alex Morgan',
        email: 'alex@taskflow.dev',
        password: 'StrongPass123',
      });

      expect(mockUsersService.create).toHaveBeenCalledTimes(1);
      const [[createArg]] = mockUsersService.create.mock.calls as Array<
        [{ passwordHash: string }]
      >;
      expect(createArg.passwordHash).not.toBe('StrongPass123');
      expect(
        await bcrypt.compare('StrongPass123', createArg.passwordHash),
      ).toBe(true);

      expect(mockRefreshRepo.save).toHaveBeenCalledTimes(1);
      const [[savedToken]] = mockRefreshRepo.save.mock.calls as Array<
        [{ tokenHash: string }]
      >;
      expect(savedToken.tokenHash).not.toBe(session.refreshToken);
      expect(savedToken.tokenHash).toBe(
        crypto.createHash('sha256').update(session.refreshToken).digest('hex'),
      );

      expect(session.user).not.toHaveProperty('password');
      expect(session.accessToken).toBeDefined();
      expect(session.refreshToken).toBeDefined();
      expect(session.csrfToken).toHaveLength(64);
    });

    it('should reject duplicate email registration with ConflictException', async () => {
      mockUsersService.findByEmail.mockResolvedValueOnce(sampleUser);

      await expect(
        authService.register({
          fullName: 'Alex Morgan',
          email: 'alex@taskflow.dev',
          password: 'StrongPass123',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('should authenticate valid credentials and issue a new session', async () => {
      mockUsersService.findByEmailWithPassword.mockResolvedValueOnce(
        sampleUser,
      );

      const session = await authService.login({
        email: 'alex@taskflow.dev',
        password: 'StrongPass123',
      });

      expect(session.user.email).toBe('alex@taskflow.dev');
      expect(session.user).not.toHaveProperty('password');
      expect(mockRefreshRepo.save).toHaveBeenCalledTimes(1);
    });

    it('should reject incorrect password with UnauthorizedException', async () => {
      mockUsersService.findByEmailWithPassword.mockResolvedValueOnce(
        sampleUser,
      );

      await expect(
        authService.login({
          email: 'alex@taskflow.dev',
          password: 'WrongPassword99',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject non-existent email with generic UnauthorizedException', async () => {
      mockUsersService.findByEmailWithPassword.mockResolvedValueOnce(null);

      await expect(
        authService.login({
          email: 'unknown@taskflow.dev',
          password: 'StrongPass123',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    it('should rotate a valid refresh token and revoke the previous one', async () => {
      const tokenId = '22222222-2222-4222-8222-222222222222';
      const familyId = '33333333-3333-4333-8333-333333333333';

      const validJwt = await jwtService.signAsync(
        { sub: sampleUser.id, jti: tokenId, familyId, type: 'refresh' },
        { secret: authConfig.refreshSecret, expiresIn: 3600 },
      );

      const storedHash = crypto
        .createHash('sha256')
        .update(validJwt)
        .digest('hex');

      mockRefreshRepo.findOne.mockResolvedValueOnce({
        id: tokenId,
        userId: sampleUser.id,
        familyId,
        tokenHash: storedHash,
        isRevoked: false,
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockUsersService.findById.mockResolvedValueOnce(sampleUser);

      const rotated = await authService.refresh(validJwt);

      expect(rotated.refreshToken).not.toBe(validJwt);
      expect(mockRefreshRepo.update).toHaveBeenCalledWith(
        { id: tokenId, isRevoked: false },
        expect.objectContaining({ isRevoked: true }),
      );
      expect(mockRefreshRepo.save).toHaveBeenCalledTimes(1);
    });

    it('should revoke the entire token family when a revoked refresh token is reused', async () => {
      const tokenId = '22222222-2222-4222-8222-222222222222';
      const familyId = '33333333-3333-4333-8333-333333333333';

      const reusedJwt = await jwtService.signAsync(
        { sub: sampleUser.id, jti: tokenId, familyId, type: 'refresh' },
        { secret: authConfig.refreshSecret, expiresIn: 3600 },
      );

      mockRefreshRepo.findOne.mockResolvedValueOnce({
        id: tokenId,
        userId: sampleUser.id,
        familyId,
        tokenHash: 'ignored',
        isRevoked: true,
        expiresAt: new Date(Date.now() + 60_000),
      });

      await expect(authService.refresh(reusedJwt)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockRefreshRepo.update).toHaveBeenCalledWith(
        { familyId, isRevoked: false },
        expect.objectContaining({ isRevoked: true }),
      );
    });
  });

  describe('logout', () => {
    it('should revoke the session family on logout', async () => {
      const familyId = '33333333-3333-4333-8333-333333333333';
      const refreshJwt = await jwtService.signAsync(
        {
          sub: sampleUser.id,
          jti: '22222222-2222-4222-8222-222222222222',
          familyId,
          type: 'refresh',
        },
        { secret: authConfig.refreshSecret, expiresIn: 3600 },
      );

      await authService.logout(refreshJwt);

      expect(mockRefreshRepo.update).toHaveBeenCalledWith(
        { familyId, isRevoked: false },
        expect.objectContaining({ isRevoked: true }),
      );
    });
  });
});
