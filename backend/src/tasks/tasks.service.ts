import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { PaginatedTasksResponseDto } from './dto/task-response.dto';
import { TaskQueryDto } from './dto/task-query.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task } from './entities/task.entity';
import { TaskDeadlineFilter } from './enums/task-deadline-filter.enum';
import { TaskPriority } from './enums/task-priority.enum';
import { TaskSortBy } from './enums/task-sort-by.enum';
import { TaskStatus } from './enums/task-status.enum';
import {
  getDayBoundariesUtc,
  normalizeDueDateInput,
} from './utils/due-date.util';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
  ) {}

  async create(userId: string, createTaskDto: CreateTaskDto): Promise<Task> {
    let categoryId: string | null = null;
    if (createTaskDto.categoryId) {
      const category = await this.verifyOwnedCategory(
        userId,
        createTaskDto.categoryId,
      );
      categoryId = category.id;
    }

    const status = createTaskDto.status ?? TaskStatus.PENDING;
    const task = this.tasksRepository.create({
      title: createTaskDto.title,
      description:
        createTaskDto.description !== undefined
          ? createTaskDto.description
          : null,
      priority: createTaskDto.priority ?? TaskPriority.MEDIUM,
      status,
      dueDate: createTaskDto.dueDate
        ? normalizeDueDateInput(createTaskDto.dueDate)
        : null,
      completedAt: status === TaskStatus.COMPLETED ? new Date() : null,
      userId,
      categoryId,
    });

    const saved = await this.tasksRepository.save(task);
    return this.findOne(userId, saved.id);
  }

  async findAll(
    userId: string,
    query: TaskQueryDto,
  ): Promise<PaginatedTasksResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const qb = this.tasksRepository
      .createQueryBuilder('task')
      .leftJoin('task.category', 'category')
      .addSelect(['category.id', 'category.name', 'category.color'])
      .where('task.userId = :userId', { userId });

    if (query.status) {
      qb.andWhere('task.status = :status', { status: query.status });
    }

    if (query.priority) {
      qb.andWhere('task.priority = :priority', { priority: query.priority });
    }

    if (query.categoryId) {
      qb.andWhere('task.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    if (query.deadline) {
      this.applyDeadlineFilter(qb, query.deadline, query.clientDate);
    }

    if (query.search) {
      const escapedSearch = query.search.replace(/[!%_]/g, '!$&');
      qb.andWhere(
        "(task.title ILIKE :search ESCAPE '!' OR COALESCE(task.description, '') ILIKE :search ESCAPE '!')",
        { search: `%${escapedSearch}%` },
      );
    }

    this.applySorting(qb, query.sortBy);

    const [data, total] = await qb.skip(skip).take(limit).getManyAndCount();

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1 && totalPages > 0,
      },
    };
  }

  async findOne(userId: string, id: string): Promise<Task> {
    const task = await this.tasksRepository
      .createQueryBuilder('task')
      .leftJoin('task.category', 'category')
      .addSelect(['category.id', 'category.name', 'category.color'])
      .where('task.id = :id', { id })
      .andWhere('task.userId = :userId', { userId })
      .getOne();

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  async update(
    userId: string,
    id: string,
    updateTaskDto: UpdateTaskDto,
  ): Promise<Task> {
    const task = await this.findOne(userId, id);

    if (updateTaskDto.categoryId !== undefined) {
      if (updateTaskDto.categoryId === null) {
        task.categoryId = null;
        task.category = null;
      } else {
        const category = await this.verifyOwnedCategory(
          userId,
          updateTaskDto.categoryId,
        );
        task.categoryId = category.id;
        task.category = category;
      }
    }

    if (updateTaskDto.title !== undefined) {
      task.title = updateTaskDto.title;
    }

    if (updateTaskDto.description !== undefined) {
      task.description = updateTaskDto.description;
    }

    if (updateTaskDto.priority !== undefined) {
      task.priority = updateTaskDto.priority;
    }

    if (updateTaskDto.dueDate !== undefined) {
      task.dueDate = updateTaskDto.dueDate
        ? normalizeDueDateInput(updateTaskDto.dueDate)
        : null;
    }

    if (updateTaskDto.status !== undefined) {
      this.applyStatusTransition(task, updateTaskDto.status);
    }

    await this.tasksRepository.save(task);
    return this.findOne(userId, id);
  }

  async complete(userId: string, id: string): Promise<Task> {
    const task = await this.findOne(userId, id);
    this.applyStatusTransition(task, TaskStatus.COMPLETED);
    await this.tasksRepository.save(task);
    return this.findOne(userId, id);
  }

  async reopen(userId: string, id: string): Promise<Task> {
    const task = await this.findOne(userId, id);
    this.applyStatusTransition(task, TaskStatus.PENDING);
    await this.tasksRepository.save(task);
    return this.findOne(userId, id);
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.tasksRepository.delete({ id, userId });
    if (!result.affected) {
      throw new NotFoundException('Task not found');
    }
  }

  private applyDeadlineFilter(
    qb: ReturnType<Repository<Task>['createQueryBuilder']>,
    deadline: TaskDeadlineFilter,
    clientDate?: string,
  ): void {
    if (deadline === TaskDeadlineFilter.NO_DUE_DATE) {
      qb.andWhere('task.dueDate IS NULL');
      return;
    }

    const { dayStart, nextDayStart } = getDayBoundariesUtc(clientDate);
    qb.andWhere('task.status != :completedStatus', {
      completedStatus: TaskStatus.COMPLETED,
    });

    switch (deadline) {
      case TaskDeadlineFilter.OVERDUE:
        qb.andWhere('task.dueDate IS NOT NULL').andWhere(
          'task.dueDate < :dayStart',
          { dayStart },
        );
        break;
      case TaskDeadlineFilter.DUE_TODAY:
        qb.andWhere('task.dueDate >= :dayStart', { dayStart }).andWhere(
          'task.dueDate < :nextDayStart',
          { nextDayStart },
        );
        break;
      case TaskDeadlineFilter.UPCOMING:
        qb.andWhere('task.dueDate >= :nextDayStart', { nextDayStart });
        break;
    }
  }

  private applySorting(
    qb: ReturnType<Repository<Task>['createQueryBuilder']>,
    sortBy?: TaskSortBy,
  ): void {
    switch (sortBy) {
      case TaskSortBy.CREATED_ASC:
        qb.orderBy('task.createdAt', 'ASC');
        break;
      case TaskSortBy.DUE_ASC:
        qb.orderBy('task.dueDate', 'ASC', 'NULLS LAST').addOrderBy(
          'task.createdAt',
          'DESC',
        );
        break;
      case TaskSortBy.DUE_DESC:
        qb.orderBy('task.dueDate', 'DESC', 'NULLS LAST').addOrderBy(
          'task.createdAt',
          'DESC',
        );
        break;
      case TaskSortBy.PRIORITY_DESC:
        qb.orderBy('task.priority', 'DESC').addOrderBy(
          'task.createdAt',
          'DESC',
        );
        break;
      case TaskSortBy.PRIORITY_ASC:
        qb.orderBy('task.priority', 'ASC').addOrderBy('task.createdAt', 'DESC');
        break;
      case TaskSortBy.CREATED_DESC:
      default:
        qb.orderBy('task.createdAt', 'DESC');
        break;
    }
  }

  private async verifyOwnedCategory(
    userId: string,
    categoryId: string,
  ): Promise<Category> {
    const category = await this.categoriesRepository.findOne({
      where: { id: categoryId, userId },
    });

    if (!category) {
      throw new BadRequestException(
        'Selected category does not exist or does not belong to you',
      );
    }

    return category;
  }

  private applyStatusTransition(task: Task, nextStatus: TaskStatus): void {
    if (nextStatus === TaskStatus.COMPLETED) {
      if (task.status !== TaskStatus.COMPLETED || !task.completedAt) {
        task.completedAt = new Date();
      }
    } else {
      task.completedAt = null;
    }
    task.status = nextStatus;
  }
}
