import { ValidationError, ValidationPipe } from '@nestjs/common';
import { AppError } from './app-error';

export function validationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
    exceptionFactory: (errors: ValidationError[]) => {
      const fields: Record<string, string> = {};
      for (const e of errors) {
        fields[e.property] = Object.values(e.constraints ?? {})[0] ?? 'invalid';
      }
      return new AppError('VALIDATION_FAILED', 400, 'Invalid input', fields);
    },
  });
}
