import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { PlansModule } from '../plans/plans.module';
import { ScansModule } from '../scans/scans.module';
import { UploadsModule } from '../uploads/uploads.module';
import { QrCodesController } from './qr-codes.controller';
import { QrCodesService } from './qr-codes.service';

@Module({
  imports: [PlansModule, ActivityModule, UploadsModule, ScansModule],
  controllers: [QrCodesController],
  providers: [QrCodesService],
  exports: [QrCodesService],
})
export class QrCodesModule {}
