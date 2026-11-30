# Scanvas Phase 1 · Plan 4 of 5 — Dashboard, Page Builders, Saved Styles, Settings

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `/app` placeholder with the signed-in product: a list of my codes, an editor for all 13 code types with a live phone preview and the QR designer, scan counts, saved styles, settings, and plan banners, in English and Arabic.

**Architecture:** New React pages under `/app` use the existing `api()` client and React Query. Pure modules do the risky work (saved content ↔ form values, parsing stored styles, cleaning page data) and are unit-tested. The six page builders are one generic form renderer driven by a declarative schema that mirrors `backend/src/pages/page-data.ts`. The live preview is rendered by the server with the same templates as the real hosted page and shown in a sandboxed iframe, so there is only one page template to maintain.

**Tech Stack:** Existing only (React 19, React Router 7, React Query 5, NestJS 11, Sequelize 6). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-29-scanvas-phase1-design.md` (§2 plans, §3 types, §4 frontend sections, §7 designer, §10 i18n, §11 errors). **Direction contract:** `.impeccable/surfaces/frontend-src-pages-home-tsx.md`. **Product:** `PRODUCT.md`.

**Level of detail:** backend changes, logic modules, the builder schema and all tests are given as code. Screen components are given as contracts (file, props, behaviour, strings) pinned by tests; their markup follows the existing classes in `index.css` / `layout.css`.

## Plan series (phase 1)

| # | Plan | State |
|---|---|---|
| 1 | Foundation, accounts, deployment | done |
| 2 | Codes, pages, uploads, hosted pages | done, reviewed |
| 3 | Generator, designer, auth screens, i18n | done |
| **4** | **Dashboard, builders, saved styles, settings (this plan)** | |
| 5 | Admin, Google sign-in, end-to-end test | |

## Global Constraints

- No new npm dependencies, UI framework or component library. TypeScript strict.
- Every user-visible string comes from `i18n/en.ts` and `i18n/ar.ts` (`ar` must satisfy the `en` key type, so `npm run build` fails on a missing translation). Plain words for non-designers; never the bare word "dynamic".
- Arabic is a full peer: logical CSS properties only (`margin-inline-start`, not `margin-left`); URL, phone, email and number inputs are `dir="ltr"`; free-text inputs are `dir="auto"`.
- Palette: walnut `#2b1d14`, honey `#c8873a`, bone `#f1e3c6`, cobalt `#1f4e8c` as the only glaze in the app. No gradients, grey or soft shadows; one-device-pixel rules; state drawn as marks.
- WCAG 2.2 AA: every control has a label, works by keyboard, and is at least 44×44 px at phone width. Layouts work at 360 px with no horizontal scroll.
- Plans (spec §2): trial = up to 10 hosted codes; paid = unlimited; expired = no new or edited hosted codes. Every plan can download, switch on/off, delete, save static codes and save styles. Only paid can hide the footer.
- Upload limits: PDF 10 MB, image/logo 3 MB; PNG, JPEG, WebP, PDF only; 200 MB per account.
- Frame label ≤ 24 characters; logo forces error correction H; logo ≤ 25% of width.
- No invented prices, customers, counts or testimonials.
- No git commits during this plan (the user commits).
- English wording the tests rely on (use exactly; write the Arabic to match):

| Key | English |
|---|---|
| `dash.title` / `dash.filter` | My codes / Show |
| `dash.scans` / `dash.noScans` | {n} scans / Scans are not counted |
| `dash.active` / `dash.delete` | On: {name} / Delete |
| `errors.PLAN_LOCKED` | Your trial ended. Contact us to upgrade. |
| `errors.EMAIL_NOT_VERIFIED` | Confirm your email first. |
| `errors.QUOTA_REACHED` | You have used all the editable codes on your plan. |
| `edit.save` / `edit.saveFirst` | Save / Save your changes to download. |
| `valErr.too_long` / `valErr.invalid` | This is too long. / Check this value. |
| `upload.badType` (PDF field / image field: `upload.badImage`) | Choose a PDF file. / Use a PNG, JPEG or WebP image. |
| `stats.total` / `stats.none` | {n} scans in total / No scans in the last 30 days. |
| `preview.failed` | The preview could not update. |
| `banner.upgrade` | Contact us to upgrade |
| `handoff.create` / `handoff.discard` | Create editable code / Discard |
- Tests: backend `cd backend && npm test && npm run test:int` (needs the `scanvas-test-pg` container, see README); frontend `cd frontend && npx vitest run && npm run build`.

## Review Focus

1. **A saved WiFi code with spaces at the start or end of the password or network name**, or an open network, must produce the same QR payload after reload as before saving. → Tasks 1 and 2.
2. **A stored style that is empty, partial, from an older shape, or carries an external logo URL** (the server does not check style fields) must open with defaults for the bad fields and never load a remote image. → Task 2.
3. **Blank rows left in a list** (an untouched phone line before a bad one) must not shift server errors onto the wrong row. → Task 6.
4. **Signing out, or a lost session, then another person signing in on the same browser** must show none of the first person's codes, styles, files or pending handoff. → Task 3.
5. **Someone who signs up from "Make it editable" and confirms their email in a new tab** must still find their link waiting, create it exactly once even with a double click, and keep it if creation fails. → Task 8.

---

## File structure (new or changed)

```
backend/src/
  plans/config.controller.ts          GET /api/config
  public/preview.controller.ts        POST /api/pages/preview
  public/dto/preview.dto.ts
  shared/content/checker.ts           StrOptions.trim
  qr-codes/content/static-content.ts  WiFi values kept as typed
  uploads/uploads.service.ts          in-use check also covers logos in styles
frontend/src/
  lib/codes.ts          API types, query keys, hooks
  lib/content.ts        toApiContent / fromApiContent / codePayload
  lib/style.ts          parseDesign, prepareStyle
  lib/uploads.ts        uploadFile, checkFile
  lib/handoff.ts        moves to localStorage with expiry
  lib/useUnsavedGuard.ts
  app/RequireAuth.tsx  app/PlanBanner.tsx
  app/Dashboard.tsx  app/CodeRow.tsx  app/NewCode.tsx  app/HandoffCard.tsx
  app/editor/Editor.tsx  app/editor/StaticFields.tsx  app/editor/SavedStyles.tsx
  app/editor/StatsPanel.tsx  app/editor/PagePreview.tsx
  app/builder/schema.ts  app/builder/clean.ts  app/builder/BuilderForm.tsx  app/builder/UploadField.tsx
  app/Settings.tsx
  app/app.css
  test/render.tsx       renderApp() + mockApi() test helpers
```

`pages/AppPlaceholder.tsx` is deleted in Task 3.

---

### Task 1: Backend support for the dashboard

**Files:**
- Create: `backend/src/plans/config.controller.ts`, `backend/src/public/preview.controller.ts`, `backend/src/public/dto/preview.dto.ts`, `backend/test/dashboard-support.int-spec.ts`
- Modify: `backend/src/plans/plans.module.ts`, `backend/src/public/public.module.ts`, `backend/src/shared/content/checker.ts`, `backend/src/qr-codes/content/static-content.ts`, `backend/src/uploads/uploads.service.ts`

**Interfaces — Produces:**
- `GET /api/config` (public) → `{ upgradeContact: string | null, trialHostedQuota: number }`
- `POST /api/pages/preview` (signed in) `{ type: HostedType, data: object, theme?: object, locale: 'en'|'ar', hideFooter?: boolean }` → `{ html: string }`. Incomplete data renders (invalid fields are left out); nothing is stored.
- `DELETE /api/uploads/:id` also returns `409 UPLOAD_IN_USE` when a code's style or a saved style uses the file as its logo.

- [ ] **Step 1: Write the failing tests** (`backend/test/dashboard-support.int-spec.ts`)

```ts
import { QrCode } from '../src/qr-codes/qr-code.entity';
import { account } from './utils/accounts';
import { pngBytes, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('dashboard support', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('serves the public app settings without a session', async () => {
    const res = await ctx.http().get('/api/config');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ upgradeContact: 'https://wa.me/200000000000', trialHostedQuota: 10 });
  });

  it('previews unsaved, incomplete page data with the real template and stores nothing', async () => {
    const { agent } = await account(ctx, { plan: 'expired', verified: false });
    const res = await agent.post('/api/pages/preview').send({
      type: 'payment', locale: 'ar', theme: { accent: '#AA0000', mode: 'dark' },
      data: { businessName: '<script>alert(1)</script>', methods: [{ kind: 'wallet', provider: 'vodafone', number: '01000000000' }], branches: [{ name: 'x', mapsUrl: 'javascript:alert(1)' }] },
    });
    expect(res.status).toBe(200);
    expect(res.body.html).toContain('lang="ar" dir="rtl" data-mode="dark"');
    expect(res.body.html).toContain('--accent:#aa0000');
    expect(res.body.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(res.body.html).toContain('01000000000');
    expect(res.body.html).toContain('<base target="_blank">');
    expect(res.body.html).not.toContain('javascript:');
    expect(await QrCode.count()).toBe(0);
  });

  it('previews empty data, hides the footer only for paid owners, and refuses bad requests', async () => {
    const trial = await account(ctx);
    const paid = await account(ctx, { plan: 'paid' });
    const body = { type: 'vcard', locale: 'en', data: {}, hideFooter: true };
    expect((await trial.agent.post('/api/pages/preview').send(body)).body.html).toContain('Made with Scanvas');
    expect((await paid.agent.post('/api/pages/preview').send(body)).body.html).not.toContain('Made with Scanvas');
    expect((await trial.agent.post('/api/pages/preview').send({ ...body, type: 'wifi' })).status).toBe(400);
    expect((await ctx.http().post('/api/pages/preview').send(body)).status).toBe(401);
  });

  it('keeps WiFi names and passwords exactly as typed', async () => {
    const { agent } = await account(ctx);
    const res = await agent.post('/api/codes').send({ type: 'wifi', name: 'W', content: { ssid: ' Cafe ', password: ' pass word ', security: 'WPA' } });
    expect(res.status).toBe(201);
    expect(res.body.code.content).toMatchObject({ ssid: ' Cafe ', password: ' pass word ' });
  });

  it('refuses to delete a logo used by a code style or a saved style', async () => {
    const { agent } = await account(ctx);
    const a = (await uploadFile(agent, 'logo', pngBytes(), 'a.png')).body.upload;
    const b = (await uploadFile(agent, 'logo', pngBytes(), 'b.png')).body.upload;
    const code = (await agent.post('/api/codes').send({ type: 'text', name: 'T', content: { text: 'hi' }, style: { logo: a.url } })).body.code;
    const saved = (await agent.post('/api/styles').send({ name: 'Brand', style: { logo: b.url } })).body.style;
    for (const upload of [a, b]) {
      expect((await agent.delete(`/api/uploads/${upload.id}`)).body.error.code).toBe('UPLOAD_IN_USE');
    }
    await agent.delete(`/api/codes/${code.id}`);
    await agent.delete(`/api/styles/${saved.id}`);
    for (const upload of [a, b]) expect((await agent.delete(`/api/uploads/${upload.id}`)).status).toBe(204);
  });
});
```

- [ ] **Step 2:** Run `cd backend && npx jest --config ./test/jest-int.json --runInBand dashboard-support`. Expected: 5 failures (404 for config and preview, trimmed WiFi values, 204 on logo delete).

- [ ] **Step 3: Implement.**

`plans/config.controller.ts` (add to `controllers` in `PlansModule`):

```ts
import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../auth/decorators/public.decorator';
import { PlansService } from './plans.service';

/** Settings the web app needs before or without a session. Never add secrets here. */
@Public()
@Controller('config')
export class ConfigController {
  constructor(private readonly config: ConfigService, private readonly plans: PlansService) {}

  @Get()
  read() {
    return { upgradeContact: this.config.get<string>('UPGRADE_CONTACT') || null, trialHostedQuota: this.plans.trialHostedQuota };
  }
}
```

`public/dto/preview.dto.ts`:

```ts
import { Allow, IsBoolean, IsIn, IsOptional } from 'class-validator';
import { HOSTED_TYPES } from '../../qr-codes/qr-types';
import type { HostedType } from '../../qr-codes/qr-types';
import { LOCALES } from '../../users/user.types';
import type { Locale } from '../../users/user.types';

export class PreviewDto {
  @IsIn(HOSTED_TYPES)
  type!: HostedType;

  @Allow()
  data?: unknown;

  @Allow()
  theme?: unknown;

  @IsIn(LOCALES)
  locale!: Locale;

  @IsOptional()
  @IsBoolean()
  hideFooter?: boolean;
}
```

`public/preview.controller.ts` (add to `controllers` in `PublicModule`):

```ts
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { validatePageData } from '../pages/page-data';
import { validateTheme } from '../pages/theme';
import { PlansService } from '../plans/plans.service';
import { isPlainObject } from '../shared/content/checker';
import { User } from '../users/user.entity';
import { PreviewDto } from './dto/preview.dto';
import { PublicPagesService } from './public-pages.service';
import { renderHostedPage } from './templates/hosted-pages';

/** The editor's live preview: the real hosted-page template, for data that may be half typed. */
@Controller('pages')
export class PreviewController {
  constructor(private readonly pages: PublicPagesService, private readonly plans: PlansService) {}

  // Typing sends many requests: keep them out of the hourly per-IP bucket shared with the rest of the API.
  @SkipThrottle({ ip: true })
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @HttpCode(200)
  @Post('preview')
  preview(@CurrentUser() user: User, @Body() dto: PreviewDto) {
    const html = renderHostedPage({
      type: dto.type,
      slug: 'preview',
      // Fields that fail the rules are simply absent; the renderers escape and re-check the rest.
      data: validatePageData(dto.type, isPlainObject(dto.data) ? dto.data : {}).value,
      theme: validateTheme(dto.theme).value,
      locale: dto.locale,
      brand: !(dto.hideFooter && this.plans.canHideFooter(user)),
      baseUrl: this.pages.baseUrl,
    });
    // With the iframe's empty sandbox, a new-window target makes every link inert.
    return { html: html.replace('<head>', '<head>\n<base target="_blank">') };
  }
}
```

`checker.ts`: add `trim?: boolean` to `StrOptions`; in `Checker.string` replace `const value = raw.trim();` with:

```ts
    const value = opts.trim === false ? raw : raw.trim();
```

`static-content.ts`, wifi reader: `ssid: s.str('ssid', { required: true, max: 32, trim: false })` and `password: … s.str('password', { required: needsPassword, max: 63, trim: false })`. (Check `Scope.str` forwards the whole options object.)

`uploads.service.ts`: rename `usedByPage` to `isInUse` (update the caller), change the error message to `'A page, code or saved style still uses this file. Remove it there first'`, and use:

```ts
  /** Pages hold upload ids as whole JSON strings; styles hold the logo as its public URL. */
  private async isInUse(userId: string, uploadId: string): Promise<boolean> {
    const [rows] = await this.sequelize.query(
      `SELECT 1 FROM pages p JOIN qr_codes c ON c.id = p.qr_code_id
        WHERE c.user_id = :userId AND p.data::text LIKE :pageRef
       UNION ALL SELECT 1 FROM qr_codes WHERE user_id = :userId AND style::text LIKE :styleRef
       UNION ALL SELECT 1 FROM saved_styles WHERE user_id = :userId AND style::text LIKE :styleRef
       LIMIT 1`,
      { replacements: { userId, pageRef: `%"${uploadId}"%`, styleRef: `%/s-assets/u/${uploadId}"%` } },
    );
    return rows.length > 0;
  }
```

- [ ] **Step 4:** Run `npm run build && npm test && npm run test:int`. Expected: all pass.

---

### Task 2: Frontend data layer

**Files:**
- Create: `frontend/src/lib/codes.ts`, `lib/content.ts`, `lib/content.test.ts`, `lib/style.ts`, `lib/style.test.ts`, `lib/uploads.ts`
- Modify: `frontend/src/lib/api.ts` (send `FormData` untouched), `lib/api.test.ts`, `qr/encode.ts` (export `smsPhone`), `vite.config.ts` (proxy `'^/s-assets/'` to `http://localhost:3000`)

**Interfaces — Produces:**

```ts
// lib/codes.ts
export const HOSTED_TYPES = ['payment', 'vcard', 'portfolio', 'pdf', 'app_store', 'website_dynamic'] as const
export type HostedType = (typeof HOSTED_TYPES)[number]
export type CodeType = QrType | HostedType            // QrType from qr/types = the 7 static types
export const isHostedType = (t: string): t is HostedType => (HOSTED_TYPES as readonly string[]).includes(t)
export interface Theme { accent: string; mode: 'light' | 'dark' }
export const DEFAULT_THEME: Theme = { accent: '#2563eb', mode: 'light' }
export interface Code {
  id: string; kind: 'static' | 'hosted'; type: CodeType; name: string; slug: string | null; url: string | null
  content: Record<string, unknown>; style: Record<string, unknown>; isActive: boolean; hideFooter: boolean
  page: { data: Record<string, unknown>; theme: Theme } | null; scanCount: number; createdAt: string; updatedAt: string
}
export interface SavedStyle { id: string; name: string; style: Record<string, unknown>; createdAt: string }
export interface UploadView { id: string; kind: 'pdf' | 'image' | 'logo'; mime: string; sizeBytes: number; url: string; createdAt: string }
export interface ScanStats { total: number; days: { date: string; count: number }[] }
export const keys = {
  codes: ['codes'] as const, code: (id: string) => ['codes', id] as const, stats: (id: string) => ['stats', id] as const,
  styles: ['styles'] as const, uploads: ['uploads'] as const, config: ['config'] as const,
}
export function useCodes()          // GET /codes → Code[]
export function useCode(id?: string) // GET /codes/:id → Code, disabled without id
export function useStyles()         // GET /styles → SavedStyle[]
export function useAppConfig()      // GET /config → { upgradeContact: string | null; trialHostedQuota: number }, staleTime Infinity

// lib/content.ts
export function toApiContent(type: QrType, content: AnyContent): Record<string, unknown>
export function fromApiContent<T extends QrType>(type: T, api: Record<string, unknown>): ContentByType[T]
export function codePayload(code: Code): string   // hosted → code.url ?? '', static → encode(type, fromApiContent(type, code.content))

// lib/style.ts
export function parseDesign(raw: unknown): DesignState
export function prepareStyle(design: DesignState): Promise<DesignState>  // uploads a data: logo, returns design with its URL

// lib/uploads.ts
export type FileProblem = 'type' | 'size'
export function checkFile(file: Blob, accept: 'pdf' | 'image'): FileProblem | null
export function uploadFile(kind: 'pdf' | 'image' | 'logo', file: Blob): Promise<UploadView>
```

- [ ] **Step 1: Write the failing tests.**

`lib/content.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { fromApiContent, toApiContent } from './content'
import { encode } from '../qr/encode'
import type { ContentByType, QrType } from '../qr/types'

const samples: ContentByType = {
  website: { url: 'yourshop.com/menu' },
  text: { text: 'مرحبا' },
  wifi: { ssid: ' Cafe ', password: ' pa;ss ', security: 'WPA', hidden: true },
  email: { to: 'a@b.co', subject: 'Hi', body: 'There' },
  sms: { phone: '+20 100 123 4567', message: 'Hi' },
  whatsapp: { phone: '00 20 100 123 4567', message: 'Hi' },
  location: { mode: 'coords', lat: '30.0444', lng: '31.2357', link: '' },
}

/** What the server does to saved content: JSON round trip, blank values dropped. */
const stored = (v: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(JSON.parse(JSON.stringify(v)) as Record<string, unknown>).filter(([, x]) => x !== ''))

describe('saved content', () => {
  it.each(Object.keys(samples) as QrType[])('%s: the QR payload is the same after saving', (type) => {
    const back = fromApiContent(type, stored(toApiContent(type, samples[type])))
    expect(encode(type, back)).toBe(encode(type, samples[type]))
  })

  it('open WiFi is sent as "none" without a password, and read back as open', () => {
    const open = { ssid: 'Free', password: 'old', security: 'nopass', hidden: false } as const
    const api = toApiContent('wifi', open)
    expect(api).toEqual({ ssid: 'Free', security: 'none', hidden: false })
    expect(fromApiContent('wifi', api)).toEqual({ ssid: 'Free', password: '', security: 'nopass', hidden: false })
  })

  it('a maps link is sent as mapsUrl; empty coordinates are not sent as zero', () => {
    expect(toApiContent('location', { mode: 'link', lat: '1', lng: '2', link: ' https://maps.app.goo.gl/x ' })).toEqual({ mapsUrl: 'https://maps.app.goo.gl/x' })
    expect(toApiContent('location', { mode: 'coords', lat: '', lng: ' ', link: '' })).toEqual({})
  })

  it('missing or wrongly typed stored values become empty fields', () => {
    expect(fromApiContent('email', { to: 5 })).toEqual({ to: '', subject: '', body: '' })
  })
})
```

`lib/style.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'
import { parseDesign, prepareStyle } from './style'
import { defaultDesign } from '../qr/design'

const LOGO = '/s-assets/u/1b4e28ba-2fa1-11d2-883f-0016d3cca427'

describe('parseDesign', () => {
  it.each([{}, null, 'x', []])('gives the defaults for %j', (raw) => expect(parseDesign(raw)).toEqual(defaultDesign))

  it('keeps good fields and replaces bad ones', () => {
    const d = parseDesign({ fg: '#123456', bg: 'url(x)', dotType: 'stars', logoSize: 9, margin: -1, frame: { style: 'box', label: 'x'.repeat(40) } })
    expect(d.fg).toBe('#123456')
    expect(d.bg).toBe(defaultDesign.bg)
    expect(d.dotType).toBe('square')
    expect(d.logoSize).toBe(0.25)
    expect(d.margin).toBe(0)
    expect(d.frame).toEqual({ style: 'box', label: 'x'.repeat(24), colour: defaultDesign.frame.colour })
  })

  it('accepts only our own uploads or an inline image as a logo', () => {
    expect(parseDesign({ logo: LOGO }).logo).toBe(LOGO)
    expect(parseDesign({ logo: 'data:image/png;base64,AAAA' }).logo).toBe('data:image/png;base64,AAAA')
    for (const logo of ['https://evil.example/p.png', '//evil.example/p.png', `${LOGO}/../x`, 'data:image/svg+xml;base64,AAAA']) {
      expect(parseDesign({ logo }).logo).toBeNull()
    }
  })
})

describe('prepareStyle', () => {
  it('uploads an inline logo and stores its address instead', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ upload: { url: LOGO } }), { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)
    const out = await prepareStyle({ ...defaultDesign, logo: 'data:image/png;base64,iVBORw0KGgo=' })
    expect(out.logo).toBe(LOGO)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/uploads')
    expect((init.body as FormData).get('kind')).toBe('logo')
    expect((init.body as FormData).get('file')).toBeInstanceOf(Blob)
    vi.unstubAllGlobals()
  })

  it('leaves a style without an inline logo alone', async () => {
    const design = { ...defaultDesign, logo: LOGO }
    await expect(prepareStyle(design)).resolves.toBe(design)
  })
})
```

Add to `lib/api.test.ts`:

```ts
it('sends FormData as it is, letting the browser set the multipart boundary', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  const form = new FormData()
  await api('/uploads', { method: 'POST', body: form })
  expect(fetchMock.mock.calls[0][1].body).toBe(form)
  expect(fetchMock.mock.calls[0][1].headers['Content-Type']).toBeUndefined()
  vi.unstubAllGlobals()
})
```

- [ ] **Step 2:** `npx vitest run src/lib` → fails (modules missing; FormData is stringified).

- [ ] **Step 3: Implement.**

`api.ts`, in `send` replace the body block:

```ts
  let body: BodyInit | undefined
  if (init.body instanceof FormData) {
    body = init.body
  } else if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(init.body)
  }
```

`qr/encode.ts`: extract from `encodeSms` and use it there:

```ts
/** The SMS number as dialled: western digits, keeping a leading + for international numbers. */
export function smsPhone(raw: string): string {
  const s = westernDigits(raw.trim())
  const digits = normalisePhone(raw)
  if (!digits) return ''
  return `${s.startsWith('+') || s.replace(/\D/g, '').startsWith('00') ? '+' : ''}${digits}`
}

export function encodeSms(c: SmsContent): string {
  const phone = smsPhone(c.phone)
  return phone ? `SMSTO:${phone}:${c.message}` : ''
}
```

`lib/content.ts`:

```ts
import { emptyContent, encode, normalisePhone, normaliseUrl, smsPhone } from '../qr/encode'
import type { AnyContent, ContentByType, QrType, WifiSecurity } from '../qr/types'
import type { Code } from './codes'

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const numberOrNothing = (v: string): number | string | undefined => {
  const s = v.trim()
  if (!s) return undefined
  // An unreadable number is sent as typed so the server points at the field.
  return Number.isFinite(Number(s)) ? Number(s) : s
}
const compact = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))

/** Form values → the shape the API stores (backend/src/qr-codes/content/static-content.ts). */
export function toApiContent(type: QrType, content: AnyContent): Record<string, unknown> {
  const c = content as unknown as Record<string, string> & { hidden: boolean }
  switch (type) {
    case 'website':
      return { url: normaliseUrl(c.url) }
    case 'text':
      return { text: c.text }
    case 'wifi':
      return compact({
        ssid: c.ssid,
        password: c.security === 'nopass' ? undefined : c.password,
        security: c.security === 'nopass' ? 'none' : c.security,
        hidden: c.hidden,
      })
    case 'email':
      return { to: c.to.trim(), subject: c.subject, body: c.body }
    case 'sms':
      return { phone: smsPhone(c.phone), message: c.message }
    case 'whatsapp':
      return { phone: normalisePhone(c.phone), message: c.message }
    case 'location':
      return c.mode === 'link'
        ? { mapsUrl: c.link.trim() }
        : compact({ lat: numberOrNothing(c.lat), lng: numberOrNothing(c.lng) })
  }
}

export function fromApiContent<T extends QrType>(type: T, api: Record<string, unknown>): ContentByType[T] {
  if (type === 'wifi') {
    const security: WifiSecurity = api.security === 'none' ? 'nopass' : api.security === 'WEP' ? 'WEP' : 'WPA'
    return { ssid: str(api.ssid), password: str(api.password), security, hidden: api.hidden === true } as ContentByType[T]
  }
  if (type === 'location') {
    const num = (v: unknown) => (typeof v === 'number' ? String(v) : '')
    const link = str(api.mapsUrl)
    return { mode: link ? 'link' : 'coords', lat: num(api.lat), lng: num(api.lng), link } as ContentByType[T]
  }
  const empty = emptyContent(type) as unknown as Record<string, string>
  return Object.fromEntries(Object.keys(empty).map((k) => [k, str(api[k])])) as unknown as ContentByType[T]
}

/** What the QR of a saved code encodes. */
export function codePayload(code: Code): string {
  if (code.kind === 'hosted') return code.url ?? ''
  const type = code.type as QrType
  return encode(type, fromApiContent(type, code.content))
}
```

`lib/style.ts`:

```ts
import {
  CORNER_DOT_TYPES, CORNER_SQUARE_TYPES, clampLabel, defaultDesign, DOT_TYPES, MAX_LOGO, MAX_MARGIN, MIN_LOGO,
} from '../qr/design'
import type { DesignState } from '../qr/design'
import { uploadFile } from './uploads'

const HEX = /^#[0-9a-f]{6}$/i
const OWN_LOGO = /^\/s-assets\/u\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const INLINE_LOGO = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i

const record = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
const colour = (v: unknown, fallback: string) => (typeof v === 'string' && HEX.test(v) ? v : fallback)
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback
const between = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback

/** Stored styles are not checked field by field by the server, so every field is checked here. */
export function parseDesign(raw: unknown): DesignState {
  const s = record(raw)
  const f = record(s.frame)
  const d = defaultDesign
  const logo = typeof s.logo === 'string' && (OWN_LOGO.test(s.logo) || INLINE_LOGO.test(s.logo)) ? s.logo : null
  return {
    fgMode: oneOf(s.fgMode, ['solid', 'gradient'] as const, d.fgMode),
    fg: colour(s.fg, d.fg),
    fg2: colour(s.fg2, d.fg2),
    bg: colour(s.bg, d.bg),
    transparent: typeof s.transparent === 'boolean' ? s.transparent : d.transparent,
    dotType: oneOf(s.dotType, DOT_TYPES, d.dotType),
    cornerSquareType: oneOf(s.cornerSquareType, CORNER_SQUARE_TYPES, d.cornerSquareType),
    cornerDotType: oneOf(s.cornerDotType, CORNER_DOT_TYPES, d.cornerDotType),
    cornerColour: colour(s.cornerColour, d.cornerColour),
    logo,
    logoSize: between(s.logoSize, MIN_LOGO, MAX_LOGO, d.logoSize),
    margin: between(s.margin, 0, MAX_MARGIN, d.margin),
    errorCorrection: oneOf(s.errorCorrection, ['L', 'M', 'Q', 'H'] as const, d.errorCorrection),
    frame: {
      style: oneOf(f.style, ['none', 'box', 'banner'] as const, d.frame.style),
      label: typeof f.label === 'string' ? clampLabel(f.label) : d.frame.label,
      colour: colour(f.colour, d.frame.colour),
    },
  }
}

function dataUrlBlob(url: string): Blob {
  const [head, data] = url.split(',', 2)
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  return new Blob([bytes], { type: head.slice(5, head.indexOf(';')) })
}

/** The server caps a style at 8 KB, so a logo picked from this device is uploaded and saved by address. */
export async function prepareStyle(design: DesignState): Promise<DesignState> {
  if (!design.logo?.startsWith('data:')) return design
  const upload = await uploadFile('logo', dataUrlBlob(design.logo))
  return { ...design, logo: upload.url }
}
```

`lib/uploads.ts`:

```ts
import { api } from './api'
import type { UploadView } from './codes'

const MB = 1024 * 1024
const TYPES = { pdf: ['application/pdf'], image: ['image/png', 'image/jpeg', 'image/webp'] }
const MAX = { pdf: 10 * MB, image: 3 * MB }

export type FileProblem = 'type' | 'size'

/** An early, friendly check; the server decides from the file's contents. */
export function checkFile(file: Blob, accept: 'pdf' | 'image'): FileProblem | null {
  if (!TYPES[accept].includes(file.type)) return 'type'
  return file.size > MAX[accept] ? 'size' : null
}

export async function uploadFile(kind: 'pdf' | 'image' | 'logo', file: Blob): Promise<UploadView> {
  const form = new FormData()
  // multer reads fields in order: kind must come before the file
  form.append('kind', kind)
  form.append('file', file)
  return (await api<{ upload: UploadView }>('/uploads', { method: 'POST', body: form })).upload
}
```

`lib/codes.ts`: the types above plus thin `useQuery` wrappers, e.g. `useQuery({ queryKey: keys.codes, queryFn: async () => (await api<{ codes: Code[] }>('/codes')).codes })`.

- [ ] **Step 4:** `npx vitest run && npm run build` → pass.

---

### Task 3: App shell: guarded routes, private cache, plan banner, errors, header fix

**Files:**
- Create: `frontend/src/app/RequireAuth.tsx`, `app/PlanBanner.tsx`, `app/shell.test.tsx`, `app/app.css` (imported in `main.tsx`), `test/render.tsx`
- Modify: `App.tsx`, `lib/auth.tsx`, `lib/errors.ts`, `i18n/en.ts`, `i18n/ar.ts`, `layout.css`
- Delete: `pages/AppPlaceholder.tsx` (add a temporary `app/Dashboard.tsx` that renders the heading `dash.title`; Task 4 replaces it)

**Interfaces — Produces:**
- `test/render.tsx`:

```tsx
export type Route = (body: unknown) => { status?: number; body?: unknown }
/** Routes are keyed "METHOD /api/path". An unlisted request fails the test with its key. */
export function mockApi(routes: Record<string, Route>): { calls: { key: string; body: unknown }[] }
/** Renders <App/> at `url` inside the same providers as main.tsx, with a fresh QueryClient (retry: false). */
export function renderApp(url: string): { queryClient: QueryClient }
export function makeUser(patch?: Partial<PublicUser>): PublicUser   // verified trial user
export function makeCode(patch?: Partial<Code>): Code               // active hosted website_dynamic, url https://sv.test/s/abc2345
```
`mockApi` uses `vi.stubGlobal('fetch', …)`, parses JSON bodies (passes `FormData` through) and answers `204` with an empty body; add `vi.unstubAllGlobals()` to the `afterEach` in `test/setup.ts`.

- Routes: `app` → `<RequireAuth><PlanBanner/><Outlet/></RequireAuth>` with children `index` (Dashboard), `new` (NewCode), `new/:type` (Editor), `codes/:id` (Editor), `settings` (Settings). Lazy-loaded.
- `RequireAuth`: loading → `common.loading`; no user → `<Navigate to="/login" replace />`.
- `PlanBanner`: plan `expired` → `.band` with `banner.expired` and a link `banner.upgrade` to `contactHref(config.upgradeContact)`; trial → `banner.trial` with whole days left (never below 0); paid → nothing. `contactHref`: `https://…` and `mailto:…` unchanged, a bare email gets `mailto:`, anything else → no link.
- `lib/auth.tsx`: logout **and** session-lost both call one `forgetUser()`:

```ts
/** Nothing one person fetched or typed may be shown to the next person on this browser. */
function forgetUser(qc: QueryClient) {
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== ME_KEY[0] && q.queryKey[0] !== 'config' })
  qc.setQueryData(ME_KEY, null)
}
```
`logout` also calls `takeHandoff()`. Session-lost does not (the person is usually the same one, signing in again).
- New message keys: `errors.PLAN_LOCKED, QUOTA_REACHED, EMAIL_NOT_VERIFIED, UPLOAD_IN_USE, STORAGE_FULL, UNSUPPORTED_FILE, PAYLOAD_TOO_LARGE, LIMIT_REACHED, NOT_FOUND`; `valErr.required, invalid, invalid_url, too_long, too_many, unknown_upload`; `banner.expired` ("Your trial ended. Your printed codes and pages keep working; editing is paused until you upgrade."), `banner.upgrade` ("Contact us to upgrade"), `banner.trial` ("Free trial: {days} days left."); `dash.title`; `type.website_dynamic` ("Editable link"), `type.pdf`, `type.app_store`, `type.vcard`, `type.portfolio`, `type.payment`. Change `common.skip` to "Skip to content".
- Header: at 360 px in Arabic "تسجيل الدخول" must stay on one line. Add `white-space: nowrap` to `.nav-link, .nav-signup`; under `@media (max-width: 419px)` set `.site-nav { gap: 4px }`, `.nav-signup { padding-inline: 10px }` and hide `.brand span` visually with the `sr-only` rules.

- [ ] **Step 1: Failing tests** (`app/shell.test.tsx`):

```tsx
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { keys } from '../lib/codes'
import { saveHandoff, peekHandoff } from '../lib/handoff'
import { defaultDesign } from '../qr/design'
import { makeUser, mockApi, renderApp } from '../test/render'

const base = (user = makeUser()) => ({
  'GET /api/me': () => ({ body: { user } }),
  'GET /api/config': () => ({ body: { upgradeContact: 'owner@example.com', trialHostedQuota: 10 } }),
  'GET /api/codes': () => ({ body: { codes: [] } }),
})

it('sends a visitor from /app to sign-in', async () => {
  mockApi({
    'GET /api/me': () => ({ status: 401, body: { error: { code: 'UNAUTHENTICATED' } } }),
    'POST /api/auth/refresh': () => ({ status: 401, body: { error: { code: 'UNAUTHENTICATED' } } }),
  })
  renderApp('/app')
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
})

it('shows an expired owner the upgrade link', async () => {
  mockApi(base(makeUser({ plan: 'expired' })))
  renderApp('/app')
  expect(await screen.findByRole('link', { name: 'Contact us to upgrade' })).toHaveAttribute('href', 'mailto:owner@example.com')
})

it('forgets cached private data and the pending link on sign-out', async () => {
  mockApi({ ...base(), 'POST /api/auth/logout': () => ({ status: 204 }) })
  saveHandoff({ type: 'website', content: { url: 'a.com' }, design: defaultDesign })
  const { queryClient } = renderApp('/app')
  await screen.findByRole('heading', { name: 'My codes' })
  queryClient.setQueryData(keys.styles, [{ id: 's1' }])
  queryClient.setQueryData(keys.uploads, [{ id: 'u1' }])
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  await waitFor(() => expect(queryClient.getQueryData(keys.styles)).toBeUndefined())
  expect(queryClient.getQueryData(keys.uploads)).toBeUndefined()
  expect(queryClient.getQueryData(keys.codes)).toBeUndefined()
  expect(peekHandoff()).toBeNull()
})
```

- [ ] **Step 2:** Run → fails. **Step 3:** Implement. **Step 4:** `npx vitest run && npm run build` → pass.

---

### Task 4: My codes

**Files:** Create `app/Dashboard.tsx` (replaces the temporary one), `app/CodeRow.tsx`, `app/NewCode.tsx`, `app/Dashboard.test.tsx`; modify dictionaries and `app.css`.

**Behaviour:**
- Heading `dash.title`; link `dash.new` → `/app/new`; link `nav.settings` → `/app/settings`.
- A labelled `<select>` `dash.filter` ("Show") with "All types" plus the types present; the choice is kept in `?type=`.
- Each row (a list item, name as its heading): type label; "Editable page" or "Fixed code"; hosted rows show `dash.scans` ("{n} scans") and a switch labelled `dash.active` ("On: {name}"); fixed rows show `dash.noScans` ("Scans are not counted"). Actions: `dash.edit` → `/app/codes/:id`, `dash.download` → `/app/codes/:id#download`, `dash.delete`.
- Switching **off** and deleting ask `window.confirm` first. For hosted codes the text says printed codes will stop working (`dash.confirmOff`, `dash.confirmDeleteHosted`); fixed codes use `dash.confirmDelete`. Switching on does not ask.
- `POST /codes/:id/toggle {active}`, `DELETE /codes/:id`; then invalidate `keys.codes`. Errors → translated toast. The control is disabled while its request is pending.
- Trial users see `dash.quota` ("{used} of {max} editable codes used"). Empty list → `dash.empty` with links to `/app/new` and `/`. Load failure → `errors.generic` with a "Try again" button.
- `NewCode`: two groups of tiles, links to `/app/new/:type`. "Editable pages" (`HOSTED_TYPES`, each with one plain sentence, reusing the `hosted.*Body` strings) and "Fixed codes" (`QR_TYPES`). Editable tiles are disabled, with the reason shown, when the plan is expired (`errors.PLAN_LOCKED`), email is unverified (`errors.EMAIL_NOT_VERIFIED`) or a trial user has reached the quota (`errors.QUOTA_REACHED`).

- [ ] **Step 1: Failing tests** (`app/Dashboard.test.tsx`):

```tsx
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { makeCode, makeUser, mockApi, renderApp } from '../test/render'

const hosted = makeCode({ id: 'h1', name: 'Counter', scanCount: 7 })
const fixed = makeCode({ id: 's1', name: 'Wifi', kind: 'static', type: 'wifi', url: null, slug: null, page: null })
const routes = (user = makeUser(), codes = [hosted, fixed]) => ({
  'GET /api/me': () => ({ body: { user } }),
  'GET /api/config': () => ({ body: { upgradeContact: null, trialHostedQuota: 10 } }),
  'GET /api/codes': () => ({ body: { codes } }),
})
const row = (name: string) => screen.getByRole('heading', { name }).closest('li')!

it('lists codes with scan counts only where scans are counted, and filters by type', async () => {
  mockApi(routes())
  renderApp('/app')
  await screen.findByRole('heading', { name: 'Counter' })
  expect(within(row('Counter')).getByText('7 scans')).toBeInTheDocument()
  expect(within(row('Wifi')).getByText('Scans are not counted')).toBeInTheDocument()
  expect(within(row('Wifi')).queryByRole('switch')).toBeNull()
  await userEvent.selectOptions(screen.getByLabelText('Show'), 'wifi')
  expect(screen.queryByRole('heading', { name: 'Counter' })).toBeNull()
})

it('asks before switching a printed code off, and does nothing on cancel', async () => {
  const { calls } = mockApi({ ...routes(), 'POST /api/codes/h1/toggle': () => ({ body: { code: { ...hosted, isActive: false } } }) })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  renderApp('/app')
  const toggle = await screen.findByRole('switch', { name: 'On: Counter' })
  await userEvent.click(toggle)
  expect(calls.some((c) => c.key.includes('toggle'))).toBe(false)
  await userEvent.click(toggle)
  await waitFor(() => expect(calls.find((c) => c.key.includes('toggle'))?.body).toEqual({ active: false }))
  expect(confirm).toHaveBeenCalledTimes(2)
})

it('deletes only after confirmation', async () => {
  const { calls } = mockApi({ ...routes(), 'DELETE /api/codes/s1': () => ({ status: 204 }) })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderApp('/app')
  await screen.findByRole('heading', { name: 'Wifi' })
  await userEvent.click(within(row('Wifi')).getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(calls.some((c) => c.key === 'DELETE /api/codes/s1')).toBe(true))
})

it.each([
  [makeUser({ plan: 'expired' }), 'Your trial ended. Contact us to upgrade.'],
  [makeUser({ emailVerified: false }), 'Confirm your email first.'],
])('explains why editable pages are unavailable', async (user, reason) => {
  mockApi(routes(user, []))
  renderApp('/app/new')
  expect(await screen.findByText(reason)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Payment page/ })).toBeNull()
  expect(screen.getByRole('link', { name: /Wi/ })).toBeInTheDocument()
})
```

- [ ] **Step 2:** Run → fails. **Step 3:** Implement. **Step 4:** `npx vitest run && npm run build` → pass.

---

### Task 5: Editor for fixed codes, designer, saved styles, downloads

**Files:** Create `app/editor/Editor.tsx`, `app/editor/StaticFields.tsx`, `app/editor/SavedStyles.tsx`, `lib/useUnsavedGuard.ts`, `app/editor/Editor.test.tsx`; modify `generator/ContentForm.tsx` (add `errors?: Record<string, string>`), `generator/Downloads.tsx`, dictionaries, `app.css`.

**Interfaces:**
- Consumes: `useCode`, `toApiContent`, `fromApiContent`, `codePayload`, `parseDesign`, `prepareStyle`, existing `ContentForm`, `LatticePanel`, `DesignPanel`, `scannability`.
- `Downloads` gains `onDownloaded?: (format: 'png' | 'svg' | 'pdf') => void` (called after a successful download) and `disabledReason?: string` (disables the button and replaces the hint).
- `useUnsavedGuard(dirty: boolean, message: string)`: while dirty, `beforeunload` is prevented and a capture-phase click on any same-tab `a[href]` asks `window.confirm(message)`, calling `preventDefault()` on "no". (The browser Back button is not covered; `BrowserRouter` cannot block it.)
- `SavedStyles({ design, onApply, onSaved })`: a select of saved styles that calls `onApply(parseDesign(s.style))`; a name field and "Save this style" button: `prepareStyle` → `POST /styles {name, style}` → `onSaved(prepared)` so the logo is not uploaded twice → invalidate `keys.styles`.
- Draft: `{ name: string; content: AnyContent; data: Record<string, unknown>; theme: Theme; design: DesignState; hideFooter: boolean }`.

**Behaviour:**
- `/app/new/:type` starts empty (name defaults to the type label); an unknown type → `NotFound`. `/app/codes/:id` loads the code; `NOT_FOUND` → `NotFound`.
- Save: ignore if a save is pending → `prepareStyle(design)` (put the result back into the draft) → `POST /codes {type, name, content|page, style, hideFooter}` or `PATCH /codes/:id {name, content|page, style, hideFooter}` → set `keys.code(id)`, invalidate `keys.codes`, reset the baseline **from the server's response**, toast `edit.savedOk`; after a create, navigate to `/app/codes/:id` with `replace`.
- Errors: `VALIDATION_FAILED` → strip the `content.` prefix and show each message next to its field as `valErr.<code>` (fallback `valErr.invalid`); `content.mapsUrl` shows under the maps-link field; `name` under the name field. Anything left over, and every other error code, → toast. Focus the first invalid input. The draft is never cleared by a failed save.
- `dirty` = JSON of draft ≠ JSON of baseline.
- Download section (`id="download"`) uses the **saved** payload `codePayload(code)` with the current design. While new or dirty it is disabled with `edit.saveFirst`, so a downloaded code always matches what is saved. After a download: `POST /codes/:id/downloaded {format}`, failures ignored.
- The scannability status line from `Generator.tsx` is shown under the preview (move it into `generator/ScanStatus.tsx` and use it in both places).
- A stored logo that can no longer be loaded must not block the page: the lattice shows, download failure shows `dl.failed`.

- [ ] **Step 1: Failing tests** (`app/editor/Editor.test.tsx`). Mock the canvas libraries at the top: `vi.mock('../../generator/LatticePanel', () => ({ LatticePanel: ({ data }: { data: string }) => <output data-testid="payload">{data}</output> }))`.

```tsx
const wifi = makeCode({ id: 's1', name: 'Cafe wifi', kind: 'static', type: 'wifi', url: null, slug: null, page: null, style: {},
  content: { ssid: ' Cafe ', password: ' pw ', security: 'WPA', hidden: false } })
const routes = {
  'GET /api/me': () => ({ body: { user: makeUser() } }),
  'GET /api/config': () => ({ body: { upgradeContact: null, trialHostedQuota: 10 } }),
  'GET /api/styles': () => ({ body: { styles: [] } }),
  'GET /api/codes/s1': () => ({ body: { code: wifi } }),
}

it('creates a fixed code with the API content shape and moves to its address', async () => {
  const saved = makeCode({ id: 'n1', name: 'Hello', kind: 'static', type: 'text', url: null, slug: null, page: null, content: { text: 'hi' }, style: {} })
  const { calls } = mockApi({ ...routes, 'POST /api/codes': () => ({ status: 201, body: { code: saved } }), 'GET /api/codes/n1': () => ({ body: { code: saved } }) })
  renderApp('/app/new/text')
  await userEvent.type(await screen.findByLabelText('Text'), 'hi')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls.find((c) => c.key === 'POST /api/codes')?.body).toMatchObject({ type: 'text', content: { text: 'hi' }, hideFooter: false }))
  expect(await screen.findByDisplayValue('Hello')).toBeInTheDocument()
})

it('opens a saved code with its exact payload and blocks download while there are unsaved changes', async () => {
  mockApi(routes)
  renderApp('/app/codes/s1')
  expect(await screen.findByTestId('payload')).toHaveTextContent('WIFI:T:WPA;S: Cafe ;P: pw ;;', { normalizeWhitespace: false })
  const download = screen.getByRole('button', { name: 'Download free' })
  expect(download).toHaveAttribute('aria-disabled', 'false')
  await userEvent.type(screen.getByLabelText('Password'), 'x')
  expect(download).toHaveAttribute('aria-disabled', 'true')
  expect(screen.getByText('Save your changes to download.')).toBeInTheDocument()
})

it('shows a server field error next to its field and keeps what was typed', async () => {
  mockApi({ ...routes, 'PATCH /api/codes/s1': () => ({ status: 400, body: { error: { code: 'VALIDATION_FAILED', message: 'x', fields: { 'content.password': 'too_long' } } } }) })
  renderApp('/app/codes/s1')
  const password = await screen.findByLabelText('Password')
  await userEvent.type(password, 'zzz')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(password).toHaveAttribute('aria-invalid', 'true'))
  expect(password).toHaveAccessibleDescription('This is too long.')
  expect(password).toHaveValue(' pw zzz')
})
```

- [ ] **Step 2:** Run → fails. **Step 3:** Implement. **Step 4:** `npx vitest run && npm run build` → pass (the generator's existing tests must still pass).

---

### Task 6: Page builders and live preview

**Files:** Create `app/builder/schema.ts`, `app/builder/clean.ts`, `app/builder/clean.test.ts`, `app/builder/BuilderForm.tsx`, `app/builder/UploadField.tsx`, `app/builder/BuilderForm.test.tsx`, `app/editor/PagePreview.tsx`, `app/editor/PagePreview.test.tsx`; modify `app/editor/Editor.tsx`, dictionaries, `app.css`.

**Interfaces — Produces:**

```ts
export type PageData = Record<string, unknown>
export function cleanData(fields: FieldSpec[], data: PageData): PageData
export function BuilderForm(props: {
  fields: FieldSpec[]; data: PageData; onChange: (next: PageData) => void
  errors: Record<string, string>   // keys relative to page.data, e.g. "methods.0.number"; values are server codes
}): JSX.Element
export function UploadField(props: { label: string; accept: 'pdf' | 'image'; value: string | undefined; error?: string; required?: boolean; onChange: (id: string | undefined) => void }): JSX.Element
export function PagePreview(props: { type: HostedType; data: PageData; theme: Theme; hideFooter: boolean }): JSX.Element
```

`schema.ts` (mirrors `backend/src/pages/page-data.ts`; limits must match it):

```ts
import type { HostedType } from '../../lib/codes'
import type { MessageKey } from '../../i18n/i18n'

export type FieldSpec =
  | { kind: 'text' | 'textarea' | 'url' | 'tel'; name: string; label: MessageKey; max: number; required?: boolean; hint?: MessageKey }
  | { kind: 'upload'; name: string; label: MessageKey; accept: 'pdf' | 'image'; required?: boolean }
  | { kind: 'gallery'; name: string; label: MessageKey; max: number }
  | { kind: 'strings'; name: string; label: MessageKey; add: MessageKey; input: 'tel' | 'email'; max: number; itemMax: number }
  | { kind: 'select'; name: string; label: MessageKey; options: readonly string[]; optionPrefix: string }
  | { kind: 'group'; name: string; label: MessageKey; add: MessageKey; max: number; item: FieldSpec[] }
  | { kind: 'methods'; name: 'methods'; label: MessageKey; add: MessageKey; max: number }

type Extra = { required?: boolean; hint?: MessageKey }
const text = (name: string, label: MessageKey, max: number, extra: Extra = {}): FieldSpec => ({ kind: 'text', name, label, max, ...extra })
const area = (name: string, label: MessageKey, max: number): FieldSpec => ({ kind: 'textarea', name, label, max })
const url = (name: string, label: MessageKey, extra: Extra = {}): FieldSpec => ({ kind: 'url', name, label, max: 2048, ...extra })
const image = (name: string, label: MessageKey): FieldSpec => ({ kind: 'upload', name, label, accept: 'image' })

export const SOCIAL_NETWORKS = ['facebook', 'instagram', 'tiktok', 'x', 'linkedin', 'youtube', 'snapchat', 'telegram', 'whatsapp', 'website'] as const
export const WALLET_PROVIDERS = ['vodafone', 'orange', 'etisalat', 'we'] as const
export const METHOD_KINDS = ['instapay', 'wallet', 'bank', 'cash'] as const
export type MethodKind = (typeof METHOD_KINDS)[number]

export const METHOD_FIELDS: Record<MethodKind, FieldSpec[]> = {
  instapay: [text('address', 'pb.instapayAddress', 120, { required: true }), url('link', 'pb.instapayLink')],
  wallet: [
    { kind: 'select', name: 'provider', label: 'pb.walletProvider', options: WALLET_PROVIDERS, optionPrefix: 'wallet' },
    { kind: 'tel', name: 'number', label: 'pb.walletNumber', max: 32, required: true },
  ],
  bank: [
    text('bankName', 'pb.bankName', 120, { required: true }),
    text('accountName', 'pb.accountName', 120, { required: true }),
    text('accountNumber', 'pb.accountNumber', 64, { required: true }),
  ],
  cash: [area('note', 'pb.cashNote', 300)],
}

const social: FieldSpec = {
  kind: 'group', name: 'social', label: 'pb.social', add: 'pb.addSocial', max: 12,
  item: [
    { kind: 'select', name: 'network', label: 'pb.network', options: SOCIAL_NETWORKS, optionPrefix: 'network' },
    url('url', 'pb.link', { required: true }),
  ],
}

export const SCHEMAS: Record<HostedType, FieldSpec[]> = {
  website_dynamic: [url('url', 'pb.destination', { required: true, hint: 'pb.destinationHint' })],
  pdf: [
    { kind: 'upload', name: 'fileId', label: 'pb.pdfFile', accept: 'pdf', required: true },
    text('title', 'pb.title', 120, { required: true }), area('description', 'pb.description', 1000), image('coverId', 'pb.cover'),
  ],
  app_store: [
    text('appName', 'pb.appName', 80, { required: true }), area('description', 'pb.description', 500), image('iconId', 'pb.icon'),
    url('iosUrl', 'pb.iosUrl', { hint: 'pb.storeHint' }), url('androidUrl', 'pb.androidUrl'),
  ],
  vcard: [
    image('photoId', 'pb.photo'), text('name', 'pb.fullName', 120, { required: true }),
    text('jobTitle', 'pb.jobTitle', 120), text('company', 'pb.company', 120),
    { kind: 'strings', name: 'phones', label: 'pb.phones', add: 'pb.addPhone', input: 'tel', max: 5, itemMax: 32 },
    { kind: 'strings', name: 'emails', label: 'pb.emails', add: 'pb.addEmail', input: 'email', max: 5, itemMax: 320 },
    url('website', 'pb.website'), text('address', 'pb.address', 300), area('note', 'pb.note', 500), social,
  ],
  portfolio: [
    image('photoId', 'pb.photo'), text('name', 'pb.fullName', 120, { required: true }),
    text('headline', 'pb.headline', 160), area('bio', 'pb.bio', 2000),
    { kind: 'group', name: 'links', label: 'pb.links', add: 'pb.addLink', max: 20,
      item: [text('label', 'pb.linkLabel', 60, { required: true }), url('url', 'pb.link', { required: true })] },
    { kind: 'gallery', name: 'gallery', label: 'pb.gallery', max: 12 }, social,
  ],
  payment: [
    text('businessName', 'pb.businessName', 120, { required: true }), image('logoId', 'pb.logo'), area('description', 'pb.description', 300),
    { kind: 'methods', name: 'methods', label: 'pb.methods', add: 'pb.addMethod', max: 20 },
    { kind: 'group', name: 'branches', label: 'pb.branches', add: 'pb.addBranch', max: 20,
      item: [text('name', 'pb.branchName', 120, { required: true }), url('mapsUrl', 'pb.mapsUrl', { required: true }),
        url('embedUrl', 'pb.embedUrl', { hint: 'pb.embedHint' }), url('reviewUrl', 'pb.reviewUrl')] },
    social, area('footerNote', 'pb.footerNote', 300),
  ],
}
```

`clean.ts`:

```ts
import { METHOD_FIELDS } from './schema'
import type { FieldSpec, MethodKind } from './schema'

export type PageData = Record<string, unknown>

const filled = (v: unknown): boolean => (typeof v === 'string' ? v.trim() !== '' : v !== undefined && v !== null)
const rows = (v: unknown): PageData[] => (Array.isArray(v) ? (v as PageData[]) : [])

/** A row is blank when nothing was typed in it; a preselected network, provider or method kind does not count. */
function blankRow(fields: FieldSpec[], row: PageData): boolean {
  return fields.every((f) => f.kind === 'select' || !filled(row[f.name]))
}

function hasDetails(row: PageData): boolean {
  // "Cash" needs no details: choosing it is the information.
  if (row.kind === 'cash') return true
  const fields = METHOD_FIELDS[row.kind as MethodKind]
  return !fields || !blankRow(fields, row)
}

/**
 * Removes empty values and untouched rows. The editor puts the result back on screen before sending it,
 * so the row numbers in server errors match the rows the person sees.
 */
export function cleanData(fields: FieldSpec[], data: PageData): PageData {
  const out: PageData = {}
  for (const f of fields) {
    const v = data[f.name]
    let next: unknown = v
    if (f.kind === 'strings') next = (Array.isArray(v) ? v : []).filter(filled)
    else if (f.kind === 'gallery') next = Array.isArray(v) ? v : []
    else if (f.kind === 'group') next = rows(v).filter((r) => !blankRow(f.item, r)).map((r) => cleanData(f.item, r))
    else if (f.kind === 'methods')
      next = rows(v)
        .filter(hasDetails)
        .map((r) => ({ kind: r.kind, ...cleanData(METHOD_FIELDS[r.kind as MethodKind] ?? [], r) }))
    if (Array.isArray(next) ? next.length > 0 : filled(next)) out[f.name] = next
  }
  return out
}
```

**Behaviour:**
- `BuilderForm` renders the schema with `TextField` / `TextAreaField` / native `<select>`. Each list is a `<fieldset>` with its label as `<legend>`; every row has a "Remove" button named `pb.removeRow` ("Remove {what} {n}"); gallery and groups also have "Move up"/"Move down" buttons. "Add" is disabled at `max`. New rows: select fields preset to their first option; a new payment method starts from a "kind" select (`method.<kind>`).
- Input rules: `url`, `tel`, `email` are `dir="ltr"`; text and textarea `dir="auto"`; `maxLength` = `max`.
- Errors: show `valErr.<code>` at the exact path; an error on the list itself (`methods`) shows under its legend. After adding, removing or moving a row, clear the errors.
- Select option labels use `network.*` and `wallet.*` keys; networks use brand names, `network.website` is translated.
- `UploadField`: a labelled file input styled as a button. On choose: `checkFile` (messages `upload.badType`, `upload.tooBig`) → `uploadFile(accept, file)` → `onChange(id)`. While uploading show `upload.working` and report it through `onChange` only when done; the editor's Save button is disabled while any upload is running (pass `onBusy(delta: 1 | -1)` through `BuilderForm`). Shows a thumbnail (`/s-assets/u/<id>`) for images and an "Open file" link for PDFs, plus "Replace" and "Remove" (removes the reference only). API errors show next to the field via `errors.<code>`.
- Editor for hosted types: save runs `cleanData`, writes it to the draft, then sends `page: { data, theme }`. Error keys drop the `page.data.` prefix. Theme controls: accent colour input and a light/dark radio group.
- Expired plan: all hosted fields, theme, designer and Save are inside `<fieldset disabled>` with `edit.locked` explaining why; downloads stay usable. A `PLAN_LOCKED` response (the plan changed while editing) refetches `/me` so the banner appears.
- `PagePreview`: debounces `{type, data: cleanData(...), theme, hideFooter, locale}` by 500 ms; `useQuery({ queryKey: ['preview', json], placeholderData: keepPreviousData })` calls `POST /pages/preview` (the key makes a late response for old input harmless). Renders `<iframe title={t('preview.title')} sandbox="" srcDoc={html}>` in a phone-shaped 360×680 frame, with an English/Arabic toggle (default: app language). On error keep the last preview and show `preview.failed`. For `website_dynamic` show the destination text instead of a preview. Below 960 px the preview sits behind a "Show preview" button and is only fetched while open; from 960 px it is a sticky column.
- New keys: every `pb.*` label above in both languages, written in plain words; `pb.embedHint` must say where to find the link ("In Google Maps: Share → Embed a map → copy the address inside src").

- [ ] **Step 1: Failing tests.**

`builder/clean.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { cleanData } from './clean'
import { SCHEMAS } from './schema'

describe('cleanData', () => {
  it('drops untouched rows so the remaining rows keep matching the screen', () => {
    expect(cleanData(SCHEMAS.vcard, { name: 'Mona', company: '  ', phones: ['', 'bad', '  '], social: [{ network: 'facebook' }, { network: 'x', url: 'nope' }] }))
      .toEqual({ name: 'Mona', phones: ['bad'], social: [{ network: 'x', url: 'nope' }] })
  })

  it('keeps a cash method with no note, drops other empty methods, and removes fields of another kind', () => {
    expect(cleanData(SCHEMAS.payment, {
      businessName: 'Shop',
      methods: [{ kind: 'wallet', provider: 'vodafone' }, { kind: 'cash' }, { kind: 'wallet', provider: 'we', number: '010', address: 'old' }],
      branches: [{ name: '' }],
    })).toEqual({ businessName: 'Shop', methods: [{ kind: 'cash' }, { kind: 'wallet', provider: 'we', number: '010' }] })
  })

  it('ignores fields that are not in the schema', () => {
    expect(cleanData(SCHEMAS.website_dynamic, { url: 'https://a.com', extra: 1 })).toEqual({ url: 'https://a.com' })
  })
})
```

`builder/BuilderForm.test.tsx`: render `/app/new/vcard`; type a name; add three phones, leave the first and third blank, type `abc` in the second; mock `POST /api/codes` to answer `400 {fields: {'page.data.phones.0': 'invalid'}}`; click Save. Assert the request's `page.data.phones` is `['abc']`, exactly one phone input remains, it holds `abc`, has `aria-invalid="true"` and the description "Check this value.". Second test: expired user opening a hosted code sees disabled inputs and no enabled Save button, while "Download free" is enabled. Third test: choosing a `.txt` file in the PDF field shows "Choose a PDF file." and sends no request.

`editor/PagePreview.test.tsx` (use `vi.useFakeTimers({ shouldAdvanceTime: true })`): typing "Shop" into the business name sends **one** preview request after the pause, with `data.businessName === 'Shop'`; the iframe has `sandbox=""` and its `srcdoc` equals the returned HTML; a following `500` keeps the previous `srcdoc` and shows "The preview could not update.".

- [ ] **Step 2:** Run → fails. **Step 3:** Implement. **Step 4:** `npx vitest run && npm run build` → pass.

---

### Task 7: Scan counts, on/off and footer in the editor

**Files:** Create `app/editor/StatsPanel.tsx`, `app/editor/StatsPanel.test.tsx`; modify `Editor.tsx`, dictionaries, `app.css`.

**Behaviour (saved hosted codes only):**
- Shows the short link (`dir="ltr"`) with "Open page" (new tab) and "Copy link".
- The same on/off switch and confirmation as the dashboard (move the logic into `lib/useToggleCode.ts` and use it from `CodeRow` too). It stays usable on an expired plan.
- `StatsPanel({ id })`: `GET /codes/:id/stats`; shows `stats.total` ("{n} scans in total") and 30 bars, one per day, height relative to the busiest day (all zero → `stats.none`). The bars are `aria-hidden`; a visually hidden table lists date and count for the days with scans. Dates are UTC and the caption says so. Opening your own page counts as a scan; `stats.note` says so.
- "Hide 'Made with Scanvas'" checkbox: enabled only for `paid`; otherwise disabled with `edit.footerPaid`. Never cleared by saving as a non-paid user.

- [ ] **Step 1: Failing tests:** with days `[…28 zero days, {date:'2026-11-29',count:2}, {date:'2026-11-30',count:4}]` and total 9, assert "9 scans in total", the hidden table has exactly 2 body rows, and the last two bars have heights `50%` and `100%`; with all zeros assert "No scans in the last 30 days."; a trial user's footer checkbox is disabled, and saving a code with `hideFooter: true` as a trial user sends `hideFooter: true`.
- [ ] **Step 2:** Run → fails. **Step 3:** Implement. **Step 4:** `npx vitest run && npm run build` → pass.

---

### Task 8: From the generator to the dashboard

**Files:** Create `app/HandoffCard.tsx`, `generator/SaveCode.tsx`, `app/handoff.test.tsx`; modify `lib/handoff.ts`, `generator/EditableSwitch.tsx`, `generator/Generator.tsx`, `pages/auth/Signup.tsx` (only if it reads the handoff storage directly), `app/Dashboard.tsx`, dictionaries (remove `edit.soon`, `appPh.*`).

**Behaviour:**
- `lib/handoff.ts` keeps the same three functions but stores in `localStorage` as `{ ...handoff, savedAt }`, so it survives confirming the email in a new tab; entries older than 7 days are removed and return `null`.
- `EditableSwitch` becomes a button-like switch: turning it on saves the handoff and navigates to `/signup?next=hosted` (visitor) or `/app` (signed in).
- `HandoffCard` (top of the dashboard when `peekHandoff()` exists): shows the link, "Create editable code" and "Discard". Create: guard with a ref against a second submit → `prepareStyle(parseDesign(design))` → `POST /codes {type:'website_dynamic', name: <host of the link>, page:{data:{url: normaliseUrl(url)}}, style}` → only on success `takeHandoff()` → navigate to the new code. On failure keep the handoff and toast the error. Disabled with the reason for unverified, expired or quota-reached users.
- `SaveCode` (generator, signed-in only, under Downloads): "Save to my codes" → `prepareStyle` → `POST /codes {type, name: <type label>, content: toApiContent(type, content), style}` → navigate to `/app/codes/:id`. Disabled while there is nothing to encode. Server field errors are shown as one toast with the first translated message.

- [ ] **Step 1: Failing tests** (`app/handoff.test.tsx`): (a) a handoff saved, `sessionStorage.clear()`, then `peekHandoff()` still returns it; with `savedAt` 8 days old it returns `null`; (b) double-clicking "Create editable code" sends exactly one `POST /api/codes` with `page.data.url === 'https://a.com'`, then `peekHandoff()` is `null`; (c) a `403 EMAIL_NOT_VERIFIED` answer leaves `peekHandoff()` non-null and the card visible.
- [ ] **Step 2:** Run → fails. **Step 3:** Implement. **Step 4:** `npx vitest run && npm run build` → pass.

---

### Task 9: Settings

**Files:** Create `app/Settings.tsx`, `app/Settings.test.tsx`; modify `Header.tsx` (no change in link count: Settings is linked from the dashboard), dictionaries, `app.css`.

**Behaviour, four sections:**
- **Profile:** name (`PATCH /me {name}`, then `setUser`), email read-only.
- **Language:** the existing `LangSwitch` (it already saves to the account).
- **Saved styles:** list with a colour swatch, name and "Delete" (confirm, `DELETE /styles/:id`); empty → how to save one.
- **Your files:** `GET /uploads`; thumbnail or "PDF", size, date, "Delete" (confirm, `DELETE /uploads/:id`); total "{used} MB of 200 MB". `409 UPLOAD_IN_USE` shows `errors.UPLOAD_IN_USE` ("A page, code or saved style still uses this file. Remove it there first.") next to that file. If 200 files are listed (the server's limit) show `files.partial` instead of the total.

- [ ] **Step 1: Failing tests:** saving a new name sends `{name}` and updates the field from the response; deleting an in-use file keeps its row and shows the in-use sentence; cancelling the confirm sends no request.
- [ ] **Step 2:** Run → fails. **Step 3:** Implement. **Step 4:** `npx vitest run && npm run build` → pass.

---

### Task 10: Whole-product verification

- [ ] **Step 1:** `cd backend && npm run build && npm test && npm run test:int` and `cd frontend && npx vitest run && npm run build`. All pass; record the counts.
- [ ] **Step 2:** Run both apps against a throwaway database (`scanvas_dev` in the test container, `npm run db:migrate`, `npm run start:dev`, `npm run dev`; mark the test user verified with SQL if no SMTP is set). In a browser: create each of the six page types, upload a PDF and an image, check preview against the real `/s/<slug>` page, download a code with a logo as PNG, SVG and PDF, and confirm the downloaded PNG scans (decode it with a phone or a decoder).
- [ ] **Step 3:** Screenshot dashboard, editor (payment page), new-code picker and settings at 360 px and 1280 px, in English and Arabic. Fix: horizontal scroll, wrapped header links, unmirrored arrows, targets under 44 px, left-to-right values displayed reversed.
- [ ] **Step 4:** Keyboard pass: every action reachable, focus visible, focus lands on the first invalid field after a failed save.
- [ ] **Step 5:** Update `docs/STATUS.md` (progress table, test counts, anything deferred) and `README.md` if run steps changed.

---

## Spec coverage

| Spec item | Task |
|---|---|
| §4 `/app` list, filter, scan counts, create, edit, download, on/off | 4, 5, 7 |
| §4 `/app/codes/:id` builder with live phone preview and designer | 5, 6 |
| §4 `/app/settings` profile, language, saved styles | 9 |
| §2 plan limits, expired banner, upgrade contact, footer option | 1, 3, 4, 6, 7 |
| §3 saving static codes; "editable and trackable" switch | 5, 8 |
| §7 logo upload or pick from saved, saved styles, scan warning | 2, 5 (a saved logo is picked by applying the saved style that holds it) |
| §11 field errors, toasts, PLAN_LOCKED banner | 3, 5, 6 |
| `qr.download` recorded for saved codes | 5 |

**Not in this plan:** admin UI, admin disable flag, Google sign-in, Playwright test (Plan 5); the design finish review and `DESIGN.md`; the other Minor items in `docs/STATUS.md`.
