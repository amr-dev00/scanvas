import { Module } from '@nestjs/common';
import { PlansModule } from '../plans/plans.module';
import { ScansModule } from '../scans/scans.module';
import { AssetsController } from './assets.controller';
import { PreviewController } from './preview.controller';
import { PublicPagesController } from './public-pages.controller';
import { PublicPagesService } from './public-pages.service';

@Module({
  imports: [PlansModule, ScansModule],
  controllers: [PublicPagesController, AssetsController, PreviewController],
  providers: [PublicPagesService],
})
export class PublicModule {}
