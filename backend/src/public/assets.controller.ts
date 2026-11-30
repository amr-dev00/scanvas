import { Controller, Get, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { PAGE_JS } from './assets/page-js';

@Public()
@SkipThrottle({ default: true, ip: true })
@Controller('s-assets')
export class AssetsController {
  @Get('page.js')
  pageJs(@Res() res: Response): void {
    res
      .status(200)
      .set({ 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' })
      .send(PAGE_JS);
  }
}
