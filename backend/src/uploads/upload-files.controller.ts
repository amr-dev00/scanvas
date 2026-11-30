import { Controller, Get, Param, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { pipeline } from 'stream';
import { Public } from '../auth/decorators/public.decorator';
import { UploadsService } from './uploads.service';

/** Uploaded files are public by id (they appear on hosted pages). Served outside /api. */
@Public()
@SkipThrottle({ default: true, ip: true })
@Controller('s-assets/u')
export class UploadFilesController {
  constructor(private readonly uploads: UploadsService) {}

  @Get(':id')
  async serve(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const upload = await this.uploads.findById(id);
    if (!upload) return this.notFound(res);
    const stream = createReadStream(this.uploads.absolutePath(upload));
    stream.on('error', () => (res.headersSent ? res.destroy() : this.notFound(res)));
    stream.on('open', () => {
      res.status(200).set({
        'Content-Type': upload.mime,
        'Content-Length': String(upload.sizeBytes),
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      // pipeline, not pipe: it also closes the file when the visitor drops the download.
      pipeline(stream, res, () => undefined);
    });
  }

  private notFound(res: Response): void {
    res.status(404).set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }).type('text/plain').send('Not found');
  }
}
