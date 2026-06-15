import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger
} from '@nestjs/common';
import type { Request, Response } from 'express';

/**
 * Catches every error thrown in the request pipeline and returns a consistent
 * JSON envelope. 5xx errors are logged with their stack via the Nest Logger and
 * never leak internal messages to the client (generic 'Internal server error').
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const requestId =
      (request as Request & { requestId?: string }).requestId ??
      (request.headers['x-request-id'] as string | undefined);

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let error = 'Internal Server Error';
    let message: string | string[] = 'Internal server error';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
        error = exception.name;
      } else if (body && typeof body === 'object') {
        const obj = body as Record<string, unknown>;
        message = (obj.message as string | string[]) ?? exception.message;
        error = (obj.error as string) ?? exception.name;
      } else {
        message = exception.message;
        error = exception.name;
      }
    }

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const stack = exception instanceof Error ? exception.stack : String(exception);
      this.logger.error(
        `[${requestId ?? 'no-request-id'}] ${request.method} ${request.url} -> ${statusCode}`,
        stack
      );
      // Never leak internal error details on 5xx.
      error = 'Internal Server Error';
      message = 'Internal server error';
    }

    response.status(statusCode).json({
      statusCode,
      error,
      message,
      requestId: requestId ?? null,
      timestamp: new Date().toISOString(),
      path: request.url
    });
  }
}
