import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ScanDeduper } from './scan-deduper';
import { Device, Scan } from './scan.entity';

export const SCAN_DEDUPE_MS = 30_000;

export interface ScanInput {
  qrCodeId: string;
  slug: string;
  /** Used only as an in-memory de-duplication key; never stored. */
  ip: string | undefined;
  device: Device;
  country: string | null;
  referrer: string | null;
}

@Injectable()
export class ScanRecorder {
  private readonly logger = new Logger(ScanRecorder.name);
  private readonly deduper = new ScanDeduper(SCAN_DEDUPE_MS);

  constructor(@InjectModel(Scan) private readonly scans: typeof Scan) {}

  /** Records the scan in the background: the caller never waits for it and a failure is only logged. */
  record(input: ScanInput, now = Date.now()): void {
    if (!this.deduper.shouldRecord(`${input.slug}|${input.ip ?? ''}`, now)) return;
    Promise.resolve()
      .then(() =>
        this.scans.create({
          qrCodeId: input.qrCodeId,
          scannedAt: new Date(now),
          device: input.device,
          country: input.country,
          referrer: input.referrer,
        } as any),
      )
      .catch((err: Error) => this.logger.error(`Failed to record a scan for ${input.qrCodeId}`, err?.stack));
  }
}
