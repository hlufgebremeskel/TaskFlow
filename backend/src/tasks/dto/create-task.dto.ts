import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { TaskPriority } from '../enums/task-priority.enum';
import { TaskStatus } from '../enums/task-status.enum';

export class CreateTaskDto {
  @ApiProperty({ example: 'Implement task CRUD API', maxLength: 200 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Task title is required' })
  @MaxLength(200, { message: 'Task title must not exceed 200 characters' })
  title!: string;

  @ApiPropertyOptional({
    example: 'Create DTOs, service ownership checks, and controller endpoints',
    nullable: true,
    maxLength: 5000,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Description must be a string' })
  @MaxLength(5000, { message: 'Description must not exceed 5000 characters' })
  description?: string | null;

  @ApiPropertyOptional({
    enum: TaskPriority,
    default: TaskPriority.MEDIUM,
    example: TaskPriority.HIGH,
  })
  @IsOptional()
  @IsEnum(TaskPriority, {
    message: 'Priority must be one of LOW, MEDIUM, or HIGH',
  })
  priority?: TaskPriority;

  @ApiPropertyOptional({
    enum: TaskStatus,
    default: TaskStatus.PENDING,
    example: TaskStatus.PENDING,
  })
  @IsOptional()
  @IsEnum(TaskStatus, {
    message: 'Status must be one of PENDING, IN_PROGRESS, or COMPLETED',
  })
  status?: TaskStatus;

  @ApiPropertyOptional({
    example: '2026-12-20T17:00:00.000Z',
    nullable: true,
    description: 'ISO 8601 date or timestamp string',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === '' ? null : value))
  @IsDateString(
    { strict: true },
    { message: 'Due date must be a valid ISO 8601 date string' },
  )
  dueDate?: string | null;

  @ApiPropertyOptional({
    example: '550e8400-e29b-41d4-a716-446655440000',
    nullable: true,
    description: 'Category UUID belonging to the authenticated user',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === '' ? null : value))
  @IsUUID('all', { message: 'Category ID must be a valid UUID' })
  categoryId?: string | null;
}
