import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { StylesController } from './styles.controller';
import { StylesService } from './styles.service';

@Module({ imports: [ActivityModule], controllers: [StylesController], providers: [StylesService] })
export class StylesModule {}
