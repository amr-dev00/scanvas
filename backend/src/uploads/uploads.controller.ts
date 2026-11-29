import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { CreateUploadDto, ListUploadsDto } from './dto/upload.dto';
import { MULTER_FILE_LIMIT } from './file-type';
import { toUploadView } from './upload-view';
import { IncomingFile, UploadsService } from './uploads.service';

@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  // Spec §9 asks for 30 an hour per user; the throttler runs before sign-in is resolved, so it counts per IP.
  @Throttle({ default: { limit: 30, ttl: 3_600_000 } })
  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MULTER_FILE_LIMIT, files: 1, fields: 5 } }))
  async create(@CurrentUser() user: User, @Body() dto: CreateUploadDto, @UploadedFile() file?: IncomingFile) {
    return { upload: toUploadView(await this.uploads.store(user, dto.kind, file)) };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('id') id: string) {
    await this.uploads.remove(user, id);
  }

  @Get()
  async list(@CurrentUser() user: User, @Query() query: ListUploadsDto) {
    return { uploads: (await this.uploads.list(user.id, query.kind)).map(toUploadView) };
  }
}
