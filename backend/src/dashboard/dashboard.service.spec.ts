import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Task } from '../tasks/entities/task.entity';
import { TaskStatus } from '../tasks/enums/task-status.enum';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let mockQueryBuilder: {
    select: jest.Mock;
    addSelect: jest.Mock;
    where: jest.Mock;
    setParameters: jest.Mock;
    getRawOne: jest.Mock;
  };
  let mockTasksRepo: {
    createQueryBuilder: jest.Mock;
  };

  const userId = '11111111-1111-4111-8111-111111111111';

  beforeEach(async () => {
    mockQueryBuilder = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      getRawOne: jest.fn(),
    };

    mockTasksRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: getRepositoryToken(Task), useValue: mockTasksRepo },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  it('should scope query by userId and calculate completionPercentage accurately', async () => {
    mockQueryBuilder.getRawOne.mockResolvedValueOnce({
      total: '6',
      completed: '4',
      pending: '1',
      inProgress: '1',
      overdue: '1',
      dueToday: '1',
      upcoming: '0',
    });

    const stats = await service.getStats(userId, { clientDate: '2026-12-20' });

    expect(mockQueryBuilder.where).toHaveBeenCalledWith(
      'task.userId = :userId',
      { userId },
    );
    expect(mockQueryBuilder.setParameters).toHaveBeenCalledWith({
      completedStatus: TaskStatus.COMPLETED,
      pendingStatus: TaskStatus.PENDING,
      inProgressStatus: TaskStatus.IN_PROGRESS,
      dayStart: new Date('2026-12-20T00:00:00.000Z'),
      nextDayStart: new Date('2026-12-21T00:00:00.000Z'),
    });
    expect(stats).toEqual({
      total: 6,
      completed: 4,
      pending: 1,
      inProgress: 1,
      overdue: 1,
      dueToday: 1,
      upcoming: 0,
      completionPercentage: 67,
    });
  });

  it('should return zeros and 0% completion when user has no tasks', async () => {
    mockQueryBuilder.getRawOne.mockResolvedValueOnce({
      total: '0',
      completed: '0',
      pending: '0',
      inProgress: '0',
      overdue: '0',
      dueToday: '0',
      upcoming: '0',
    });

    const stats = await service.getStats(userId, { clientDate: '2026-12-20' });

    expect(stats).toEqual({
      total: 0,
      completed: 0,
      pending: 0,
      inProgress: 0,
      overdue: 0,
      dueToday: 0,
      upcoming: 0,
      completionPercentage: 0,
    });
  });

  it('should throw BadRequestException for an invalid clientDate', async () => {
    await expect(
      service.getStats(userId, { clientDate: '2026-02-30' }),
    ).rejects.toThrow(BadRequestException);
    expect(mockTasksRepo.createQueryBuilder).not.toHaveBeenCalled();
  });
});
