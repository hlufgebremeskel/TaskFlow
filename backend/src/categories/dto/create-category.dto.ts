import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Work', maxLength: 80 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Category name must be a string' })
  @IsNotEmpty({ message: 'Category name is required' })
  @MaxLength(80, { message: 'Category name must not exceed 80 characters' })
  name!: string;

  @ApiPropertyOptional({
    example: '#4f46e5',
    nullable: true,
    description: 'Optional hex color code (#RGB or #RRGGBB)',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === undefined) {
      return undefined;
    }
    if (value === '' || value === null) {
      return null;
    }
    return typeof value === 'string' ? value.trim() : value;
  })
  @Matches(/^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/, {
    message: 'Color must be a valid hex color code (e.g. #4f46e5)',
  })
  color?: string | null;
}
