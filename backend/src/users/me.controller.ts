import { Body, Controller, Get, Patch } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UpdateMeDto } from './dto/update-me.dto';
import { toPublicUser } from './public-user';
import { User } from './user.entity';
import { UsersService } from './users.service';

@Controller('me')
export class MeController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: User) {
    return { user: toPublicUser(user) };
  }

  @Patch()
  async update(@CurrentUser() user: User, @Body() dto: UpdateMeDto) {
    return { user: toPublicUser(await this.users.updateProfile(user, dto)) };
  }
}
