import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { Page } from '../pages/page.entity';
import { PlansService } from '../plans/plans.service';
import { QrCode } from '../qr-codes/qr-code.entity';
import { SLUG_RE } from '../qr-codes/slug';
import { AbuseReport } from '../reports/abuse-report.entity';
import { User } from '../users/user.entity';
import type { ReportInput } from './report-input';

@Injectable()
export class PublicPagesService {
  readonly baseUrl: string;

  constructor(
    @InjectModel(QrCode) private readonly codes: typeof QrCode,
    @InjectModel(AbuseReport) private readonly reports: typeof AbuseReport,
    private readonly plans: PlansService,
    config: ConfigService,
  ) {
    this.baseUrl = (config.get<string>('PUBLIC_BASE_URL') ?? '').replace(/\/+$/, '');
  }

  /** Slugs are lower case; a slug typed in capitals still finds its code. Anything else is "not found". */
  async findBySlug(slug: string): Promise<QrCode | null> {
    const normal = slug.toLowerCase();
    if (!SLUG_RE.test(normal)) return null;
    return this.codes.findOne({ where: { slug: normal, kind: 'hosted' }, include: [Page, { model: User, as: 'owner' }] });
  }

  /** Expired plans stay live; switched-off codes and disabled accounts do not. */
  isLive(code: QrCode): boolean {
    return code.isActive && !code.owner?.disabledAt;
  }

  showBrand(code: QrCode): boolean {
    return !(code.hideFooter && code.owner && this.plans.canHideFooter(code.owner));
  }

  async createReport(code: QrCode, input: ReportInput): Promise<void> {
    await this.reports.create({ qrCodeId: code.id, reason: input.reason, details: input.details } as any);
  }
}
