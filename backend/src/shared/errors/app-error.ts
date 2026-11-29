import { HttpException } from '@nestjs/common';

export class AppError extends HttpException {
  constructor(
    public readonly code: string,
    status: number,
    message?: string,
    public readonly fields?: Record<string, string>,
  ) {
    super({ code, message: message ?? code, fields }, status);
  }
}
