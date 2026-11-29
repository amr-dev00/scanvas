import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../../shared/errors/app-error';
import { User } from '../../users/user.entity';
import type { Role } from '../../users/user.types';
import { UsersService } from '../../users/users.service';
import { ACCESS_COOKIE } from '../cookies';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { TokensService } from '../tokens.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokensService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets) ?? false;
    const req = context.switchToHttp().getRequest();

    const user = await this.userFromCookie(req.cookies?.[ACCESS_COOKIE]);
    if (user && !user.disabledAt) req.user = user;

    if (isPublic) return true;
    if (user?.disabledAt) throw new AppError('ACCOUNT_DISABLED', 403, 'This account is disabled');
    if (!req.user) throw new AppError('UNAUTHENTICATED', 401, 'Please sign in');

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, targets);
    if (roles?.length && !roles.includes(req.user.role)) throw new AppError('FORBIDDEN', 403, 'Not allowed');
    return true;
  }

  private async userFromCookie(token: string | undefined): Promise<User | null> {
    if (!token) return null;
    try {
      const { sub } = await this.tokens.verifyAccess(token);
      return await this.users.findById(sub);
    } catch {
      return null;
    }
  }
}
