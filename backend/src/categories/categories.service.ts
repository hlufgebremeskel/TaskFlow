import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Task } from '../tasks/entities/task.entity';
import { CategoryItemDto } from './dto/category-response.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category } from './entities/category.entity';

interface CategoryTaskCountRaw {
  categoryId: string;
  count: string;
}

interface PostgresDriverError {
  code?: string;
}

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
  ) {}

  async create(
    userId: string,
    createCategoryDto: CreateCategoryDto,
  ): Promise<CategoryItemDto> {
    await this.ensureUniqueCategoryName(userId, createCategoryDto.name);

    const category = this.categoriesRepository.create({
      name: createCategoryDto.name,
      color: createCategoryDto.color ?? '#4f46e5',
      userId,
    });

    const saved = await this.saveWithConflictGuard(category);
    return this.toCategoryItem(saved, 0);
  }

  async findAll(userId: string): Promise<CategoryItemDto[]> {
    const categories = await this.categoriesRepository
      .createQueryBuilder('category')
      .where('category.userId = :userId', { userId })
      .orderBy('LOWER(category.name)', 'ASC')
      .addOrderBy('category.createdAt', 'ASC')
      .getMany();

    if (categories.length === 0) {
      return [];
    }

    const rawCounts = await this.tasksRepository
      .createQueryBuilder('task')
      .select('task.categoryId', 'categoryId')
      .addSelect('COUNT(task.id)', 'count')
      .where('task.userId = :userId', { userId })
      .andWhere('task.categoryId IS NOT NULL')
      .groupBy('task.categoryId')
      .getRawMany<CategoryTaskCountRaw>();

    const countMap = new Map<string, number>(
      rawCounts.map((row) => [row.categoryId, Number(row.count) || 0]),
    );

    return categories.map((category) =>
      this.toCategoryItem(category, countMap.get(category.id) ?? 0),
    );
  }

  async findOne(userId: string, id: string): Promise<CategoryItemDto> {
    const category = await this.findOwnedCategoryEntity(userId, id);
    const taskCount = await this.tasksRepository.count({
      where: { categoryId: id, userId },
    });

    return this.toCategoryItem(category, taskCount);
  }

  async update(
    userId: string,
    id: string,
    updateCategoryDto: UpdateCategoryDto,
  ): Promise<CategoryItemDto> {
    const category = await this.findOwnedCategoryEntity(userId, id);

    if (updateCategoryDto.name !== undefined) {
      await this.ensureUniqueCategoryName(userId, updateCategoryDto.name, id);
      category.name = updateCategoryDto.name;
    }

    if (updateCategoryDto.color !== undefined) {
      category.color = updateCategoryDto.color ?? null;
    }

    const saved = await this.saveWithConflictGuard(category);
    const taskCount = await this.tasksRepository.count({
      where: { categoryId: saved.id, userId },
    });

    return this.toCategoryItem(saved, taskCount);
  }

  async remove(userId: string, id: string): Promise<void> {
    // Database foreign key fk_tasks_category_id uses ON DELETE SET NULL,
    // so deleting a category preserves all user tasks as uncategorized.
    const result = await this.categoriesRepository.delete({ id, userId });
    if (!result.affected) {
      throw new NotFoundException('Category not found');
    }
  }

  private async findOwnedCategoryEntity(
    userId: string,
    id: string,
  ): Promise<Category> {
    const category = await this.categoriesRepository.findOne({
      where: { id, userId },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  private async ensureUniqueCategoryName(
    userId: string,
    name: string,
    excludeId?: string,
  ): Promise<void> {
    const qb = this.categoriesRepository
      .createQueryBuilder('category')
      .where('category.userId = :userId', { userId })
      .andWhere('LOWER(category.name) = LOWER(:name)', { name });

    if (excludeId) {
      qb.andWhere('category.id != :excludeId', { excludeId });
    }

    const existing = await qb.getOne();
    if (existing) {
      throw new ConflictException('A category with this name already exists');
    }
  }

  private async saveWithConflictGuard(category: Category): Promise<Category> {
    try {
      return await this.categoriesRepository.save(category);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const driverError = error.driverError as
          PostgresDriverError | undefined;
        if (driverError?.code === '23505') {
          throw new ConflictException(
            'A category with this name already exists',
          );
        }
      }
      throw error;
    }
  }

  private toCategoryItem(
    category: Category,
    taskCount: number,
  ): CategoryItemDto {
    return {
      id: category.id,
      name: category.name,
      color: category.color,
      userId: category.userId,
      taskCount,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    };
  }
}
