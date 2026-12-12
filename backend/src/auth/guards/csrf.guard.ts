import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { Request } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Enforces CSRF defense-in-depth for cookie-based authentication:
 * 1. Validates browser Origin / Referer against configured CORS origins and the API host.
 * 2. Requires a matching Double-Submit CSRF token (X-CSRF-Token header == csrf_token cookie)
 *    for state-changing browser requests authenticated with cookies.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    const originHeader = this.getSingleHeader(request.headers.origin);
    const refererHeader = this.getSingleHeader(request.headers.referer);
    const secFetchSite = this.getSingleHeader(
      request.headers['sec-fetch-site'],
    );

    const serverOrigin = this.resolveServerOrigin(request);
    const allowedOrigins = this.getAllowedOrigins(serverOrigin);

    const requestOrigin = originHeader || this.extractOrigin(refererHeader);
    if (requestOrigin && !allowedOrigins.has(requestOrigin)) {
      throw new ForbiddenException('Origin not allowed by CSRF policy');
    }

    const cookies = (request.cookies || {}) as Record<string, unknown>;
    const hasAuthCookie =
      typeof cookies.access_token === 'string' ||
      typeof cookies.refresh_token === 'string';

    const authHeader = this.getSingleHeader(request.headers.authorization);
    const usesBearerOnly =
      Boolean(authHeader?.startsWith('Bearer ')) && !hasAuthCookie;

    const headerToken =
      this.getSingleHeader(request.headers['x-csrf-token']) ||
      this.getSingleHeader(request.headers['x-xsrf-token']);

    const isBrowserContext = Boolean(originHeader || secFetchSite);
    const isSameOriginSwaggerDocs = this.isSwaggerDocsRequest(
      refererHeader,
      serverOrigin,
    );

    const shouldVerifyCsrfToken =
      Boolean(headerToken) ||
      (hasAuthCookie &&
        isBrowserContext &&
        !usesBearerOnly &&
        !isSameOriginSwaggerDocs);

    if (!shouldVerifyCsrfToken) {
      return true;
    }

    const cookieToken =
      typeof cookies.csrf_token === 'string' ? cookies.csrf_token : undefined;

    if (
      !cookieToken ||
      !headerToken ||
      !this.tokensMatch(cookieToken, headerToken)
    ) {
      throw new ForbiddenException('Invalid or missing CSRF token');
    }

    return true;
  }

  private getAllowedOrigins(serverOrigin: string | null): Set<string> {
    const corsOrigin = this.configService.get<string>(
      'app.corsOrigin',
      'http://localhost:5173',
    );
    const origins = new Set(
      corsOrigin
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    );
    if (serverOrigin) {
      origins.add(serverOrigin);
    }
    return origins;
  }

  private resolveServerOrigin(request: Request): string | null {
    const host = request.get('host');
    if (!host) {
      return null;
    }
    return `${request.protocol}://${host}`;
  }

  private extractOrigin(urlString?: string): string | null {
    if (!urlString) {
      return null;
    }
    try {
      return new URL(urlString).origin;
    } catch {
      return null;
    }
  }

  private isSwaggerDocsRequest(
    refererHeader: string | undefined,
    serverOrigin: string | null,
  ): boolean {
    if (!refererHeader || !serverOrigin) {
      return false;
    }
    try {
      const parsed = new URL(refererHeader);
      const apiPrefix = this.configService.get<string>('app.apiPrefix', 'api');
      return (
        parsed.origin === serverOrigin &&
        parsed.pathname.startsWith(`/${apiPrefix}/docs`)
      );
    } catch {
      return false;
    }
  }

  private getSingleHeader(
    value: string | string[] | undefined,
  ): string | undefined {
    return typeof value === 'string' ? value : undefined;
  }

  private tokensMatch(expected: string, actual: string): boolean {
    const expectedBuffer = Buffer.from(expected, 'utf8');
    const actualBuffer = Buffer.from(actual, 'utf8');
    if (expectedBuffer.length !== actualBuffer.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
  }
}
