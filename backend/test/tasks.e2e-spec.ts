import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { Category } from './../src/categories/entities/category.entity';
import { User } from './../src/users/entities/user.entity';

interface TaskPayload {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  dueDate: string | null;
  completedAt: string | null;
  userId: string;
  categoryId: string | null;
  category: { id: string; name: string; color: string | null } | null;
}

interface PaginatedTasksPayload {
  data: TaskPayload[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

describe('Tasks (e2e)', () => {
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

  it('rejects unauthenticated access to all task endpoints', async () => {
    const sampleId = '11111111-1111-4111-8111-111111111111';
    await request(app.getHttpServer()).get('/api/tasks').expect(401);
    await request(app.getHttpServer())
      .post('/api/tasks')
      .send({ title: 'Unauthorized task' })
      .expect(401);
    await request(app.getHttpServer())
      .get(`/api/tasks/${sampleId}`)
      .expect(401);
    await request(app.getHttpServer())
      .patch(`/api/tasks/${sampleId}`)
      .send({ title: 'Updated' })
      .expect(401);
    await request(app.getHttpServer())
      .patch(`/api/tasks/${sampleId}/complete`)
      .expect(401);
    await request(app.getHttpServer())
      .patch(`/api/tasks/${sampleId}/reopen`)
      .expect(401);
    await request(app.getHttpServer())
      .delete(`/api/tasks/${sampleId}`)
      .expect(401);
  });

  it('validates task inputs, enforces user & category ownership, paginates, completes, reopens, and deletes', async () => {
    const emailA = uniqueEmail('taska');
    const emailB = uniqueEmail('taskb');
    createdEmails.push(emailA, emailB);

    const agentA = request.agent(app.getHttpServer());
    const agentB = request.agent(app.getHttpServer());

    const regA = await agentA
      .post('/api/auth/register')
      .send({ fullName: 'Task User A', email: emailA, password: 'Password123' })
      .expect(201);
    const userAId = (regA.body as { user: { id: string } }).user.id;

    const regB = await agentB
      .post('/api/auth/register')
      .send({ fullName: 'Task User B', email: emailB, password: 'Password123' })
      .expect(201);
    const userBId = (regB.body as { user: { id: string } }).user.id;

    // Seed one category for User A and one category for User B
    const categoryRepo = dataSource.getRepository(Category);
    const catA = await categoryRepo.save(
      categoryRepo.create({ name: 'Work', color: '#4f46e5', userId: userAId }),
    );
    const catB = await categoryRepo.save(
      categoryRepo.create({
        name: 'Private',
        color: '#10b981',
        userId: userBId,
      }),
    );

    // Validation rejections
    await agentA.post('/api/tasks').send({ title: '' }).expect(400);
    await agentA
      .post('/api/tasks')
      .send({ title: 'Bad Priority', priority: 'URGENT' })
      .expect(400);
    await agentA
      .post('/api/tasks')
      .send({ title: 'Bad Date', dueDate: '2026-02-30' })
      .expect(400);
    await agentA
      .post('/api/tasks')
      .send({ title: 'Spoofed Owner', userId: userBId })
      .expect(400);

    // Reject assigning User B's category to User A's task
    await agentA
      .post('/api/tasks')
      .send({ title: 'Cross-user category', categoryId: catB.id })
      .expect(400);

    // Create 3 tasks for User A
    const createRes1 = await agentA
      .post('/api/tasks')
      .send({
        title: 'Task One',
        description: 'First task',
        priority: 'HIGH',
        dueDate: '2026-12-25T12:00:00.000Z',
        categoryId: catA.id,
      })
      .expect(201);

    const task1 = createRes1.body as TaskPayload;
    expect(task1.userId).toBe(userAId);
    expect(task1.categoryId).toBe(catA.id);
    expect(task1.category?.name).toBe('Work');
    expect(task1.status).toBe('PENDING');

    await agentA
      .post('/api/tasks')
      .send({ title: 'Task Two', priority: 'LOW' })
      .expect(201);
    await agentA.post('/api/tasks').send({ title: 'Task Three' }).expect(201);

    // Create 1 task for User B
    await agentB
      .post('/api/tasks')
      .send({ title: 'User B Private Task', categoryId: catB.id })
      .expect(201);

    // Pagination check for User A (3 tasks total)
    const page1Res = await agentA.get('/api/tasks?page=1&limit=2').expect(200);
    const page1 = page1Res.body as PaginatedTasksPayload;
    expect(page1.data).toHaveLength(2);
    expect(page1.meta).toEqual({
      total: 3,
      page: 1,
      limit: 2,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const page2Res = await agentA.get('/api/tasks?page=2&limit=2').expect(200);
    const page2 = page2Res.body as PaginatedTasksPayload;
    expect(page2.data).toHaveLength(1);
    expect(page2.meta.hasNextPage).toBe(false);
    expect(page2.meta.hasPreviousPage).toBe(true);

    // User B sees ONLY User B's task
    const userBList = await agentB.get('/api/tasks').expect(200);
    const userBTasks = userBList.body as PaginatedTasksPayload;
    expect(userBTasks.meta.total).toBe(1);
    expect(userBTasks.data[0].title).toBe('User B Private Task');

    // Cross-user isolation: User B cannot read, update, complete, reopen, or delete User A's task
    await agentB.get(`/api/tasks/${task1.id}`).expect(404);
    await agentB
      .patch(`/api/tasks/${task1.id}`)
      .send({ title: 'Tampered' })
      .expect(404);
    await agentB.patch(`/api/tasks/${task1.id}/complete`).expect(404);
    await agentB.patch(`/api/tasks/${task1.id}/reopen`).expect(404);
    await agentB.delete(`/api/tasks/${task1.id}`).expect(404);

    // Malformed UUID returns 400
    await agentA.get('/api/tasks/not-a-uuid').expect(400);

    // Update User A's task and clear its category
    const updatedRes = await agentA
      .patch(`/api/tasks/${task1.id}`)
      .send({
        title: 'Task One Updated',
        status: 'IN_PROGRESS',
        categoryId: null,
      })
      .expect(200);
    const updated = updatedRes.body as TaskPayload;
    expect(updated.title).toBe('Task One Updated');
    expect(updated.status).toBe('IN_PROGRESS');
    expect(updated.categoryId).toBeNull();
    expect(updated.category).toBeNull();

    // Complete task -> sets COMPLETED and completedAt
    const completedRes = await agentA
      .patch(`/api/tasks/${task1.id}/complete`)
      .expect(200);
    const completed = completedRes.body as TaskPayload;
    expect(completed.status).toBe('COMPLETED');
    expect(completed.completedAt).not.toBeNull();

    // Reopen task -> resets PENDING and clears completedAt
    const reopenedRes = await agentA
      .patch(`/api/tasks/${task1.id}/reopen`)
      .expect(200);
    const reopened = reopenedRes.body as TaskPayload;
    expect(reopened.status).toBe('PENDING');
    expect(reopened.completedAt).toBeNull();

    // Delete task
    await agentA.delete(`/api/tasks/${task1.id}`).expect(200);
    await agentA.get(`/api/tasks/${task1.id}`).expect(404);
  });

  it('stores priorities and due dates accurately and filters by priority and deadline boundaries', async () => {
    const email = uniqueEmail('priority-due');
    createdEmails.push(email);

    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/register')
      .send({ fullName: 'Deadline User', email, password: 'Password123' })
      .expect(201);

    // 1. Overdue active task (due Dec 10, reference Dec 16)
    await agent
      .post('/api/tasks')
      .send({
        title: 'Overdue High Task',
        priority: 'HIGH',
        dueDate: '2026-12-10',
      })
      .expect(201);

    // 2. Completed past-due task (must NOT show up as overdue)
    await agent
      .post('/api/tasks')
      .send({
        title: 'Completed Past Task',
        priority: 'HIGH',
        status: 'COMPLETED',
        dueDate: '2026-12-08',
      })
      .expect(201);

    // 3. Due today task with explicit timezone offset (+03:00 -> Dec 16 19:00 UTC)
    const todayTzRes = await agent
      .post('/api/tasks')
      .send({
        title: 'Due Today TZ Task',
        priority: 'MEDIUM',
        dueDate: '2026-12-16T22:00:00+03:00',
      })
      .expect(201);
    expect((todayTzRes.body as TaskPayload).dueDate).toBe(
      '2026-12-16T19:00:00.000Z',
    );

    // 4. Upcoming task (due Dec 20)
    await agent
      .post('/api/tasks')
      .send({
        title: 'Upcoming Low Task',
        priority: 'LOW',
        dueDate: '2026-12-20',
      })
      .expect(201);

    // 5. No due date task
    await agent
      .post('/api/tasks')
      .send({
        title: 'Backlog Task',
        priority: 'LOW',
      })
      .expect(201);

    // Filter by priority=HIGH
    const highRes = await agent.get('/api/tasks?priority=HIGH').expect(200);
    const highTasks = (highRes.body as PaginatedTasksPayload).data;
    expect(highTasks).toHaveLength(2);
    expect(highTasks.every((t) => t.priority === 'HIGH')).toBe(true);

    // Filter by deadline=OVERDUE on clientDate=2026-12-16
    const overdueRes = await agent
      .get('/api/tasks?deadline=OVERDUE&clientDate=2026-12-16')
      .expect(200);
    const overdueTasks = (overdueRes.body as PaginatedTasksPayload).data;
    expect(overdueTasks).toHaveLength(1);
    expect(overdueTasks[0].title).toBe('Overdue High Task');

    // Filter by deadline=DUE_TODAY on clientDate=2026-12-16
    const dueTodayRes = await agent
      .get('/api/tasks?deadline=DUE_TODAY&clientDate=2026-12-16')
      .expect(200);
    const dueTodayTasks = (dueTodayRes.body as PaginatedTasksPayload).data;
    expect(dueTodayTasks).toHaveLength(1);
    expect(dueTodayTasks[0].title).toBe('Due Today TZ Task');

    // Filter by deadline=UPCOMING on clientDate=2026-12-16
    const upcomingRes = await agent
      .get('/api/tasks?deadline=UPCOMING&clientDate=2026-12-16')
      .expect(200);
    const upcomingTasks = (upcomingRes.body as PaginatedTasksPayload).data;
    expect(upcomingTasks).toHaveLength(1);
    expect(upcomingTasks[0].title).toBe('Upcoming Low Task');

    // Filter by deadline=NO_DUE_DATE
    const noDueRes = await agent
      .get('/api/tasks?deadline=NO_DUE_DATE')
      .expect(200);
    const noDueTasks = (noDueRes.body as PaginatedTasksPayload).data;
    expect(noDueTasks).toHaveLength(1);
    expect(noDueTasks[0].title).toBe('Backlog Task');

    // Reject invalid filter values
    await agent.get('/api/tasks?deadline=INVALID').expect(400);
    await agent
      .get('/api/tasks?deadline=OVERDUE&clientDate=2026-02-30')
      .expect(400);
  });

  it('supports status filters, combined filters, search across title & description, sorting, and consistent pagination', async () => {
    const email = uniqueEmail('filter-search');
    createdEmails.push(email);

    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/register')
      .send({ fullName: 'Filter User', email, password: 'Password123' })
      .expect(201);

    // Seed categories
    const workCatRes = await agent
      .post('/api/categories')
      .send({ name: 'BackendWork', color: '#4f46e5' })
      .expect(201);
    const workCat = workCatRes.body as { id: string };

    const personalCatRes = await agent
      .post('/api/categories')
      .send({ name: 'PersonalStudy', color: '#059669' })
      .expect(201);
    const personalCat = personalCatRes.body as { id: string };

    // Create 6 tasks covering mixed statuses, priorities, due dates, categories, and searchable text
    await agent
      .post('/api/tasks')
      .send({
        title: 'Build OAuth API module',
        description: 'Implement token rotation 100% cleanly',
        priority: 'HIGH',
        status: 'PENDING',
        dueDate: '2026-12-10',
        categoryId: workCat.id,
      })
      .expect(201);

    await agent
      .post('/api/tasks')
      .send({
        title: 'Deploy Swagger docs',
        description: 'Document OAuth login endpoints',
        priority: 'LOW',
        status: 'PENDING',
        dueDate: '2026-12-16',
        categoryId: workCat.id,
      })
      .expect(201);

    await agent
      .post('/api/tasks')
      .send({
        title: 'Optimize SQL indexes',
        description: 'Add composite user + due date index',
        priority: 'MEDIUM',
        status: 'IN_PROGRESS',
        dueDate: '2026-12-22',
        categoryId: workCat.id,
      })
      .expect(201);

    await agent
      .post('/api/tasks')
      .send({
        title: 'Finish React tests',
        description: 'Achieve clean coverage',
        priority: 'HIGH',
        status: 'COMPLETED',
        dueDate: '2026-12-12',
        categoryId: workCat.id,
      })
      .expect(201);

    await agent
      .post('/api/tasks')
      .send({
        title: 'Read TypeORM guide',
        description: 'Study query builder joins',
        priority: 'HIGH',
        status: 'PENDING',
        categoryId: personalCat.id,
      })
      .expect(201);

    await agent
      .post('/api/tasks')
      .send({
        title: 'Plan weekend hike',
        description: 'Pack trail map',
        priority: 'LOW',
        status: 'COMPLETED',
      })
      .expect(201);

    // 1. Individual status filters
    const pendingRes = await agent.get('/api/tasks?status=PENDING').expect(200);
    expect((pendingRes.body as PaginatedTasksPayload).meta.total).toBe(3);

    const inProgressRes = await agent
      .get('/api/tasks?status=IN_PROGRESS')
      .expect(200);
    expect((inProgressRes.body as PaginatedTasksPayload).meta.total).toBe(1);
    expect((inProgressRes.body as PaginatedTasksPayload).data[0].title).toBe(
      'Optimize SQL indexes',
    );

    const completedRes = await agent
      .get('/api/tasks?status=COMPLETED')
      .expect(200);
    expect((completedRes.body as PaginatedTasksPayload).meta.total).toBe(2);

    // 2. Search across both title and description (case-insensitive) + literal % escape
    const oauthSearchRes = await agent
      .get('/api/tasks?search=oauth')
      .expect(200);
    expect((oauthSearchRes.body as PaginatedTasksPayload).meta.total).toBe(2);

    const literalPercentRes = await agent
      .get('/api/tasks?search=%25')
      .expect(200);
    expect((literalPercentRes.body as PaginatedTasksPayload).meta.total).toBe(
      1,
    );
    expect(
      (literalPercentRes.body as PaginatedTasksPayload).data[0].title,
    ).toBe('Build OAuth API module');

    // 3. Multiple compatible filters combined (status + priority + categoryId + deadline + search)
    const combinedRes = await agent
      .get(
        `/api/tasks?status=PENDING&priority=HIGH&categoryId=${workCat.id}&deadline=OVERDUE&clientDate=2026-12-16&search=token`,
      )
      .expect(200);
    const combined = combinedRes.body as PaginatedTasksPayload;
    expect(combined.meta.total).toBe(1);
    expect(combined.data[0].title).toBe('Build OAuth API module');

    // Incompatible combination (COMPLETED + OVERDUE) returns empty set cleanly
    const incompatibleRes = await agent
      .get('/api/tasks?status=COMPLETED&deadline=OVERDUE&clientDate=2026-12-16')
      .expect(200);
    expect((incompatibleRes.body as PaginatedTasksPayload).meta.total).toBe(0);

    // 4. Sorting: DUE_ASC (NULLS LAST) and PRIORITY_DESC
    const dueAscRes = await agent.get('/api/tasks?sortBy=DUE_ASC').expect(200);
    const dueAsc = (dueAscRes.body as PaginatedTasksPayload).data;
    expect(dueAsc[0].dueDate).toBe('2026-12-10T00:00:00.000Z');
    expect(dueAsc[dueAsc.length - 1].dueDate).toBeNull();

    const priorityDescRes = await agent
      .get('/api/tasks?sortBy=PRIORITY_DESC')
      .expect(200);
    const priorityOrder = (
      priorityDescRes.body as PaginatedTasksPayload
    ).data.map((t) => t.priority);
    expect(priorityOrder.slice(0, 3)).toEqual(['HIGH', 'HIGH', 'HIGH']);
    expect(priorityOrder[3]).toBe('MEDIUM');
    expect(priorityOrder.slice(4)).toEqual(['LOW', 'LOW']);

    // 5. Consistent pagination across filtered results (3 HIGH priority tasks -> 2 pages at limit=2)
    const highPage1Res = await agent
      .get('/api/tasks?priority=HIGH&sortBy=CREATED_ASC&page=1&limit=2')
      .expect(200);
    const highPage1 = highPage1Res.body as PaginatedTasksPayload;
    expect(highPage1.data).toHaveLength(2);
    expect(highPage1.meta.total).toBe(3);
    expect(highPage1.meta.totalPages).toBe(2);
    expect(highPage1.meta.hasNextPage).toBe(true);
    expect(highPage1.meta.hasPreviousPage).toBe(false);

    const highPage2Res = await agent
      .get('/api/tasks?priority=HIGH&sortBy=CREATED_ASC&page=2&limit=2')
      .expect(200);
    const highPage2 = highPage2Res.body as PaginatedTasksPayload;
    expect(highPage2.data).toHaveLength(1);
    expect(highPage2.meta.hasNextPage).toBe(false);
    expect(highPage2.meta.hasPreviousPage).toBe(true);
    expect(highPage2.data[0].title).toBe('Read TypeORM guide');

    // 6. Reject invalid status & sortBy query params
    await agent.get('/api/tasks?status=INVALID').expect(400);
    await agent.get('/api/tasks?sortBy=RANDOM').expect(400);
  });
});
