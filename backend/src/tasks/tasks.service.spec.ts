import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Category } from '../categories/entities/category.entity';
import { Task } from './entities/task.entity';
import { TaskDeadlineFilter } from './enums/task-deadline-filter.enum';
import { TaskPriority } from './enums/task-priority.enum';
import { TaskSortBy } from './enums/task-sort-by.enum';
import { TaskStatus } from './enums/task-status.enum';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  let service: TasksService;
  let mockQueryBuilder: {
    leftJoin: jest.Mock;
    addSelect: jest.Mock;
    where: jest.Mock;
    andWhere: jest.Mock;
    orderBy: jest.Mock;
    addOrderBy: jest.Mock;
    skip: jest.Mock;
    take: jest.Mock;
    getManyAndCount: jest.Mock;
    getOne: jest.Mock;
  };
  let mockTasksRepo: {
    create: jest.Mock;
    save: jest.Mock;
    delete: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let mockCategoriesRepo: {
    findOne: jest.Mock;
  };

  const userId = '11111111-1111-4111-8111-111111111111';
  const taskId = '22222222-2222-4222-8222-222222222222';
  const categoryId = '33333333-3333-4333-8333-333333333333';

  const makeTask = (overrides: Partial<Task> = {}): Task => ({
    id: taskId,
    title: 'Write backend unit tests',
    description: 'Cover ownership and transitions',
    priority: TaskPriority.MEDIUM,
    status: TaskStatus.PENDING,
    dueDate: null,
    completedAt: null,
    userId,
    user: undefined as never,
    categoryId: null,
    category: null,
    createdAt: new Date('2026-12-13T10:00:00Z'),
    updatedAt: new Date('2026-12-13T10:00:00Z'),
    ...overrides,
  });

  beforeEach(async () => {
    mockQueryBuilder = {
      leftJoin: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn(),
      getOne: jest.fn(),
    };

    mockTasksRepo = {
      create: jest.fn((data: Partial<Task>) => ({ id: taskId, ...data })),
      save: jest.fn((entity: Task) => Promise.resolve(entity)),
      delete: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    };

    mockCategoriesRepo = {
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: getRepositoryToken(Task), useValue: mockTasksRepo },
        { provide: getRepositoryToken(Category), useValue: mockCategoriesRepo },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
  });

  describe('create', () => {
    it('should create a task scoped to userId with defaults', async () => {
      const created = makeTask();
      mockQueryBuilder.getOne.mockResolvedValueOnce(created);

      const result = await service.create(userId, {
        title: 'Write backend unit tests',
      });

      expect(mockTasksRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Write backend unit tests',
          priority: TaskPriority.MEDIUM,
          status: TaskStatus.PENDING,
          completedAt: null,
          userId,
          categoryId: null,
        }),
      );
      expect(result.userId).toBe(userId);
    });

    it('should reject creating a task with an unowned or missing categoryId', async () => {
      mockCategoriesRepo.findOne.mockResolvedValueOnce(null);

      await expect(
        service.create(userId, {
          title: 'Invalid category task',
          categoryId,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow creating a task with a category owned by the user', async () => {
      mockCategoriesRepo.findOne.mockResolvedValueOnce({
        id: categoryId,
        name: 'Work',
        color: '#4f46e5',
        userId,
      });
      mockQueryBuilder.getOne.mockResolvedValueOnce(makeTask({ categoryId }));

      const result = await service.create(userId, {
        title: 'Categorized task',
        categoryId,
      });

      expect(mockCategoriesRepo.findOne).toHaveBeenCalledWith({
        where: { id: categoryId, userId },
      });
      expect(result.categoryId).toBe(categoryId);
    });
  });

  describe('findAll', () => {
    it('should scope query by userId and return paginated metadata', async () => {
      mockQueryBuilder.getManyAndCount.mockResolvedValueOnce([
        [makeTask(), makeTask({ id: 'task-2' })],
        5,
      ]);

      const result = await service.findAll(userId, { page: 2, limit: 2 });

      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'task.userId = :userId',
        { userId },
      );
      expect(mockQueryBuilder.skip).toHaveBeenCalledWith(2);
      expect(mockQueryBuilder.take).toHaveBeenCalledWith(2);
      expect(result.meta).toEqual({
        total: 5,
        page: 2,
        limit: 2,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('should apply priority and OVERDUE deadline filters using clientDate', async () => {
      mockQueryBuilder.getManyAndCount.mockResolvedValueOnce([[], 0]);

      await service.findAll(userId, {
        page: 1,
        limit: 10,
        priority: TaskPriority.HIGH,
        deadline: TaskDeadlineFilter.OVERDUE,
        clientDate: '2026-12-16',
      });

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'task.priority = :priority',
        { priority: TaskPriority.HIGH },
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'task.status != :completedStatus',
        { completedStatus: TaskStatus.COMPLETED },
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'task.dueDate < :dayStart',
        { dayStart: new Date('2026-12-16T00:00:00.000Z') },
      );
    });

    it('should apply DUE_TODAY and NO_DUE_DATE deadline filters', async () => {
      mockQueryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

      await service.findAll(userId, {
        page: 1,
        limit: 10,
        deadline: TaskDeadlineFilter.DUE_TODAY,
        clientDate: '2026-12-16',
      });

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'task.dueDate >= :dayStart',
        { dayStart: new Date('2026-12-16T00:00:00.000Z') },
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'task.dueDate < :nextDayStart',
        { nextDayStart: new Date('2026-12-17T00:00:00.000Z') },
      );

      await service.findAll(userId, {
        page: 1,
        limit: 10,
        deadline: TaskDeadlineFilter.NO_DUE_DATE,
      });

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'task.dueDate IS NULL',
      );
    });

    it('should filter tasks by categoryId when provided', async () => {
      mockQueryBuilder.getManyAndCount.mockResolvedValueOnce([[], 0]);

      await service.findAll(userId, {
        page: 1,
        limit: 10,
        categoryId,
      });

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'task.categoryId = :categoryId',
        { categoryId },
      );
    });

    it('should filter by status and escape ILIKE wildcards in search queries', async () => {
      mockQueryBuilder.getManyAndCount.mockResolvedValueOnce([[], 0]);

      await service.findAll(userId, {
        page: 1,
        limit: 10,
        status: TaskStatus.IN_PROGRESS,
        search: '100%_test!',
      });

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'task.status = :status',
        { status: TaskStatus.IN_PROGRESS },
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        "(task.title ILIKE :search ESCAPE '!' OR COALESCE(task.description, '') ILIKE :search ESCAPE '!')",
        { search: '%100!%!_test!!%' },
      );
    });

    it('should apply requested sorting strategies (DUE_ASC NULLS LAST and PRIORITY_DESC)', async () => {
      mockQueryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

      await service.findAll(userId, {
        page: 1,
        limit: 10,
        sortBy: TaskSortBy.DUE_ASC,
      });

      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith(
        'task.dueDate',
        'ASC',
        'NULLS LAST',
      );
      expect(mockQueryBuilder.addOrderBy).toHaveBeenCalledWith(
        'task.createdAt',
        'DESC',
      );

      await service.findAll(userId, {
        page: 1,
        limit: 10,
        sortBy: TaskSortBy.PRIORITY_DESC,
      });

      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith(
        'task.priority',
        'DESC',
      );
    });
  });

  describe('findOne', () => {
    it('should throw NotFoundException when task is missing or owned by another user', async () => {
      mockQueryBuilder.getOne.mockResolvedValueOnce(null);
      await expect(service.findOne(userId, taskId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should clear category and set completedAt when updating status to COMPLETED', async () => {
      const existing = makeTask({
        categoryId,
        category: {
          id: categoryId,
          name: 'Work',
          color: '#4f46e5',
        } as Category,
      });
      mockQueryBuilder.getOne
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(
          makeTask({
            status: TaskStatus.COMPLETED,
            completedAt: new Date(),
            categoryId: null,
            category: null,
          }),
        );

      const result = await service.update(userId, taskId, {
        categoryId: null,
        status: TaskStatus.COMPLETED,
      });

      expect(mockTasksRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          categoryId: null,
          category: null,
          status: TaskStatus.COMPLETED,
          completedAt: expect.any(Date) as Date,
        }),
      );
      expect(result.status).toBe(TaskStatus.COMPLETED);
    });
  });

  describe('complete and reopen', () => {
    it('should mark task as COMPLETED with completedAt timestamp', async () => {
      const existing = makeTask();
      mockQueryBuilder.getOne
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(
          makeTask({ status: TaskStatus.COMPLETED, completedAt: new Date() }),
        );

      const result = await service.complete(userId, taskId);

      expect(mockTasksRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: TaskStatus.COMPLETED,
          completedAt: expect.any(Date) as Date,
        }),
      );
      expect(result.status).toBe(TaskStatus.COMPLETED);
    });

    it('should reopen a completed task back to PENDING and clear completedAt', async () => {
      const existing = makeTask({
        status: TaskStatus.COMPLETED,
        completedAt: new Date(),
      });
      mockQueryBuilder.getOne
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(
          makeTask({ status: TaskStatus.PENDING, completedAt: null }),
        );

      const result = await service.reopen(userId, taskId);

      expect(mockTasksRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: TaskStatus.PENDING,
          completedAt: null,
        }),
      );
      expect(result.status).toBe(TaskStatus.PENDING);
      expect(result.completedAt).toBeNull();
    });
  });

  describe('remove', () => {
    it('should delete task scoped by id and userId', async () => {
      mockTasksRepo.delete.mockResolvedValueOnce({ affected: 1 });
      await expect(service.remove(userId, taskId)).resolves.toBeUndefined();
      expect(mockTasksRepo.delete).toHaveBeenCalledWith({ id: taskId, userId });
    });

    it('should throw NotFoundException when no owned task was deleted', async () => {
      mockTasksRepo.delete.mockResolvedValueOnce({ affected: 0 });
      await expect(service.remove(userId, taskId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
