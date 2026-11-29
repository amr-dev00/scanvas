import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { CreateCodeDto, DownloadedDto, ListCodesDto, ToggleCodeDto, UpdateCodeDto } from './dto/code.dto';
import { QrCodesService } from './qr-codes.service';

@Controller('codes')
export class QrCodesController {
  constructor(private readonly codes: QrCodesService) {}

  @Get()
  async list(@CurrentUser() user: User, @Query() query: ListCodesDto) {
    return { codes: await this.codes.list(user, query.type) };
  }

  @Post()
  async create(@CurrentUser() user: User, @Body() dto: CreateCodeDto) {
    return { code: await this.codes.create(user, dto) };
  }

  @Get(':id')
  async get(@CurrentUser() user: User, @Param('id') id: string) {
    return { code: await this.codes.get(user, id) };
  }

  @Patch(':id')
  async update(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: UpdateCodeDto) {
    return { code: await this.codes.update(user, id, dto) };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('id') id: string) {
    await this.codes.remove(user, id);
  }

  @Post(':id/toggle')
  @HttpCode(200)
  async toggle(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: ToggleCodeDto) {
    return { code: await this.codes.toggle(user, id, dto.active) };
  }

  @Post(':id/downloaded')
  @HttpCode(204)
  async downloaded(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: DownloadedDto) {
    await this.codes.recordDownload(user, id, dto.format);
  }

  @Get(':id/stats')
  async stats(@CurrentUser() user: User, @Param('id') id: string) {
    return { stats: await this.codes.stats(user, id) };
  }
}
