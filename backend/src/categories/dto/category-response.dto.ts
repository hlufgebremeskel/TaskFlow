import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CategoryItemDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'Work' })
  name!: string;

  @ApiPropertyOptional({ example: '#4f46e5', nullable: true })
  color!: string | null;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  userId!: string;

  @ApiProperty({
    example: 4,
    description: 'Number of user tasks currently assigned to this category',
  })
  taskCount!: number;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class CategoryDeleteResponseDto {
  @ApiProperty({ example: 'Category deleted successfully' })
  message!: string;
}
