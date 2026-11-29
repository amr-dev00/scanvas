import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ActivityModule } from '../activity/activity.module';
import { PlansModule } from '../plans/plans.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailTokensService } from './email-tokens.service';
import { AuthGuard } from './guards/auth.guard';
import { TokensService } from './tokens.service';

@Module({
  imports: [JwtModule.register({}), UsersModule, ActivityModule, PlansModule],
  controllers: [AuthController],
  providers: [TokensService, EmailTokensService, AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
  exports: [TokensService, EmailTokensService, AuthService],
})
export class AuthModule {}
