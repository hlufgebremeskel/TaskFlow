import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import type { AuthConfig } from '../config/auth.config';
import { AuthService, IssuedSession } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import {
  AuthResponseDto,
  CsrfResponseDto,
  MessageResponseDto,
  ProfileResponseDto,
} from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  private readonly authConfig: AuthConfig;
  private readonly apiPrefix: string;

  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    this.authConfig = this.configService.getOrThrow<AuthConfig>('auth');
    this.apiPrefix = this.configService.get<string>('app.apiPrefix', 'api');
  }

  @Public()
  @Get('csrf')
  @ApiOperation({ summary: 'Issue a fresh CSRF token cookie and body token' })
  @ApiResponse({ status: 200, type: CsrfResponseDto })
  getCsrfToken(@Res({ passthrough: true }) res: Response): CsrfResponseDto {
    const csrfToken = this.authService.generateCsrfToken();
    res.cookie('csrf_token', csrfToken, this.buildCsrfCookieOptions());
    return { csrfToken };
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new user account' })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid registration fields' })
  @ApiResponse({ status: 409, description: 'Email is already registered' })
  async register(
    @Body() registerDto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const session = await this.authService.register(registerDto);
    this.attachAuthCookies(res, session);
    return { user: session.user, csrfToken: session.csrfToken };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user and issue HttpOnly cookies' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid email or password' })
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const session = await this.authService.login(loginDto);
    this.attachAuthCookies(res, session);
    return { user: session.user, csrfToken: session.csrfToken };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and renew access session' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or revoked refresh token' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const rawRefreshToken = this.extractRefreshCookie(req);
    try {
      const session = await this.authService.refresh(rawRefreshToken);
      this.attachAuthCookies(res, session);
      return { user: session.user, csrfToken: session.csrfToken };
    } catch (error) {
      this.clearAuthCookies(res);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke refresh session and clear auth cookies' })
  @ApiResponse({ status: 200, type: MessageResponseDto })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MessageResponseDto> {
    const rawRefreshToken = this.extractRefreshCookie(req);
    await this.authService.logout(rawRefreshToken);
    this.clearAuthCookies(res);
    return { message: 'Logged out successfully' };
  }

  @Get('me')
  @ApiCookieAuth('access_token')
  @ApiOperation({ summary: 'Retrieve authenticated current user profile' })
  @ApiResponse({ status: 200, type: ProfileResponseDto })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async getMe(@CurrentUser('id') userId: string): Promise<ProfileResponseDto> {
    const user = await this.authService.getProfile(userId);
    return { user };
  }

  private extractRefreshCookie(req: Request): string | undefined {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const token = cookies?.refresh_token;
    return typeof token === 'string' && token.length > 0 ? token : undefined;
  }

  private attachAuthCookies(res: Response, session: IssuedSession): void {
    res.cookie('access_token', session.accessToken, {
      ...this.buildHttpOnlyCookieOptions('/'),
      maxAge: session.accessMaxAgeMs,
    });

    res.cookie('refresh_token', session.refreshToken, {
      ...this.buildHttpOnlyCookieOptions(`/${this.apiPrefix}/auth`),
      maxAge: session.refreshMaxAgeMs,
    });

    res.cookie('csrf_token', session.csrfToken, {
      ...this.buildCsrfCookieOptions(),
      maxAge: session.refreshMaxAgeMs,
    });
  }

  private clearAuthCookies(res: Response): void {
    res.clearCookie('access_token', this.buildHttpOnlyCookieOptions('/'));
    res.clearCookie(
      'refresh_token',
      this.buildHttpOnlyCookieOptions(`/${this.apiPrefix}/auth`),
    );
    res.clearCookie('csrf_token', this.buildCsrfCookieOptions());
  }

  private buildHttpOnlyCookieOptions(path: string): CookieOptions {
    return {
      httpOnly: true,
      secure: this.authConfig.cookieSecure,
      sameSite: this.authConfig.cookieSameSite,
      path,
    };
  }

  private buildCsrfCookieOptions(): CookieOptions {
    return {
      httpOnly: false,
      secure: this.authConfig.cookieSecure,
      sameSite: this.authConfig.cookieSameSite,
      path: '/',
    };
  }
}
