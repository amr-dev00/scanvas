import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Public } from '../auth/decorators/public.decorator';

@Controller('health')
export class HealthController {
  constructor(private readonly sequelize: Sequelize) {}

  @Public()
  @Get()
  async check() {
    try {
      await this.sequelize.authenticate();
    } catch {
      throw new ServiceUnavailableException('Database unavailable');
    }
    return { status: 'ok' };
  }
}
