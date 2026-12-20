import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { User } from './../src/users/entities/user.entity';

interface DashboardStatsPayload {
  total: number;
  completed: number;
  pending: number;
  inProgress: number;
  overdue: number;
  dueToday: number;
  upcoming: number;
  completionPercentage: number;
}

describe('Dashboard (e2e)', () => {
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
    if (app) {
      await app.close();
    }
  });

  it('rejects unauthenticated access to dashboard stats', async () => {
    await request(app.getHttpServer()).get('/api/dashboard/stats').expect(401);
  });

  it('returns zeroed stats initially, isolates stats per user, and updates accurately after task mutations', async () => {
    const emailA = uniqueEmail('dasha');
    const emailB = uniqueEmail('dashb');
    createdEmails.push(emailA, emailB);

    const agentA = request.agent(app.getHttpServer());
    const agentB = request.agent(app.getHttpServer());

    await agentA
      .post('/api/auth/register')
      .send({
        fullName: 'Dashboard User A',
        email: emailA,
        password: 'Password123',
      })
      .expect(201);

    await agentB
      .post('/api/auth/register')
      .send({
        fullName: 'Dashboard User B',
        email: emailB,
        password: 'Password123',
      })
      .expect(201);

    // 1. User A starts with zero tasks
    const emptyRes = await agentA
      .get('/api/dashboard/stats?clientDate=2026-12-20')
      .expect(200);
    expect(emptyRes.body as DashboardStatsPayload).toEqual({
      total: 0,
      completed: 0,
      pending: 0,
      inProgress: 0,
      overdue: 0,
      dueToday: 0,
      upcoming: 0,
      completionPercentage: 0,
    });

    // 2. Seed tasks for User B (must NOT affect User A stats)
    await agentB
      .post('/api/tasks')
      .send({
        title: 'User B Overdue Task',
        status: 'PENDING',
        dueDate: '2026-12-10',
      })
      .expect(201);
    await agentB
      .post('/api/tasks')
      .send({
        title: 'User B Completed Task',
        status: 'COMPLETED',
      })
      .expect(201);

    // 3. Seed 5 varied tasks for User A relative to 2026-12-20
    const overdueRes = await agentA
      .post('/api/tasks')
      .send({
        title: 'A1 Overdue Pending',
        status: 'PENDING',
        dueDate: '2026-12-18',
      })
      .expect(201);
    const overdueTaskId = (overdueRes.body as { id: string }).id;

    await agentA
      .post('/api/tasks')
      .send({
        title: 'A2 Due Today In Progress',
        status: 'IN_PROGRESS',
        dueDate: '2026-12-20',
      })
      .expect(201);

    await agentA
      .post('/api/tasks')
      .send({
        title: 'A3 Upcoming Pending',
        status: 'PENDING',
        dueDate: '2026-12-25',
      })
      .expect(201);

    await agentA
      .post('/api/tasks')
      .send({
        title: 'A4 Completed Past Due',
        status: 'COMPLETED',
        dueDate: '2026-12-15',
      })
      .expect(201);

    await agentA
      .post('/api/tasks')
      .send({
        title: 'A5 Unscheduled Pending',
        status: 'PENDING',
      })
      .expect(201);

    // 4. Verify User A stats match DB records (1/5 completed = 20%)
    const statsRes = await agentA
      .get('/api/dashboard/stats?clientDate=2026-12-20')
      .expect(200);
    expect(statsRes.body as DashboardStatsPayload).toEqual({
      total: 5,
      completed: 1,
      pending: 3,
      inProgress: 1,
      overdue: 1,
      dueToday: 1,
      upcoming: 1,
      completionPercentage: 20,
    });

    // Verify User B stats remain isolated (2 total, 1 completed = 50%)
    const userBStatsRes = await agentB
      .get('/api/dashboard/stats?clientDate=2026-12-20')
      .expect(200);
    expect(userBStatsRes.body as DashboardStatsPayload).toEqual({
      total: 2,
      completed: 1,
      pending: 1,
      inProgress: 0,
      overdue: 1,
      dueToday: 0,
      upcoming: 0,
      completionPercentage: 50,
    });

    // 5. Completing User A's overdue task updates stats in real time (2/5 = 40%, overdue = 0)
    await agentA.patch(`/api/tasks/${overdueTaskId}/complete`).expect(200);

    const afterCompleteRes = await agentA
      .get('/api/dashboard/stats?clientDate=2026-12-20')
      .expect(200);
    expect(afterCompleteRes.body as DashboardStatsPayload).toEqual({
      total: 5,
      completed: 2,
      pending: 2,
      inProgress: 1,
      overdue: 0,
      dueToday: 1,
      upcoming: 1,
      completionPercentage: 40,
    });

    // 6. Deleting that task shrinks totals cleanly (1/4 = 25%)
    await agentA.delete(`/api/tasks/${overdueTaskId}`).expect(200);

    const afterDeleteRes = await agentA
      .get('/api/dashboard/stats?clientDate=2026-12-20')
      .expect(200);
    expect(afterDeleteRes.body as DashboardStatsPayload).toEqual({
      total: 4,
      completed: 1,
      pending: 2,
      inProgress: 1,
      overdue: 0,
      dueToday: 1,
      upcoming: 1,
      completionPercentage: 25,
    });

    // 7. Invalid clientDate returns 400
    await agentA.get('/api/dashboard/stats?clientDate=2026-02-30').expect(400);
  });
});
