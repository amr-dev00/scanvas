import { Module } from '@nestjs/common';
import { ConfigController } from './config.controller';
import { PlansService } from './plans.service';

@Module({ controllers: [ConfigController], providers: [PlansService], exports: [PlansService] })
export class PlansModule {}
