import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { HttpExceptionFilter } from './shared/errors/http-exception.filter';
import { validationPipe } from './shared/errors/validation';

export function configureApp(app: NestExpressApplication): void {
  // Number of reverse proxies in front of the app (nginx = 1, Cloudflare + nginx = 2). 0 = trust none.
  const hops = parseInt(process.env.TRUST_PROXY ?? '1', 10);
  app.set('trust proxy', hops > 0 ? hops : false);
  app.use(cookieParser());
  // Hosted pages (/s/<slug>) and their assets live outside the API prefix.
  app.setGlobalPrefix('api', { exclude: ['s/{*path}', 's-assets/{*path}'] });
  app.useGlobalPipes(validationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());

  const corsOrigin = process.env.CORS_ORIGIN;
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return callback(null, true);
      callback(null, Boolean(corsOrigin) && origin === corsOrigin);
    },
    credentials: true,
  });
}
