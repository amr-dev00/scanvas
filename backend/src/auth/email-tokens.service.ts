import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { AppError } from '../shared/errors/app-error';
import { randomToken, sha256 } from './crypto';
import { EmailToken, EmailTokenPurpose } from './entities/email-token.entity';

const TTL_MS: Record<EmailTokenPurpose, number> = {
  verify: 24 * 60 * 60 * 1000,
  reset: 60 * 60 * 1000,
};

@Injectable()
export class EmailTokensService {
  constructor(@InjectModel(EmailToken) private readonly emailTokens: typeof EmailToken) {}

  async create(userId: string, purpose: EmailTokenPurpose): Promise<string> {
    await this.emailTokens.update({ usedAt: new Date() }, { where: { userId, purpose, usedAt: null } });
    const raw = randomToken();
    await this.emailTokens.create({
      userId,
      purpose,
      tokenHash: sha256(raw),
      expiresAt: new Date(Date.now() + TTL_MS[purpose]),
    } as any);
    return raw;
  }

  async consume(raw: string, purpose: EmailTokenPurpose): Promise<string> {
    const [count, rows] = await this.emailTokens.update(
      { usedAt: new Date() },
      {
        where: { tokenHash: sha256(raw), purpose, usedAt: null, expiresAt: { [Op.gt]: new Date() } },
        returning: true,
      },
    );
    if (count === 0) throw new AppError('INVALID_TOKEN', 400, 'This link is invalid or has expired');
    return rows[0].userId;
  }
}
