import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import { AppError } from '../shared/errors/app-error';
import { randomToken, sha256 } from './crypto';
import { RefreshToken } from './entities/refresh-token.entity';

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectModel(RefreshToken) private readonly refreshTokens: typeof RefreshToken,
  ) {}

  private get secret(): string {
    const secret = this.config.get<string>('JWT_ACCESS_SECRET');
    if (!secret) throw new Error('JWT_ACCESS_SECRET is not set');
    return secret;
  }

  signAccess(user: { id: string }): string {
    return this.jwt.sign({ sub: user.id }, { secret: this.secret, expiresIn: '15m' });
  }

  verifyAccess(token: string): Promise<{ sub: string }> {
    return this.jwt.verifyAsync<{ sub: string }>(token, { secret: this.secret });
  }

  async createRefresh(userId: string): Promise<string> {
    const raw = randomToken();
    await this.refreshTokens.create({
      userId,
      tokenHash: sha256(raw),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    } as any);
    return raw;
  }

  async rotate(raw: string): Promise<{ userId: string; refresh: string }> {
    const row = await this.refreshTokens.findOne({ where: { tokenHash: sha256(raw) } });
    if (!row) throw new AppError('UNAUTHENTICATED', 401, 'Please sign in again');
    if (row.revokedAt) return this.reused(row.userId);
    if (row.expiresAt.getTime() <= Date.now()) throw new AppError('UNAUTHENTICATED', 401, 'Please sign in again');

    const [count] = await this.refreshTokens.update(
      { revokedAt: new Date() },
      { where: { id: row.id, revokedAt: null } },
    );
    if (count === 0) return this.reused(row.userId);

    return { userId: row.userId, refresh: await this.createRefresh(row.userId) };
  }

  async revoke(raw: string): Promise<string | null> {
    const row = await this.refreshTokens.findOne({ where: { tokenHash: sha256(raw) } });
    if (!row) return null;
    if (!row.revokedAt) await row.update({ revokedAt: new Date() });
    return row.userId;
  }

  async revokeAll(userId: string): Promise<void> {
    await this.refreshTokens.update({ revokedAt: new Date() }, { where: { userId, revokedAt: null } });
  }

  private async reused(userId: string): Promise<never> {
    await this.revokeAll(userId);
    throw new AppError('REFRESH_REUSED', 401, 'Your session ended for security. Please sign in again');
  }
}
