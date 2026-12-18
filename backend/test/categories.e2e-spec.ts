import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { User } from './../src/users/entities/user.entity';

interface CategoryPayload {
  id: string;
  name: string;
  color: string | null;
  userId: string;
  taskCount: number;
}

interface TaskPayload {
  id: string;
  title: string;
  categoryId: string | null;
  category: { id: string; name: string; color: string | null } | null;
}

interface PaginatedTasksPayload {
  data: TaskPayload[];
  meta: {
    total: number;
  };
}

describe('Categories (e2e)', () => {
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

  it('rejects unauthenticated access to all category endpoints', async () => {
    const sampleId = '11111111-1111-4111-8111-111111111111';
    await request(app.getHttpServer()).get('/api/categories').expect(401);
    await request(app.getHttpServer())
      .post('/api/categories')
      .send({ name: 'Work' })
      .expect(401);
    await request(app.getHttpServer())
      .get(`/api/categories/${sampleId}`)
      .expect(401);
    await request(app.getHttpServer())
      .patch(`/api/categories/${sampleId}`)
      .send({ name: 'Renamed' })
      .expect(401);
    await request(app.getHttpServer())
      .delete(`/api/categories/${sampleId}`)
      .expect(401);
  });

  it('supports full category lifecycle, duplicate checks, ownership isolation, task assignment, filtering, and safe deletion', async () => {
    const emailA = uniqueEmail('cata');
    const emailB = uniqueEmail('catb');
    createdEmails.push(emailA, emailB);

    const agentA = request.agent(app.getHttpServer());
    const agentB = request.agent(app.getHttpServer());

    const regA = await agentA
      .post('/api/auth/register')
      .send({
        fullName: 'Category User A',
        email: emailA,
        password: 'Password123',
      })
      .expect(201);
    const userAId = (regA.body as { user: { id: string } }).user.id;

    await agentB
      .post('/api/auth/register')
      .send({
        fullName: 'Category User B',
        email: emailB,
        password: 'Password123',
      })
      .expect(201);

    // Validation checks
    await agentA.post('/api/categories').send({ name: '   ' }).expect(400);
    await agentA
      .post('/api/categories')
      .send({ name: 'BadColor', color: 'not-a-hex' })
      .expect(400);
    await agentA.get('/api/categories/not-a-uuid').expect(400);

    // User A creates two categories
    const workRes = await agentA
      .post('/api/categories')
      .send({ name: 'Work', color: '#4f46e5' })
      .expect(201);
    const workCat = workRes.body as CategoryPayload;
    expect(workCat.name).toBe('Work');
    expect(workCat.color).toBe('#4f46e5');
    expect(workCat.userId).toBe(userAId);
    expect(workCat.taskCount).toBe(0);

    const studyRes = await agentA
      .post('/api/categories')
      .send({ name: 'Study', color: '#059669' })
      .expect(201);
    const studyCat = studyRes.body as CategoryPayload;

    // Duplicate prevention for User A (case-insensitive)
    await agentA
      .post('/api/categories')
      .send({ name: 'work', color: '#2563eb' })
      .expect(409);

    // Different user MAY create a category with the same name
    const userBWorkRes = await agentB
      .post('/api/categories')
      .send({ name: 'Work', color: '#e11d48' })
      .expect(201);
    const userBWork = userBWorkRes.body as CategoryPayload;

    // Cross-user ownership enforcement on categories
    await agentB.get(`/api/categories/${workCat.id}`).expect(404);
    await agentB
      .patch(`/api/categories/${workCat.id}`)
      .send({ name: 'Hijacked' })
      .expect(404);
    await agentB.delete(`/api/categories/${workCat.id}`).expect(404);

    // User A cannot assign User B's category to User A's task
    await agentA
      .post('/api/tasks')
      .send({ title: 'Cross-user category task', categoryId: userBWork.id })
      .expect(400);

    // User A creates tasks assigned to Work, Study, and Uncategorized
    const taskWorkRes = await agentA
      .post('/api/tasks')
      .send({
        title: 'Prepare sprint demo',
        priority: 'HIGH',
        categoryId: workCat.id,
      })
      .expect(201);
    const taskWork = taskWorkRes.body as TaskPayload;
    expect(taskWork.category?.name).toBe('Work');
    expect(taskWork.category?.color).toBe('#4f46e5');

    await agentA
      .post('/api/tasks')
      .send({
        title: 'Read NestJS docs',
        categoryId: studyCat.id,
      })
      .expect(201);

    await agentA
      .post('/api/tasks')
      .send({
        title: 'Buy groceries',
      })
      .expect(201);

    // Verify GET /api/categories includes taskCount accurately
    const listRes = await agentA.get('/api/categories').expect(200);
    const categories = listRes.body as CategoryPayload[];
    expect(categories).toHaveLength(2);
    const fetchedWork = categories.find((c) => c.id === workCat.id);
    expect(fetchedWork?.taskCount).toBe(1);

    // Filter tasks by categoryId via GET /api/tasks?categoryId=...
    const filteredTasksRes = await agentA
      .get(`/api/tasks?categoryId=${workCat.id}`)
      .expect(200);
    const filteredTasks = filteredTasksRes.body as PaginatedTasksPayload;
    expect(filteredTasks.meta.total).toBe(1);
    expect(filteredTasks.data[0].id).toBe(taskWork.id);

    // Renaming to duplicate name fails with 409; renaming to unique name succeeds
    await agentA
      .patch(`/api/categories/${workCat.id}`)
      .send({ name: 'study' })
      .expect(409);

    const updatedRes = await agentA
      .patch(`/api/categories/${workCat.id}`)
      .send({ name: 'Engineering', color: '#2563eb' })
      .expect(200);
    const updatedCat = updatedRes.body as CategoryPayload;
    expect(updatedCat.name).toBe('Engineering');
    expect(updatedCat.color).toBe('#2563eb');
    expect(updatedCat.taskCount).toBe(1);

    // Verify task reflects renamed/recolored category
    const refreshedTaskRes = await agentA
      .get(`/api/tasks/${taskWork.id}`)
      .expect(200);
    expect((refreshedTaskRes.body as TaskPayload).category?.name).toBe(
      'Engineering',
    );
    expect((refreshedTaskRes.body as TaskPayload).category?.color).toBe(
      '#2563eb',
    );

    // CRITICAL: Deleting category preserves its tasks with categoryId = null
    await agentA.delete(`/api/categories/${workCat.id}`).expect(200);

    const taskAfterCatDeleteRes = await agentA
      .get(`/api/tasks/${taskWork.id}`)
      .expect(200);
    const taskAfterCatDelete = taskAfterCatDeleteRes.body as TaskPayload;
    expect(taskAfterCatDelete.id).toBe(taskWork.id);
    expect(taskAfterCatDelete.categoryId).toBeNull();
    expect(taskAfterCatDelete.category).toBeNull();

    // Remaining category list for User A has only Study
    const afterDeleteCatsRes = await agentA.get('/api/categories').expect(200);
    const afterDeleteCats = afterDeleteCatsRes.body as CategoryPayload[];
    expect(afterDeleteCats).toHaveLength(1);
    expect(afterDeleteCats[0].id).toBe(studyCat.id);
  });
});
