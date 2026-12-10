import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { EntityNotFoundError, QueryFailedError } from 'typeorm';
import { ErrorResponse } from '../interfaces/error-response.interface';

interface HttpExceptionPayload {
  message?: string | string[];
  error?: string;
}

interface PostgresDriverError {
  code?: string;
}

/**
 * Global exception filter ensuring consistent error responses across the API
 * while hiding internal database queries, stack traces, and sensitive details.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { statusCode, error, message, details } =
      this.normalizeException(exception);

    const logMessage = `${request.method} ${request.url} -> ${statusCode} ${error}: ${message}`;
    if (statusCode >= 500) {
      const stack = exception instanceof Error ? exception.stack : undefined;
      this.logger.error(logMessage, stack);
    } else {
      this.logger.warn(logMessage);
    }

    const body: ErrorResponse = {
      success: false,
      statusCode,
      error,
      message,
      ...(details && details.length > 0 ? { details } : {}),
      path: request.url,
      timestamp: new Date().toISOString(),
    };

    response.status(statusCode).json(body);
  }

  private normalizeException(exception: unknown): {
    statusCode: number;
    error: string;
    message: string;
    details?: string[];
  } {
    if (exception instanceof HttpException) {
      return this.handleHttpException(exception);
    }

    if (exception instanceof QueryFailedError) {
      const driverError = exception.driverError as
        PostgresDriverError | undefined;
      return this.handlePostgresErrorCode(driverError?.code);
    }

    if (exception instanceof EntityNotFoundError) {
      return {
        statusCode: HttpStatus.NOT_FOUND,
        error: 'Not Found',
        message: 'Requested resource was not found.',
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'An unexpected internal error occurred. Please try again later.',
    };
  }

  private handleHttpException(exception: HttpException): {
    statusCode: number;
    error: string;
    message: string;
    details?: string[];
  } {
    const statusCode = exception.getStatus();
    const rawResponse = exception.getResponse();

    if (typeof rawResponse === 'string') {
      return {
        statusCode,
        error: exception.name.replace(/Exception$/, '') || 'Error',
        message: rawResponse,
      };
    }

    const payload = rawResponse as HttpExceptionPayload;
    const errorTitle =
      payload.error || exception.name.replace(/Exception$/, '');

    if (Array.isArray(payload.message)) {
      return {
        statusCode,
        error: errorTitle,
        message: 'Validation failed',
        details: payload.message,
      };
    }

    return {
      statusCode,
      error: errorTitle,
      message: payload.message || exception.message,
    };
  }

  private handlePostgresErrorCode(code?: string): {
    statusCode: number;
    error: string;
    message: string;
  } {
    switch (code) {
      case '23505':
        return {
          statusCode: HttpStatus.CONFLICT,
          error: 'Conflict',
          message: 'A record with the provided value already exists.',
        };
      case '23503':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: 'Referenced resource does not exist or cannot be modified.',
        };
      case '22P02':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: 'Invalid identifier format.',
        };
      default:
        return {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          error: 'Internal Server Error',
          message:
            'An unexpected internal error occurred. Please try again later.',
        };
    }
  }
}
