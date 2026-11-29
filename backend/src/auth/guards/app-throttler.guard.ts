import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const email = req.body?.email;
    if (typeof req.path === 'string' && req.path.endsWith('/auth/forgot-password') && typeof email === 'string') {
      return `email:${email.trim().toLowerCase()}`;
    }
    return req.ip;
  }
}
