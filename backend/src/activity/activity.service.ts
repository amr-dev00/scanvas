import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ActivityAction, ActivityEvent } from './activity-event.entity';

export interface RecordActivityInput {
  userId?: string | null;
  actorId?: string | null;
  action: ActivityAction;
  targetType?: string;
  targetId?: string;
  meta?: Record<string, unknown>;
}

@Injectable()
export class ActivityService {
  private readonly logger = new Logger(ActivityService.name);

  constructor(@InjectModel(ActivityEvent) private readonly events: typeof ActivityEvent) {}

  async record(input: RecordActivityInput): Promise<void> {
    try {
      await this.events.create({
        userId: input.userId ?? null,
        actorId: input.actorId ?? null,
        action: input.action,
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        meta: input.meta ?? {},
      } as any);
    } catch (err) {
      this.logger.error(`Failed to record activity ${input.action}`, (err as Error).stack);
    }
  }
}
