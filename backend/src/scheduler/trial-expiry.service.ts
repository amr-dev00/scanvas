import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Op } from 'sequelize';
import { ActivityService } from '../activity/activity.service';
import { User } from '../users/user.entity';

@Injectable()
export class TrialExpiryService {
  private readonly logger = new Logger(TrialExpiryService.name);

  constructor(
    @InjectModel(User) private readonly users: typeof User,
    private readonly activity: ActivityService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async run(): Promise<void> {
    const count = await this.expireTrials(new Date());
    if (count) this.logger.log(`Expired ${count} trial(s)`);
  }

  async expireTrials(now: Date): Promise<number> {
    const due = await this.users.findAll({ where: { plan: 'trial', trialEndsAt: { [Op.lt]: now } } });
    for (const user of due) {
      await user.update({ plan: 'expired' });
      await this.activity.record({ userId: user.id, action: 'plan.trial_expired' });
    }
    return due.length;
  }
}
