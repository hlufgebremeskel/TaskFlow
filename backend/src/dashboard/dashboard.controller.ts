import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';
import { DashboardStatsQueryDto } from './dto/dashboard-stats-query.dto';
import { DashboardStatsResponseDto } from './dto/dashboard-stats-response.dto';

@ApiTags('Dashboard')
@ApiCookieAuth('access_token')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @ApiOperation({
    summary: 'Retrieve task statistics scoped to the authenticated user',
  })
  @ApiResponse({ status: 200, type: DashboardStatsResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid clientDate parameter' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  getStats(
    @CurrentUser('id') userId: string,
    @Query() query: DashboardStatsQueryDto,
  ): Promise<DashboardStatsResponseDto> {
    return this.dashboardService.getStats(userId, query);
  }
}
