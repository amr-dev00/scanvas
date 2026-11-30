import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ActivityService } from '../activity/activity.service';
import { isUuid } from '../shared/content/checker';
import { validateStyle } from '../shared/content/style';
import { withUserLock } from '../shared/database/user-lock';
import { AppError } from '../shared/errors/app-error';
import { User } from '../users/user.entity';
import { SavedStyle } from './saved-style.entity';

export const MAX_SAVED_STYLES = 50;

export interface StyleView {
  id: string;
  name: string;
  style: Record<string, unknown>;
  createdAt: string;
}

const toStyleView = (s: SavedStyle): StyleView => ({ id: s.id, name: s.name, style: s.style, createdAt: s.createdAt.toISOString() });

@Injectable()
export class StylesService {
  constructor(
    @InjectModel(SavedStyle) private readonly styles: typeof SavedStyle,
    private readonly activity: ActivityService,
    private readonly sequelize: Sequelize,
  ) {}

  async list(user: User): Promise<StyleView[]> {
    const rows = await this.styles.findAll({ where: { userId: user.id }, order: [['createdAt', 'DESC']] });
    return rows.map(toStyleView);
  }

  async create(user: User, name: string, style: unknown): Promise<StyleView> {
    const checked = validateStyle(style);
    if (Object.keys(checked.errors).length) throw new AppError('VALIDATION_FAILED', 400, 'Invalid input', checked.errors);
    const row = await withUserLock(this.sequelize, user.id, async (transaction) => {
      if ((await this.styles.count({ where: { userId: user.id }, transaction })) >= MAX_SAVED_STYLES) {
        throw new AppError('LIMIT_REACHED', 409, `You can save up to ${MAX_SAVED_STYLES} styles`);
      }
      return this.styles.create({ userId: user.id, name, style: checked.value } as any, { transaction });
    });
    await this.activity.record({ userId: user.id, action: 'style.save', targetType: 'saved_style', targetId: row.id, meta: { name } });
    return toStyleView(row);
  }

  async remove(user: User, id: string): Promise<void> {
    const row = isUuid(id) ? await this.styles.findOne({ where: { id: id.toLowerCase(), userId: user.id } }) : null;
    if (!row) throw new AppError('NOT_FOUND', 404, 'Style not found');
    await row.destroy();
  }
}
