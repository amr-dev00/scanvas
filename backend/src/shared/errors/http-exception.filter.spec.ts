import { ArgumentsHost, HttpException, NotFoundException } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { AppError } from './app-error';
import { HttpExceptionFilter } from './http-exception.filter';

function run(exception: unknown) {
  const res: any = { headersSent: false, status: jest.fn().mockReturnThis(), json: jest.fn() };
  const host = { switchToHttp: () => ({ getResponse: () => res, getRequest: () => ({ url: '/api/x' }) }) } as unknown as ArgumentsHost;
  new HttpExceptionFilter().catch(exception, host);
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
}

describe('HttpExceptionFilter', () => {
  it('renders AppError with code, message and fields', () => {
    const out = run(new AppError('EMAIL_TAKEN', 409, 'Email already registered', { email: 'taken' }));
    expect(out).toEqual({ status: 409, body: { error: { code: 'EMAIL_TAKEN', message: 'Email already registered', fields: { email: 'taken' } } } });
  });

  it('maps framework exceptions to stable codes', () => {
    expect(run(new NotFoundException()).body.error.code).toBe('NOT_FOUND');
    expect(run(new ThrottlerException()).status).toBe(429);
    expect(run(new ThrottlerException()).body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(run(new HttpException('x', 418)).body.error.code).toBe('HTTP_418');
  });

  it('hides unknown errors behind INTERNAL', () => {
    const out = run(new Error('db password is hunter2'));
    expect(out.status).toBe(500);
    expect(out.body).toEqual({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  });
});
