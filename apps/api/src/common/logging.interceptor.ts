import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

/**
 * Assigns/propagates an x-request-id header (generated when absent), attaches it
 * to the request object so the exception filter can surface it, and emits a
 * structured access log line with method/url/status/duration.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request & { requestId?: string }>();
    const response = ctx.getResponse<Response>();

    const incoming = request.headers['x-request-id'];
    const requestId =
      (Array.isArray(incoming) ? incoming[0] : incoming) || randomUUID();

    request.requestId = requestId;
    request.headers['x-request-id'] = requestId;
    response.setHeader('x-request-id', requestId);

    const start = Date.now();
    const { method, url } = request;

    const log = (status: number) => {
      const duration = Date.now() - start;
      this.logger.log(`[${requestId}] ${method} ${url} ${status} ${duration}ms`);
    };

    return next.handle().pipe(
      tap({
        next: () => log(response.statusCode),
        error: (err: { status?: number }) => log(err?.status ?? 500)
      })
    );
  }
}
