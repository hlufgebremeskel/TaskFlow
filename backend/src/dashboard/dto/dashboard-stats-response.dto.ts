import { ApiProperty } from '@nestjs/swagger';

export class DashboardStatsResponseDto {
  @ApiProperty({ example: 12 })
  total!: number;

  @ApiProperty({ example: 5 })
  completed!: number;

  @ApiProperty({ example: 4 })
  pending!: number;

  @ApiProperty({ example: 3 })
  inProgress!: number;

  @ApiProperty({ example: 2 })
  overdue!: number;

  @ApiProperty({ example: 1 })
  dueToday!: number;

  @ApiProperty({ example: 4 })
  upcoming!: number;

  @ApiProperty({ example: 42 })
  completionPercentage!: number;
}
