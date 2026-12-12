import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';
import type { ApiInfoResponse, HealthCheckResponse } from './app.service';
import { Public } from './auth/decorators/public.decorator';

@ApiTags('System')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Get TaskFlow API metadata' })
  @ApiResponse({
    status: 200,
    description: 'API metadata returned successfully',
  })
  getApiInfo(): ApiInfoResponse {
    return this.appService.getApiInfo();
  }

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Check API and PostgreSQL database connectivity' })
  @ApiResponse({ status: 200, description: 'Service and database are healthy' })
  @ApiResponse({ status: 503, description: 'Database connection unavailable' })
  checkHealth(): Promise<HealthCheckResponse> {
    return this.appService.checkHealth();
  }
}
