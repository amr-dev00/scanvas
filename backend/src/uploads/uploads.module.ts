import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { PlansModule } from '../plans/plans.module';
import { UploadFilesController } from './upload-files.controller';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';

@Module({
  imports: [ActivityModule, PlansModule],
  controllers: [UploadsController, UploadFilesController],
  providers: [UploadsService],
  exports: [UploadsService],
})
export class UploadsModule {}
