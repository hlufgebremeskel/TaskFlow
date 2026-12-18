import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CategoriesService } from './categories.service';
import {
  CategoryDeleteResponseDto,
  CategoryItemDto,
} from './dto/category-response.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@ApiTags('Categories')
@ApiCookieAuth('access_token')
@ApiBearerAuth()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new category for the authenticated user' })
  @ApiResponse({ status: 201, type: CategoryItemDto })
  @ApiResponse({ status: 400, description: 'Invalid category payload' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 409, description: 'Duplicate category name' })
  create(
    @CurrentUser('id') userId: string,
    @Body() createCategoryDto: CreateCategoryDto,
  ): Promise<CategoryItemDto> {
    return this.categoriesService.create(userId, createCategoryDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Retrieve all categories owned by the authenticated user',
  })
  @ApiResponse({ status: 200, type: [CategoryItemDto] })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  findAll(@CurrentUser('id') userId: string): Promise<CategoryItemDto[]> {
    return this.categoriesService.findAll(userId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Retrieve a single category owned by the authenticated user',
  })
  @ApiResponse({ status: 200, type: CategoryItemDto })
  @ApiResponse({ status: 400, description: 'Invalid category UUID' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Category not found' })
  findOne(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CategoryItemDto> {
    return this.categoriesService.findOne(userId, id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Rename or update color of a category owned by the user',
  })
  @ApiResponse({ status: 200, type: CategoryItemDto })
  @ApiResponse({ status: 400, description: 'Invalid update payload or UUID' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Category not found' })
  @ApiResponse({ status: 409, description: 'Duplicate category name' })
  update(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() updateCategoryDto: UpdateCategoryDto,
  ): Promise<CategoryItemDto> {
    return this.categoriesService.update(userId, id, updateCategoryDto);
  }

  @Delete(':id')
  @ApiOperation({
    summary:
      'Delete a category owned by the user (preserves assigned tasks as uncategorized)',
  })
  @ApiResponse({ status: 200, type: CategoryDeleteResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid category UUID' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Category not found' })
  async remove(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CategoryDeleteResponseDto> {
    await this.categoriesService.remove(userId, id);
    return { message: 'Category deleted successfully' };
  }
}
