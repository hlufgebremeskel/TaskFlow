import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CsrfGuard } from './csrf.guard';

describe('CsrfGuard', () => {
  let guard: CsrfGuard;

  beforeEach(() => {
    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        if (key === 'app.corsOrigin') return 'http://localhost:5173';
        if (key === 'app.apiPrefix') return 'api';
        return defaultValue;
      }),
    } as unknown as ConfigService;

    guard = new CsrfGuard(mockConfigService);
  });

  const createContext = (req: {
    method: string;
    headers?: Record<string, string>;
    cookies?: Record<string, string>;
    protocol?: string;
    host?: string;
  }): ExecutionContext => {
    const request = {
      method: req.method,
      headers: req.headers || {},
      cookies: req.cookies || {},
      protocol: req.protocol || 'http',
      get: (name: string) =>
        name.toLowerCase() === 'host'
          ? (req.host ?? 'localhost:3000')
          : undefined,
    };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  };

  it('should allow safe GET requests without CSRF header', () => {
    const ctx = createContext({
      method: 'GET',
      headers: { origin: 'http://localhost:5173' },
      cookies: { access_token: 'jwt' },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('should block state-changing requests from disallowed origins', () => {
    const ctx = createContext({
      method: 'POST',
      headers: { origin: 'https://evil.example.com' },
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('should block browser cookie-authenticated mutations missing X-CSRF-Token', () => {
    const ctx = createContext({
      method: 'POST',
      headers: { origin: 'http://localhost:5173' },
      cookies: { access_token: 'jwt', csrf_token: 'abc123' },
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('should block browser cookie-authenticated mutations with mismatched X-CSRF-Token', () => {
    const ctx = createContext({
      method: 'PATCH',
      headers: {
        origin: 'http://localhost:5173',
        'x-csrf-token': 'wrong-token',
      },
      cookies: { access_token: 'jwt', csrf_token: 'expected-token' },
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('should allow browser cookie-authenticated mutations with matching X-CSRF-Token', () => {
    const ctx = createContext({
      method: 'POST',
      headers: {
        origin: 'http://localhost:5173',
        'x-csrf-token': 'valid-csrf-token',
      },
      cookies: { access_token: 'jwt', csrf_token: 'valid-csrf-token' },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('should allow non-browser API clients without Origin header', () => {
    const ctx = createContext({
      method: 'POST',
      cookies: { access_token: 'jwt' },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });
});
