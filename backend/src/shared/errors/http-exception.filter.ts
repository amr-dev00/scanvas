import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { AppError } from './app-error';

const CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'TOO_MANY_REQUESTS',
  503: 'SERVICE_UNAVAILABLE',
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    if (res.headersSent) return;

    if (exception instanceof AppError) {
      const error: Record<string, unknown> = { code: exception.code, message: exception.message };
      if (exception.fields) error.fields = exception.fields;
      return res.status(exception.getStatus()).json({ error });
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message = typeof body === 'string' ? body : ((body as any).message ?? exception.message);
      return res.status(status).json({
        error: { code: CODES[status] ?? `HTTP_${status}`, message: Array.isArray(message) ? message.join(', ') : String(message) },
      });
    }

    const req = host.switchToHttp().getRequest();
    this.logger.error(`Unhandled error on ${req?.url}`, (exception as Error)?.stack ?? String(exception));
    return res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  }
}
