import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { hashPassword } from '../auth/password';
import { UsersService } from '../users/users.service';

@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(private readonly users: UsersService) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.ensureAdmin();
  }

  async ensureAdmin(): Promise<void> {
    const email = process.env.ADMIN_EMAIL?.trim();
    if (!email) return;

    const existing = await this.users.findByEmail(email);
    if (existing) {
      if (existing.role !== 'admin' && !existing.emailVerifiedAt) {
        this.logger.warn(`ADMIN_EMAIL ${existing.email} belongs to an unverified account; not promoting it`);
        return;
      }
      if (existing.role !== 'admin') {
        await existing.update({ role: 'admin' });
        this.logger.log(`Promoted ${existing.email} to admin`);
      }
      return;
    }

    const password = process.env.ADMIN_INITIAL_PASSWORD;
    if (!password || password.length < 8) {
      this.logger.warn('ADMIN_EMAIL is set but ADMIN_INITIAL_PASSWORD is missing or shorter than 8 characters; admin not created');
      return;
    }
    await this.users.create({
      email,
      name: 'Admin',
      role: 'admin',
      plan: 'paid',
      emailVerifiedAt: new Date(),
      passwordHash: await hashPassword(password),
    });
    this.logger.log(`Created admin ${email.toLowerCase()}`);
  }
}
