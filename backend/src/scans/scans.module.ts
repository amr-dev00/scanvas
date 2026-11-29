import { Module } from '@nestjs/common';
import { ScanRecorder } from './scan-recorder.service';
import { ScansService } from './scans.service';

@Module({ providers: [ScansService, ScanRecorder], exports: [ScansService, ScanRecorder] })
export class ScansModule {}
