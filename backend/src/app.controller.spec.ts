import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;
  let mockDataSource: { query: jest.Mock };

  beforeEach(async () => {
    mockDataSource = {
      query: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: getDataSourceToken(),
          useValue: mockDataSource,
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('getApiInfo', () => {
    it('should return TaskFlow API metadata', () => {
      expect(appController.getApiInfo()).toEqual({
        status: 'ok',
        service: 'TaskFlow API',
        version: '1.0.0',
      });
    });
  });

  describe('checkHealth', () => {
    it('should return connected database status when query succeeds', async () => {
      const result = await appController.checkHealth();
      expect(mockDataSource.query).toHaveBeenCalledWith('SELECT 1');
      expect(result.status).toBe('ok');
      expect(result.database).toBe('connected');
      expect(result.timestamp).toBeDefined();
    });

    it('should throw ServiceUnavailableException when database query fails', async () => {
      mockDataSource.query.mockRejectedValueOnce(
        new Error('Connection refused'),
      );
      await expect(appController.checkHealth()).rejects.toThrow(
        ServiceUnavailableException,
      );
    });
  });
});
