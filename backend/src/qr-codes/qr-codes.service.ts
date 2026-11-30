import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import type { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ActivityService } from '../activity/activity.service';
import { Page } from '../pages/page.entity';
import { validatePageData } from '../pages/page-data';
import { validateTheme } from '../pages/theme';
import { PlansService } from '../plans/plans.service';
import { ScanStats, ScansService } from '../scans/scans.service';
import { FieldErrors, isPlainObject, isUuid, Validated } from '../shared/content/checker';
import { validateStyle } from '../shared/content/style';
import { withUserLock } from '../shared/database/user-lock';
import { AppError } from '../shared/errors/app-error';
import { UploadsService } from '../uploads/uploads.service';
import { User } from '../users/user.entity';
import { CodeView, toCodeView } from './code-view';
import { validateStaticContent } from './content/static-content';
import { QrCode } from './qr-code.entity';
import { HostedType, kindOf, QrType, StaticType } from './qr-types';
import { withUniqueSlug } from './slug';

export interface CodeInput {
  type: QrType;
  name: string;
  content?: unknown;
  style?: unknown;
  page?: unknown;
  hideFooter?: boolean;
}

export type CodeChanges = Partial<Omit<CodeInput, 'type'>>;

interface PageParts {
  data?: unknown;
  theme?: unknown;
  errors: FieldErrors;
}

function splitPage(raw: unknown): PageParts {
  if (raw === undefined || raw === null) return { errors: {} };
  if (!isPlainObject(raw)) return { errors: { page: 'invalid' } };
  return { data: raw.data, theme: raw.theme, errors: {} };
}

@Injectable()
export class QrCodesService {
  private readonly baseUrl: string;

  constructor(
    @InjectModel(QrCode) private readonly codes: typeof QrCode,
    @InjectModel(Page) private readonly pages: typeof Page,
    private readonly sequelize: Sequelize,
    private readonly plans: PlansService,
    private readonly activity: ActivityService,
    private readonly uploads: UploadsService,
    private readonly scans: ScansService,
    config: ConfigService,
  ) {
    this.baseUrl = (config.get<string>('PUBLIC_BASE_URL') ?? '').replace(/\/+$/, '');
  }

  async list(user: User, type?: QrType): Promise<CodeView[]> {
    const rows = await this.codes.findAll({
      where: type ? { userId: user.id, type } : { userId: user.id },
      include: [Page],
      order: [['createdAt', 'DESC']],
    });
    const counts = await this.scans.countsFor(rows.map((r) => r.id));
    return rows.map((r) => toCodeView(r, this.baseUrl, counts.get(r.id) ?? 0));
  }

  async get(user: User, id: string): Promise<CodeView> {
    return this.view(await this.findOwned(user, id));
  }

  async create(user: User, input: CodeInput): Promise<CodeView> {
    const kind = kindOf(input.type);
    if (kind === 'hosted') this.plans.assertCanCreateHosted(user, await this.hostedCount(user.id));

    const page = splitPage(input.page);
    const style = validateStyle(input.style ?? {});
    const content = kind === 'static' ? validateStaticContent(input.type as StaticType, input.content) : null;
    const data = kind === 'hosted' ? validatePageData(input.type as HostedType, page.data) : null;
    const theme = kind === 'hosted' ? validateTheme(page.theme) : null;
    await this.assertValid(user.id, [style, content, data, theme], page.errors);

    // Each attempt is its own transaction: a slug collision aborts it, and the retry starts clean.
    const insert = (slug: string | null) =>
      withUserLock(this.sequelize, user.id, async (transaction) => {
        // The check above fails fast; this one holds the limit when creates arrive together.
        if (kind === 'hosted') this.plans.assertCanCreateHosted(user, await this.hostedCount(user.id, transaction));
        const code = await this.codes.create(
          {
            userId: user.id, kind, type: input.type, name: input.name, slug,
            content: content?.value ?? {}, style: style.value, hideFooter: input.hideFooter ?? false,
          } as any,
          { transaction },
        );
        if (data && theme) {
          await this.pages.create({ qrCodeId: code.id, type: input.type, data: data.value, theme: theme.value } as any, { transaction });
        }
        return code;
      });
    const code = kind === 'hosted' ? await withUniqueSlug(insert) : await insert(null);

    await this.activity.record({ userId: user.id, action: 'qr.create', targetType: 'qr_code', targetId: code.id, meta: { type: input.type, kind } });
    return this.get(user, code.id);
  }

  async update(user: User, id: string, changes: CodeChanges): Promise<CodeView> {
    const code = await this.findOwned(user, id);
    const hosted = code.kind === 'hosted';
    if (hosted) this.plans.assertCanEdit(user);

    const page = splitPage(changes.page);
    const style = changes.style !== undefined ? validateStyle(changes.style) : null;
    const content = !hosted && changes.content !== undefined ? validateStaticContent(code.type as StaticType, changes.content) : null;
    const data = hosted && page.data !== undefined ? validatePageData(code.type as HostedType, page.data) : null;
    const theme = hosted && page.theme !== undefined ? validateTheme(page.theme) : null;
    await this.assertValid(user.id, [style, content, data, theme], page.errors);

    const fields: string[] = [];
    if (changes.name !== undefined) { code.name = changes.name; fields.push('name'); }
    if (content) { code.content = content.value; fields.push('content'); }
    if (style) { code.style = style.value; fields.push('style'); }
    if (changes.hideFooter !== undefined) { code.hideFooter = changes.hideFooter; fields.push('hideFooter'); }
    const pageRow = code.page && (data || theme) ? code.page : null;

    await this.sequelize.transaction(async (transaction) => {
      await code.save({ transaction });
      if (pageRow) {
        if (data) pageRow.data = data.value;
        if (theme) pageRow.theme = theme.value;
        await pageRow.save({ transaction });
      }
    });

    if (fields.length) {
      await this.activity.record({ userId: user.id, action: 'qr.update', targetType: 'qr_code', targetId: code.id, meta: { fields } });
    }
    if (pageRow) {
      await this.activity.record({ userId: user.id, action: 'page.update', targetType: 'qr_code', targetId: code.id, meta: { type: code.type } });
    }
    return this.get(user, code.id);
  }

  /** Allowed on every plan: an expired trial can still clean up. */
  async remove(user: User, id: string): Promise<void> {
    const code = await this.findOwned(user, id);
    await code.destroy();
    await this.activity.record({ userId: user.id, action: 'qr.delete', targetType: 'qr_code', targetId: code.id, meta: { type: code.type } });
  }

  /** Allowed on every plan: only the owner (or an admin, Plan 5) switches a code off. */
  async toggle(user: User, id: string, active: boolean): Promise<CodeView> {
    const code = await this.findOwned(user, id);
    if (code.isActive !== active) {
      code.isActive = active;
      await code.save();
    }
    await this.activity.record({ userId: user.id, action: 'qr.toggle', targetType: 'qr_code', targetId: code.id, meta: { active } });
    return this.view(code);
  }

  async recordDownload(user: User, id: string, format?: string): Promise<void> {
    const code = await this.findOwned(user, id);
    await this.activity.record({ userId: user.id, action: 'qr.download', targetType: 'qr_code', targetId: code.id, meta: { format: format ?? null } });
  }

  async stats(user: User, id: string): Promise<ScanStats> {
    const code = await this.findOwned(user, id);
    return this.scans.stats(code.id);
  }

  /** Another user's code and a malformed id are both "not found". */
  async findOwned(user: User, id: string): Promise<QrCode> {
    const code = isUuid(id) ? await this.codes.findOne({ where: { id: id.toLowerCase(), userId: user.id }, include: [Page] }) : null;
    if (!code) throw new AppError('NOT_FOUND', 404, 'Code not found');
    return code;
  }

  private hostedCount(userId: string, transaction?: Transaction): Promise<number> {
    return this.codes.count({ where: { userId, kind: 'hosted' }, transaction });
  }

  private async view(code: QrCode): Promise<CodeView> {
    const counts = await this.scans.countsFor([code.id]);
    return toCodeView(code, this.baseUrl, counts.get(code.id) ?? 0);
  }

  private async assertValid(userId: string, parts: Array<Validated<unknown> | null>, extra: FieldErrors): Promise<void> {
    const present = parts.filter((p): p is Validated<unknown> => p !== null);
    const errors: FieldErrors = { ...extra };
    for (const part of present) Object.assign(errors, part.errors);
    if (!Object.keys(errors).length) {
      Object.assign(errors, await this.uploads.checkRefs(userId, present.flatMap((p) => p.uploads)));
    }
    if (Object.keys(errors).length) throw new AppError('VALIDATION_FAILED', 400, 'Invalid input', errors);
  }
}
