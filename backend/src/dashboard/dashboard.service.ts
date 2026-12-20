import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task } from '../tasks/entities/task.entity';
import { TaskStatus } from '../tasks/enums/task-status.enum';
import { getDayBoundariesUtc } from '../tasks/utils/due-date.util';
import { DashboardStatsQueryDto } from './dto/dashboard-stats-query.dto';
import { DashboardStatsResponseDto } from './dto/dashboard-stats-response.dto';

interface DashboardStatsRaw {
  total?: string | number | null;
  completed?: string | number | null;
  pending?: string | number | null;
  inProgress?: string | number | null;
  overdue?: string | number | null;
  dueToday?: string | number | null;
  upcoming?: string | number | null;
}

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
  ) {}

  async getStats(
    userId: string,
    query?: DashboardStatsQueryDto,
  ): Promise<DashboardStatsResponseDto> {
    const { dayStart, nextDayStart } = getDayBoundariesUtc(query?.clientDate);

    const raw = await this.tasksRepository
      .createQueryBuilder('task')
      .select('COUNT(task.id)', 'total')
      .addSelect(
        'COALESCE(SUM(CASE WHEN task.status = :completedStatus THEN 1 ELSE 0 END), 0)',
        'completed',
      )
      .addSelect(
        'COALESCE(SUM(CASE WHEN task.status = :pendingStatus THEN 1 ELSE 0 END), 0)',
        'pending',
      )
      .addSelect(
        'COALESCE(SUM(CASE WHEN task.status = :inProgressStatus THEN 1 ELSE 0 END), 0)',
        'inProgress',
      )
      .addSelect(
        'COALESCE(SUM(CASE WHEN task.status != :completedStatus AND task.dueDate IS NOT NULL AND task.dueDate < :dayStart THEN 1 ELSE 0 END), 0)',
        'overdue',
      )
      .addSelect(
        'COALESCE(SUM(CASE WHEN task.status != :completedStatus AND task.dueDate >= :dayStart AND task.dueDate < :nextDayStart THEN 1 ELSE 0 END), 0)',
        'dueToday',
      )
      .addSelect(
        'COALESCE(SUM(CASE WHEN task.status != :completedStatus AND task.dueDate >= :nextDayStart THEN 1 ELSE 0 END), 0)',
        'upcoming',
      )
      .where('task.userId = :userId', { userId })
      .setParameters({
        completedStatus: TaskStatus.COMPLETED,
        pendingStatus: TaskStatus.PENDING,
        inProgressStatus: TaskStatus.IN_PROGRESS,
        dayStart,
        nextDayStart,
      })
      .getRawOne<DashboardStatsRaw>();

    const total = Number(raw?.total ?? 0);
    const completed = Number(raw?.completed ?? 0);
    const pending = Number(raw?.pending ?? 0);
    const inProgress = Number(raw?.inProgress ?? 0);
    const overdue = Number(raw?.overdue ?? 0);
    const dueToday = Number(raw?.dueToday ?? 0);
    const upcoming = Number(raw?.upcoming ?? 0);
    const completionPercentage =
      total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      completed,
      pending,
      inProgress,
      overdue,
      dueToday,
      upcoming,
      completionPercentage,
    };
  }
}
