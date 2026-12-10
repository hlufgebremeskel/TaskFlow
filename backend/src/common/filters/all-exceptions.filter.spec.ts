import {
  ArgumentsHost,
  BadRequestException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { EntityNotFoundError, QueryFailedError } from 'typeorm';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;
  let mockHost: ArgumentsHost;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    filter = new AllExceptionsFilter();
    mockJson = jest.fn();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });

    mockHost = {
      switchToHttp: () => ({
        getResponse: () => ({ status: mockStatus }),
        getRequest: () => ({ method: 'POST', url: '/api/tasks' }),
      }),
    } as unknown as ArgumentsHost;
  });

  it('should format ValidationPipe array errors cleanly', () => {
    const exception = new BadRequestException({
      message: ['title must not be empty'],
      error: 'Bad Request',
      statusCode: 400,
    });

    filter.catch(exception, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        details: ['title must not be empty'],
        path: '/api/tasks',
      }),
    );
  });

  it('should map PostgreSQL unique constraint violation (23505) to 409 Conflict without leaking SQL', () => {
    const pgError = Object.assign(new Error('duplicate key value'), {
      code: '23505',
    });
    const exception = new QueryFailedError('INSERT INTO users...', [], pgError);

    filter.catch(exception, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 409,
        error: 'Conflict',
        message: 'A record with the provided value already exists.',
      }),
    );
  });

  it('should map unknown PostgreSQL errors to generic 500 without exposing database internals', () => {
    const pgError = Object.assign(new Error('syntax error near SELECT *'), {
      code: '42601',
    });
    const exception = new QueryFailedError(
      'SELECT * FROM secret_table',
      [],
      pgError,
    );

    filter.catch(exception, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    const [[payload]] = mockJson.mock.calls as Array<[{ message: string }]>;
    expect(payload.message).not.toContain('SELECT');
    expect(payload.message).toBe(
      'An unexpected internal error occurred. Please try again later.',
    );
  });

  it('should map TypeORM EntityNotFoundError to 404 Not Found', () => {
    const exception = new EntityNotFoundError('Task', { id: 'missing-id' });

    filter.catch(exception, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 404,
        error: 'Not Found',
      }),
    );
  });
});
