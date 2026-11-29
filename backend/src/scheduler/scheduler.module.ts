import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { TrialExpiryService } from './trial-expiry.service';

@Module({ imports: [ActivityModule], providers: [TrialExpiryService] })
export class SchedulerModule {}
