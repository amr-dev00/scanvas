import { UniqueConstraintError } from 'sequelize';
import { Page } from '../src/pages/page.entity';
import { DEFAULT_THEME } from '../src/pages/page.types';
import { QrCode } from '../src/qr-codes/qr-code.entity';
import { AbuseReport } from '../src/reports/abuse-report.entity';
import { Scan } from '../src/scans/scan.entity';
import { SavedStyle } from '../src/styles/saved-style.entity';
import { Upload } from '../src/uploads/upload.entity';
import { User } from '../src/users/user.entity';
import { UsersService } from '../src/users/users.service';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('codes and pages schema', () => {
  let ctx: TestContext;
  let owner: User;

  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(async () => {
    await resetDb(ctx.sequelize);
    owner = await ctx.app.get(UsersService).create({ email: 'owner@x.com', name: 'Owner' });
  });
  afterAll(() => ctx.close());

  const hostedCode = (slug: string) =>
    QrCode.create({ userId: owner.id, kind: 'hosted', type: 'pdf', name: 'Menu', slug } as any);

  it('stores a hosted code with defaults and loads its page and owner', async () => {
    const code = await hostedCode('abc2345');
    await Page.create({ qrCodeId: code.id, type: 'pdf', data: { title: 'Menu' }, theme: DEFAULT_THEME } as any);
    const loaded = await QrCode.findOne({ where: { slug: 'abc2345' }, include: [Page, { model: User, as: 'owner' }] });
    expect(loaded).toMatchObject({ kind: 'hosted', isActive: true, hideFooter: false, content: {}, style: {} });
    expect(loaded!.page!.data).toEqual({ title: 'Menu' });
    expect(loaded!.page!.theme).toEqual(DEFAULT_THEME);
    expect(loaded!.owner!.email).toBe('owner@x.com');
  });

  it('keeps slugs unique and lets static codes have none', async () => {
    await hostedCode('abc2345');
    await expect(hostedCode('abc2345')).rejects.toBeInstanceOf(UniqueConstraintError);
    await QrCode.create({ userId: owner.id, kind: 'static', type: 'text', name: 'A', content: { text: 'a' } } as any);
    await QrCode.create({ userId: owner.id, kind: 'static', type: 'text', name: 'B', content: { text: 'b' } } as any);
    expect(await QrCode.count({ where: { slug: null } })).toBe(2);
  });

  it('deleting a code removes its page, scans and reports', async () => {
    const code = await hostedCode('abc2345');
    await Page.create({ qrCodeId: code.id, type: 'pdf', data: {}, theme: DEFAULT_THEME } as any);
    const scan = await Scan.create({ qrCodeId: code.id, device: 'ios' } as any);
    expect(scan.scannedAt).toBeInstanceOf(Date);
    expect(scan.country ?? null).toBeNull();
    const report = await AbuseReport.create({ qrCodeId: code.id, reason: 'scam' } as any);
    expect(report.status).toBe('open');

    await code.destroy();
    expect(await Page.count()).toBe(0);
    expect(await Scan.count()).toBe(0);
    expect(await AbuseReport.count()).toBe(0);
  });

  it('stores uploads and saved styles per user and removes them with the user', async () => {
    const upload = await Upload.create({ userId: owner.id, kind: 'logo', path: `${owner.id}/x.png`, mime: 'image/png', sizeBytes: 10 } as any);
    expect(upload.createdAt).toBeInstanceOf(Date);
    const style = await SavedStyle.create({ userId: owner.id, name: 'Brand', style: { dots: 'rounded' } } as any);
    expect(style.style).toEqual({ dots: 'rounded' });

    await owner.destroy();
    expect(await Upload.count()).toBe(0);
    expect(await SavedStyle.count()).toBe(0);
  });
});
