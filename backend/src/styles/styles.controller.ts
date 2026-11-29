import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { CreateStyleDto } from './dto/style.dto';
import { StylesService } from './styles.service';

@Controller('styles')
export class StylesController {
  constructor(private readonly styles: StylesService) {}

  @Get()
  async list(@CurrentUser() user: User) {
    return { styles: await this.styles.list(user) };
  }

  @Post()
  async create(@CurrentUser() user: User, @Body() dto: CreateStyleDto) {
    return { style: await this.styles.create(user, dto.name, dto.style) };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('id') id: string) {
    await this.styles.remove(user, id);
  }
}
