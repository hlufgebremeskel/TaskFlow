import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { User } from './../src/users/entities/user.entity';

interface AuthBody {
  user?: {
    id: string;
    fullName: string;
    email: string;
    password?: string;
  };
  csrfToken?: string;
  message?: string;
}

describe('Authentication (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const createdEmails: string[] = [];

  const uniqueEmail = (prefix: string) =>
    `${prefix}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@taskflow.test`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: false },
      }),
    );
    await app.init();

    dataSource = moduleFixture.get<DataSource>(DataSource);
  });

  afterAll(async () => {
    if (dataSource?.isInitialized && createdEmails.length > 0) {
      await dataSource
        .getRepository(User)
        .createQueryBuilder()
        .delete()
        .where('email IN (:...emails)', { emails: createdEmails })
        .execute();
    }
    await app.close();
  });

  it('rejects unauthenticated access to protected /api/auth/me', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });

  it('rejects weak passwords and unexpected fields on registration', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Test User',
        email: 'invalid-email',
        password: 'weak',
        userId: 'spoofed-id',
      })
      .expect(400);
  });

  it('registers a user, prevents duplicate email, sets HttpOnly cookies, and hides password', async () => {
    const email = uniqueEmail('register');
    createdEmails.push(email);

    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Alex Morgan',
        email,
        password: 'Password123',
      })
      .expect(201);

    const body = res.body as AuthBody;
    expect(body.user?.email).toBe(email);
    expect(body.user?.fullName).toBe('Alex Morgan');
    expect(body.user?.password).toBeUndefined();
    expect(body.csrfToken).toBeDefined();

    const setCookies = res.headers['set-cookie'] as unknown as string[];
    expect(
      setCookies.some(
        (c) => c.startsWith('access_token=') && c.includes('HttpOnly'),
      ),
    ).toBe(true);
    expect(
      setCookies.some(
        (c) => c.startsWith('refresh_token=') && c.includes('HttpOnly'),
      ),
    ).toBe(true);

    // Duplicate email rejected with 409 Conflict
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Alex Duplicate',
        email: email.toUpperCase(),
        password: 'Password123',
      })
      .expect(409);
  });

  it('logs in, rejects invalid credentials, enforces CSRF, rotates refresh tokens, and isolates users', async () => {
    const emailA = uniqueEmail('usera');
    const emailB = uniqueEmail('userb');
    createdEmails.push(emailA, emailB);

    const agentA = request.agent(app.getHttpServer());
    const agentB = request.agent(app.getHttpServer());

    await agentA
      .post('/api/auth/register')
      .send({ fullName: 'User A', email: emailA, password: 'Password123' })
      .expect(201);

    await agentB
      .post('/api/auth/register')
      .send({ fullName: 'User B', email: emailB, password: 'Password123' })
      .expect(201);

    // Invalid password rejected
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: emailA, password: 'WrongPassword123' })
      .expect(401);

    // Valid login
    const loginRes = await agentA
      .post('/api/auth/login')
      .send({ email: emailA, password: 'Password123' })
      .expect(200);

    const loginBody = loginRes.body as AuthBody;
    const csrfTokenA = loginBody.csrfToken!;

    // Protected route returns strictly the authenticated user's profile
    const meA = await agentA.get('/api/auth/me').expect(200);
    const meB = await agentB.get('/api/auth/me').expect(200);
    expect((meA.body as AuthBody).user?.email).toBe(emailA);
    expect((meB.body as AuthBody).user?.email).toBe(emailB);

    // CSRF protection: browser request from evil origin rejected
    await agentA
      .post('/api/auth/logout')
      .set('Origin', 'https://evil.example.com')
      .expect(403);

    // CSRF protection: browser request from allowed origin without X-CSRF-Token rejected
    await agentA
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .expect(403);

    // Capture current refresh cookie before rotation to test reuse detection
    const loginCookies = loginRes.headers['set-cookie'] as unknown as string[];
    const initialRefreshCookie = loginCookies
      .find((c) => c.startsWith('refresh_token='))!
      .split(';')[0];

    // Valid refresh with matching X-CSRF-Token rotates tokens
    const refreshRes = await agentA
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-CSRF-Token', csrfTokenA)
      .expect(200);

    const rotatedCsrfToken = (refreshRes.body as AuthBody).csrfToken!;
    expect(rotatedCsrfToken).toBeDefined();

    // Replaying the old (already rotated) refresh token triggers reuse detection and revokes family
    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', initialRefreshCookie)
      .expect(401);

    // Subsequent refresh on the compromised family also fails
    await agentA
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('X-CSRF-Token', rotatedCsrfToken)
      .expect(401);

    // User B logs out cleanly and loses session access
    const meBBeforeLogout = await agentB.get('/api/auth/me').expect(200);
    expect((meBBeforeLogout.body as AuthBody).user?.email).toBe(emailB);

    await agentB.post('/api/auth/logout').expect(200);
    await agentB.get('/api/auth/me').expect(401);
    await agentB.post('/api/auth/refresh').expect(401);
  });
});
