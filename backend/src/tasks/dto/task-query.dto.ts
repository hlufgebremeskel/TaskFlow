import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { TaskDeadlineFilter } from '../enums/task-deadline-filter.enum';
import { TaskPriority } from '../enums/task-priority.enum';
import { TaskSortBy } from '../enums/task-sort-by.enum';
import { TaskStatus } from '../enums/task-status.enum';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  value === '' ? undefined : value;

export class TaskQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: TaskStatus,
    description: 'Filter tasks by workflow status',
    example: TaskStatus.PENDING,
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEnum(TaskStatus, {
    message: 'Status filter must be PENDING, IN_PROGRESS, or COMPLETED',
  })
  status?: TaskStatus;

  @ApiPropertyOptional({
    enum: TaskPriority,
    description: 'Filter tasks by priority level',
    example: TaskPriority.HIGH,
  })
  @IsOptional()
  @Transform(emptyToUndefined)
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
  @Transform(emptyToUndefined)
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
  @Transform(emptyToUndefined)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'clientDate must be formatted as YYYY-MM-DD',
  })
  @IsDateString(
    { strict: true },
    { message: 'clientDate must be a valid calendar date' },
  )
  clientDate?: string;

  @ApiPropertyOptional({
    description: 'Filter tasks assigned to a specific category UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('all', { message: 'Category filter must be a valid UUID' })
  categoryId?: string;

  @ApiPropertyOptional({
    description: 'Case-insensitive search across task title and description',
    example: 'authentication',
    maxLength: 120,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsString({ message: 'Search query must be a string' })
  @MaxLength(120, { message: 'Search query must not exceed 120 characters' })
  search?: string;

  @ApiPropertyOptional({
    enum: TaskSortBy,
    default: TaskSortBy.CREATED_DESC,
    description: 'Sort order for returned task list',
    example: TaskSortBy.DUE_ASC,
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEnum(TaskSortBy, {
    message:
      'sortBy must be CREATED_DESC, CREATED_ASC, DUE_ASC, DUE_DESC, PRIORITY_DESC, or PRIORITY_ASC',
  })
  sortBy?: TaskSortBy;
}
