import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsOptional, Matches } from 'class-validator';

export class DashboardStatsQueryDto {
  @ApiPropertyOptional({
    description:
      'Client local calendar date (YYYY-MM-DD) used as today reference for overdue, dueToday, and upcoming counts',
    example: '2026-12-20',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === '' ? undefined : value,
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'clientDate must be formatted as YYYY-MM-DD',
  })
  @IsDateString(
    { strict: true },
    { message: 'clientDate must be a valid calendar date' },
  )
  clientDate?: string;
}
