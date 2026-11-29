import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UniqueConstraintError } from 'sequelize';
import { ActivityService } from '../activity/activity.service';
import { MailService } from '../mail/mail.service';
import { resetPasswordMessage, verifyEmailMessage } from '../mail/templates';
import { PlansService } from '../plans/plans.service';
import { AppError } from '../shared/errors/app-error';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { SignupDto } from './dto/signup.dto';
import { EmailTokensService } from './email-tokens.service';
import { hashPassword, verifyPassword } from './password';
import { TokensService } from './tokens.service';

const invalidCredentials = () => new AppError('INVALID_CREDENTIALS', 401, 'Email or password is incorrect');

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UsersService,
    private readonly tokens: TokensService,
    private readonly emailTokens: EmailTokensService,
    private readonly mail: MailService,
    private readonly activity: ActivityService,
    private readonly plans: PlansService,
    private readonly config: ConfigService,
  ) {}

  private inBackground(work: Promise<unknown>, what: string): void {
    work.catch((err) => this.logger.error(`Failed to send ${what}`, (err as Error)?.stack));
  }

  private link(path: string, token: string): string {
    const base = this.config.get<string>('PUBLIC_BASE_URL', 'http://localhost:3000').replace(/\/$/, '');
    return `${base}${path}?token=${token}`;
  }

  async signup(dto: SignupDto): Promise<User> {
    if (await this.users.findByEmail(dto.email)) throw new AppError('EMAIL_TAKEN', 409, 'This email is already registered');
    let user: User;
    try {
      user = await this.users.create({
        email: dto.email,
        name: dto.name,
        locale: dto.locale ?? 'en',
        passwordHash: await hashPassword(dto.password),
      });
    } catch (err) {
      if (err instanceof UniqueConstraintError) throw new AppError('EMAIL_TAKEN', 409, 'This email is already registered');
      throw err;
    }
    await this.activity.record({ userId: user.id, action: 'signup', meta: { via: 'email' } });
    this.inBackground(this.sendVerification(user), 'verification mail');
    return user;
  }

  async sendVerification(user: User): Promise<void> {
    const raw = await this.emailTokens.create(user.id, 'verify');
    const content = verifyEmailMessage(user.locale, user.name, this.link('/verify', raw));
    await this.mail.send({ to: user.email, ...content });
  }

  async login(email: string, password: string): Promise<User> {
    const user = await this.users.findByEmail(email);
    const ok = user?.passwordHash ? await verifyPassword(user.passwordHash, password) : false;
    if (!user || !ok) throw invalidCredentials();
    if (user.disabledAt) throw new AppError('ACCOUNT_DISABLED', 403, 'This account is disabled');
    await this.users.touchActive(user);
    await this.activity.record({ userId: user.id, action: 'login' });
    return user;
  }

  async startSession(user: User): Promise<{ access: string; refresh: string }> {
    return { access: this.tokens.signAccess(user), refresh: await this.tokens.createRefresh(user.id) };
  }

  async refresh(raw: string): Promise<{ user: User; access: string; refresh: string }> {
    const { userId, refresh } = await this.tokens.rotate(raw);
    const user = await this.users.findById(userId);
    if (!user || user.disabledAt) {
      await this.tokens.revokeAll(userId);
      throw new AppError('UNAUTHENTICATED', 401, 'Please sign in again');
    }
    await this.users.touchActive(user);
    return { user, access: this.tokens.signAccess(user), refresh };
  }

  async logout(raw?: string): Promise<void> {
    if (!raw) return;
    const userId = await this.tokens.revoke(raw);
    if (userId) await this.activity.record({ userId, action: 'logout' });
  }

  async verifyEmail(raw: string): Promise<User> {
    const userId = await this.emailTokens.consume(raw, 'verify');
    const user = await this.users.findById(userId);
    if (!user) throw new AppError('INVALID_TOKEN', 400, 'This link is invalid or has expired');
    if (!user.emailVerifiedAt) {
      const now = new Date();
      user.emailVerifiedAt = now;
      if (user.plan === 'trial' && !user.trialEndsAt) user.trialEndsAt = this.plans.trialEndFrom(now);
      await user.save();
      await this.activity.record({ userId: user.id, action: 'email.verify' });
    }
    return user;
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user || user.disabledAt) return;
    // Token creation and mail run after the response so known and unknown emails take the same time.
    this.inBackground(
      (async () => {
        const raw = await this.emailTokens.create(user.id, 'reset');
        const content = resetPasswordMessage(user.locale, user.name, this.link('/reset', raw));
        await this.mail.send({ to: user.email, ...content });
      })(),
      'password reset mail',
    );
  }

  async resetPassword(raw: string, password: string): Promise<void> {
    const userId = await this.emailTokens.consume(raw, 'reset');
    const user = await this.users.findById(userId);
    if (!user) throw new AppError('INVALID_TOKEN', 400, 'This link is invalid or has expired');
    user.passwordHash = await hashPassword(password);
    await user.save();
    await this.tokens.revokeAll(user.id);
    await this.activity.record({ userId: user.id, action: 'password.reset' });
  }
}
