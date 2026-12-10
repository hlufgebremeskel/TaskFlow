import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

export interface ApiInfoResponse {
  status: string;
  service: string;
  version: string;
}

export interface HealthCheckResponse {
  status: string;
  database: string;
  timestamp: string;
}

@Injectable()
export class AppService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  getApiInfo(): ApiInfoResponse {
    return {
      status: 'ok',
      service: 'TaskFlow API',
      version: '1.0.0',
    };
  }

  async checkHealth(): Promise<HealthCheckResponse> {
    try {
      await this.dataSource.query('SELECT 1');
      return {
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException(
        'Database connection is currently unavailable.',
      );
    }
  }
}
