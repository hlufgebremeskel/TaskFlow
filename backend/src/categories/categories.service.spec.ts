import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { Task } from '../tasks/entities/task.entity';
import { CategoriesService } from './categories.service';
import { Category } from './entities/category.entity';

describe('CategoriesService', () => {
  let service: CategoriesService;

  let mockCategoryQb: {
    where: jest.Mock;
    andWhere: jest.Mock;
    orderBy: jest.Mock;
    addOrderBy: jest.Mock;
    getOne: jest.Mock;
    getMany: jest.Mock;
  };

  let mockTaskQb: {
    select: jest.Mock;
    addSelect: jest.Mock;
    where: jest.Mock;
    andWhere: jest.Mock;
    groupBy: jest.Mock;
    getRawMany: jest.Mock;
  };

  let mockCategoriesRepo: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    delete: jest.Mock;
    createQueryBuilder: jest.Mock;
  };

  let mockTasksRepo: {
    count: jest.Mock;
    createQueryBuilder: jest.Mock;
  };

  const userId = '11111111-1111-4111-8111-111111111111';
  const categoryId = '33333333-3333-4333-8333-333333333333';

  const makeCategory = (overrides: Partial<Category> = {}): Category => ({
    id: categoryId,
    name: 'Work',
    color: '#4f46e5',
    userId,
    user: undefined as never,
    tasks: [],
    createdAt: new Date('2026-12-18T10:00:00Z'),
    updatedAt: new Date('2026-12-18T10:00:00Z'),
    ...overrides,
  });

  beforeEach(async () => {
    mockCategoryQb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
      getMany: jest.fn(),
    };

    mockTaskQb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn(),
    };

    mockCategoriesRepo = {
      create: jest.fn((data: Partial<Category>) => ({
        id: categoryId,
        createdAt: new Date('2026-12-18T10:00:00Z'),
        updatedAt: new Date('2026-12-18T10:00:00Z'),
        ...data,
      })),
      save: jest.fn((entity: Category) => Promise.resolve(entity)),
      findOne: jest.fn(),
      delete: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockCategoryQb),
    };

    mockTasksRepo = {
      count: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockTaskQb),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        {
          provide: getRepositoryToken(Category),
          useValue: mockCategoriesRepo,
        },
        {
          provide: getRepositoryToken(Task),
          useValue: mockTasksRepo,
        },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
  });

  describe('create', () => {
    it('should create a category with default color and zero initial taskCount', async () => {
      mockCategoryQb.getOne.mockResolvedValueOnce(null);

      const result = await service.create(userId, { name: 'Study' });

      expect(mockCategoryQb.where).toHaveBeenCalledWith(
        'category.userId = :userId',
        { userId },
      );
      expect(mockCategoryQb.andWhere).toHaveBeenCalledWith(
        'LOWER(category.name) = LOWER(:name)',
        { name: 'Study' },
      );
      expect(mockCategoriesRepo.create).toHaveBeenCalledWith({
        name: 'Study',
        color: '#4f46e5',
        userId,
      });
      expect(result.name).toBe('Study');
      expect(result.color).toBe('#4f46e5');
      expect(result.taskCount).toBe(0);
    });

    it('should reject duplicate category name (case-insensitive) for same user', async () => {
      mockCategoryQb.getOne.mockResolvedValueOnce(
        makeCategory({ name: 'Work' }),
      );

      await expect(service.create(userId, { name: 'work' })).rejects.toThrow(
        ConflictException,
      );
      expect(mockCategoriesRepo.save).not.toHaveBeenCalled();
    });

    it('should map PostgreSQL 23505 unique violation on save to ConflictException', async () => {
      mockCategoryQb.getOne.mockResolvedValueOnce(null);
      const driverError = Object.assign(new Error('duplicate key'), {
        code: '23505',
      });
      mockCategoriesRepo.save.mockRejectedValueOnce(
        new QueryFailedError('INSERT INTO categories', [], driverError),
      );

      await expect(service.create(userId, { name: 'Work' })).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findAll', () => {
    it('should return user categories sorted by name with accurate task counts', async () => {
      const cat1 = makeCategory({
        id: 'cat-1',
        name: 'Health',
        color: '#059669',
      });
      const cat2 = makeCategory({
        id: 'cat-2',
        name: 'Work',
        color: '#4f46e5',
      });

      mockCategoryQb.getMany.mockResolvedValueOnce([cat1, cat2]);
      mockTaskQb.getRawMany.mockResolvedValueOnce([
        { categoryId: 'cat-2', count: '3' },
      ]);

      const result = await service.findAll(userId);

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('Health');
      expect(result[0].taskCount).toBe(0);
      expect(result[1].name).toBe('Work');
      expect(result[1].taskCount).toBe(3);
    });

    it('should skip task count query when user has no categories', async () => {
      mockCategoryQb.getMany.mockResolvedValueOnce([]);

      const result = await service.findAll(userId);

      expect(result).toEqual([]);
      expect(mockTasksRepo.createQueryBuilder).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should throw NotFoundException when category does not belong to user', async () => {
      mockCategoriesRepo.findOne.mockResolvedValueOnce(null);

      await expect(service.findOne(userId, categoryId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should rename and recolor an owned category', async () => {
      const existing = makeCategory({ name: 'Work', color: '#4f46e5' });
      mockCategoriesRepo.findOne.mockResolvedValueOnce(existing);
      mockCategoryQb.getOne.mockResolvedValueOnce(null);
      mockTasksRepo.count.mockResolvedValueOnce(2);

      const result = await service.update(userId, categoryId, {
        name: 'Engineering',
        color: '#2563eb',
      });

      expect(mockCategoryQb.andWhere).toHaveBeenCalledWith(
        'category.id != :excludeId',
        { excludeId: categoryId },
      );
      expect(result.name).toBe('Engineering');
      expect(result.color).toBe('#2563eb');
      expect(result.taskCount).toBe(2);
    });

    it('should reject renaming to another existing category name for the same user', async () => {
      const existing = makeCategory({ id: 'cat-1', name: 'Personal' });
      mockCategoriesRepo.findOne.mockResolvedValueOnce(existing);
      mockCategoryQb.getOne.mockResolvedValueOnce(
        makeCategory({ id: 'cat-2', name: 'Work' }),
      );

      await expect(
        service.update(userId, 'cat-1', { name: 'work' }),
      ).rejects.toThrow(ConflictException);
      expect(mockCategoriesRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should delete category scoped by id and userId', async () => {
      mockCategoriesRepo.delete.mockResolvedValueOnce({ affected: 1 });

      await expect(service.remove(userId, categoryId)).resolves.toBeUndefined();
      expect(mockCategoriesRepo.delete).toHaveBeenCalledWith({
        id: categoryId,
        userId,
      });
    });

    it('should throw NotFoundException when deleting unowned or missing category', async () => {
      mockCategoriesRepo.delete.mockResolvedValueOnce({ affected: 0 });

      await expect(service.remove(userId, categoryId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
