import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, Matches } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { TaskDeadlineFilter } from '../enums/task-deadline-filter.enum';
import { TaskPriority } from '../enums/task-priority.enum';

export class TaskQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: TaskPriority,
    description: 'Filter tasks by priority level',
    example: TaskPriority.HIGH,
  })
  @IsOptional()
  @IsEnum(TaskPriority, {
    message: 'Priority filter must be LOW, MEDIUM, or HIGH',
  })
  priority?: TaskPriority;

  @ApiPropertyOptional({
    enum: TaskDeadlineFilter,
    description:
      'Filter tasks by deadline state relative to clientDate or UTC today',
    example: TaskDeadlineFilter.OVERDUE,
  })
  @IsOptional()
  @IsEnum(TaskDeadlineFilter, {
    message:
      'Deadline filter must be OVERDUE, DUE_TODAY, UPCOMING, or NO_DUE_DATE',
  })
  deadline?: TaskDeadlineFilter;

  @ApiPropertyOptional({
    description:
      'Client local calendar date (YYYY-MM-DD) used as today reference for deadline filtering',
    example: '2026-12-16',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'clientDate must be formatted as YYYY-MM-DD',
  })
  @IsDateString(
    { strict: true },
    { message: 'clientDate must be a valid calendar date' },
  )
  clientDate?: string;
}
