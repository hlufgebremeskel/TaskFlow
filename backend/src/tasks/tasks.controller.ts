import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateTaskDto } from './dto/create-task.dto';
import { TaskQueryDto } from './dto/task-query.dto';
import {
  PaginatedTasksResponseDto,
  TaskDeleteResponseDto,
  TaskItemDto,
} from './dto/task-response.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task } from './entities/task.entity';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@ApiCookieAuth('access_token')
@ApiBearerAuth()
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new task for the authenticated user' })
  @ApiResponse({ status: 201, type: TaskItemDto })
  @ApiResponse({ status: 400, description: 'Invalid task payload or category' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  create(
    @CurrentUser('id') userId: string,
    @Body() createTaskDto: CreateTaskDto,
  ): Promise<Task> {
    return this.tasksService.create(userId, createTaskDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Retrieve paginated tasks for the authenticated user',
  })
  @ApiResponse({ status: 200, type: PaginatedTasksResponseDto })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  findAll(
    @CurrentUser('id') userId: string,
    @Query() query: TaskQueryDto,
  ): Promise<PaginatedTasksResponseDto> {
    return this.tasksService.findAll(userId, query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Retrieve a single task owned by the authenticated user',
  })
  @ApiResponse({ status: 200, type: TaskItemDto })
  @ApiResponse({ status: 400, description: 'Invalid task UUID' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  findOne(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<Task> {
    return this.tasksService.findOne(userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a task owned by the authenticated user' })
  @ApiResponse({ status: 200, type: TaskItemDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid update payload or category',
  })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  update(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() updateTaskDto: UpdateTaskDto,
  ): Promise<Task> {
    return this.tasksService.update(userId, id, updateTaskDto);
  }

  @Patch(':id/complete')
  @ApiOperation({ summary: 'Mark a task as completed' })
  @ApiResponse({ status: 200, type: TaskItemDto })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  complete(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<Task> {
    return this.tasksService.complete(userId, id);
  }

  @Patch(':id/reopen')
  @ApiOperation({ summary: 'Reopen a completed task back to pending' })
  @ApiResponse({ status: 200, type: TaskItemDto })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  reopen(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<Task> {
    return this.tasksService.reopen(userId, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a task owned by the authenticated user' })
  @ApiResponse({ status: 200, type: TaskDeleteResponseDto })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Task not found' })
  async remove(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<TaskDeleteResponseDto> {
    await this.tasksService.remove(userId, id);
    return { message: 'Task deleted successfully' };
  }
}
