import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../auth/decorators/public.decorator';
import { PlansService } from './plans.service';

/** Settings the web app needs before or without a session. Never add secrets here. */
@Public()
@Controller('config')
export class ConfigController {
  constructor(private readonly config: ConfigService, private readonly plans: PlansService) {}

  @Get()
  read() {
    return { upgradeContact: this.config.get<string>('UPGRADE_CONTACT') || null, trialHostedQuota: this.plans.trialHostedQuota };
  }
}
