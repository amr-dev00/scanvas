import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { User } from './user.entity';
import type { Locale, Plan, Role } from './user.types';

export interface CreateUserAttrs {
  email: string;
  name: string;
  passwordHash?: string | null;
  googleId?: string | null;
  locale?: Locale;
  role?: Role;
  plan?: Plan;
  emailVerifiedAt?: Date | null;
  trialEndsAt?: Date | null;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class UsersService {
  constructor(@InjectModel(User) private readonly users: typeof User) {}

  findById(id: string): Promise<User | null> {
    return this.users.findByPk(id);
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findOne({ where: { email: normalizeEmail(email) } });
  }

  create(attrs: CreateUserAttrs): Promise<User> {
    return this.users.create({ ...attrs, email: normalizeEmail(attrs.email), name: attrs.name.trim() } as any);
  }

  async updateProfile(user: User, changes: { name?: string; locale?: Locale }): Promise<User> {
    if (changes.name !== undefined) user.name = changes.name.trim();
    if (changes.locale !== undefined) user.locale = changes.locale;
    return user.save();
  }

  async touchActive(user: User): Promise<void> {
    user.lastActiveAt = new Date();
    await user.save();
  }
}
