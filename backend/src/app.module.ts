import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { DatabaseModule } from './shared/database/database.module';
import { validateEnv } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { ActivityModule } from './activity/activity.module';
import { UsersModule } from './users/users.module';
import { PlansModule } from './plans/plans.module';
import { MailModule } from './mail/mail.module';
import { AuthModule } from './auth/auth.module';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlerGuard } from './auth/guards/app-throttler.guard';
import { ScheduleModule } from '@nestjs/schedule';
import { AdminModule } from './admin/admin.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { UploadsModule } from './uploads/uploads.module';
import { ScansModule } from './scans/scans.module';
import { QrCodesModule } from './qr-codes/qr-codes.module';
import { StylesModule } from './styles/styles.module';
import { PublicModule } from './public/public.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
      exclude: ['/api/{*path}', '/s/{*path}', '/s-assets/{*path}'],
      serveStaticOptions: { fallthrough: true },
    }),
    DatabaseModule,
    HealthModule,
    UsersModule,
    ActivityModule,
    PlansModule,
    MailModule,
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ttl: 60_000, limit: 120 },
        // Always keyed by IP, even on routes whose default bucket is keyed by email.
        { name: 'ip', ttl: 3_600_000, limit: 2_000, getTracker: (req: Record<string, any>) => req.ip },
      ],
      skipIf: () => process.env.THROTTLE_DISABLED === 'true',
    }),
    AuthModule,
    ScheduleModule.forRoot(),
    SchedulerModule,
    AdminModule,
    UploadsModule,
    ScansModule,
    QrCodesModule,
    StylesModule,
    PublicModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
})
export class AppModule {}
