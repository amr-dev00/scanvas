# Scanvas Phase 1 · Plan 2 of 5 — Codes, Pages, Uploads and Hosted Pages

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Signed-in users can save static QR codes and create hosted codes (dynamic website, PDF, app store, business card, portfolio, payment page) with validated content, uploads and saved styles; visitors who scan a hosted code get a fast, safe, server-rendered mobile page (or a redirect), and every scan is counted once per visitor per 30 seconds without storing IP addresses.

**Architecture:** Five new Nest modules on top of Plan 1 (`uploads`, `scans`, `qr-codes`, `styles`, `public`) and one migration for the six new tables. Content rules are pure functions (`Checker` + per-type readers) that return a cleaned value and a field-error map, so they are unit-tested without a database. Hosted pages live outside the `/api` prefix and are rendered by TypeScript template functions built on an auto-escaping `html` tagged template; CSS lives in one file so a later design pass can restyle every page.

**Tech Stack:** NestJS 11 (Express 5, multer via `@nestjs/platform-express`), sequelize-typescript 2 on Postgres 16, `@nestjs/throttler` 6, Jest 29 + supertest. No new runtime dependencies; `@types/multer` as a dev dependency.

**Spec:** `docs/superpowers/specs/2026-11-29-scanvas-phase1-design.md` (§3 types, §5 data model, §6 scan flow, §9 security, §10 i18n, §11 errors, §12 testing)

## Plan series (phase 1)

| # | Plan | Delivers |
|---|---|---|
| 1 | Foundation, accounts, deployment (done) | API skeleton, auth, plans, activity, trial expiry, admin bootstrap, Docker/deploy |
| **2** | **Codes, pages, uploads, hosted pages (this plan)** | `qr_codes`, `pages`, `uploads`, `scans`, `saved_styles`, `abuse_reports`; CRUD + ownership + plan enforcement; `/s/:slug` server-rendered pages for all hosted types, `.vcf`, scan recording, abuse reports |
| 3 | Frontend: generator, designer, auth screens, i18n | Public generator for static types, `qr-code-styling` designer, downloads, contrast warning, login/signup/verify/reset, ar/en + RTL |
| 4 | Frontend: dashboard and page builders | My codes, per-type editors with live phone preview, saved styles, plan banners |
| 5 | Admin, Google sign-in, end-to-end test | Admin API + UI (overview, users, user timeline, actions, reports), Google OAuth, Playwright E2E |

## Global Constraints

- Node 22 LTS; NestJS 11 (Express 5); Sequelize 6 with sequelize-typescript; Postgres 16.
- All JSON API routes are under `/api`. Hosted pages are served at `/s/*` and static assets at `/s-assets/*`, outside the prefix.
- API error body is always `{ "error": { "code": string, "message": string, "fields"?: Record<string,string> } }`. Content problems are `400 VALIDATION_FAILED` with `fields` keyed by dotted path (`content.url`, `page.data.methods.0.number`, `style`).
- Table and column names are snake_case; primary keys are UUID v4.
- Slugs: 7 characters from `23456789abcdefghjkmnpqrstuvwxyz`, crypto-random, retried up to 5 times on a collision, never changed.
- URL fields accept only `http:`, `https:`, `tel:` and `mailto:` (some fields narrow this further, e.g. store links are `https:` only).
- Uploads: PDF, PNG, JPEG and WebP only, detected from the file's contents, never SVG. 10 MB per PDF, 3 MB per image. Stored at `UPLOADS_DIR/<user_id>/<uuid>.<ext>`, served with `X-Content-Type-Options: nosniff` and `Content-Disposition: inline`.
- Hosted page headers: `Cache-Control: public, max-age=60`, `Content-Security-Policy: default-src 'self'; img-src 'self' data:; frame-src https://www.google.com; script-src 'self'; style-src 'self' 'unsafe-inline'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- Never store IP addresses. Scans are recorded at most once per (slug, IP, 30 seconds) using the IP only in memory.
- Ownership is checked in the service layer; another user's code, style or upload is `404 NOT_FOUND`.
- Every user value in a template is escaped (the `html` tag escapes interpolations by default).
- Expired plans: hosted codes cannot be created or edited (`PLAN_LOCKED`), but can be switched off and deleted; static codes and saved styles work on every plan; hosted pages stay live.
- No commit steps: the user reviews and commits (SSH-signed) themselves.

## Review Focus

1. **Hostile content in a page** (`<script>`, `"><img onerror=…>`, `javascript:` links, an accent colour that tries to close the `<style>` tag) must render as inert text or be dropped, never run. → template unit test in Task 10, end-to-end check in Task 11.
2. **Page data that points at someone else's upload**, or a PDF slot that points at an image, must be refused with `VALIDATION_FAILED` and `unknown_upload` on that field. → test in Task 7.
3. **A trial that ends while the user has hosted codes**: editing hosted codes returns `PLAN_LOCKED`, but switching off, deleting, and static codes still work, and the public pages keep working. → tests in Task 7 and Task 11.
4. **Malformed ids and slugs** (`/api/codes/not-a-uuid`, an SQL-looking id, `/s/..%2F..`, a 300-character slug, a slug typed in capitals) must give 404 (capitals resolve to the code), never 500. → tests in Task 7 and Task 11.
5. **Many phones behind one carrier NAT address** (common on Egyptian mobile networks) scanning the same poster must all get the page, never a 429. → throttle test in Task 11.

---

## File structure (end state of this plan)

```
scanvas/
  .gitignore                                   + backend/test-uploads/
  backend/
    .env.test                                  + UPLOADS_DIR=test-uploads
    test/
      global-setup.ts                          clears test-uploads/ before the run
      utils/test-app.ts                        resetDb truncates the new tables
      utils/accounts.ts                        account(): signed-in agent with a chosen plan
      utils/fixtures.ts                        fake file bytes, uploadFile(), binary parser
      schema.int-spec.ts  uploads.int-spec.ts  codes.int-spec.ts  styles.int-spec.ts
      public-pages.int-spec.ts  throttle-public.int-spec.ts
    src/
      bootstrap.ts                             global prefix excludes s/* and s-assets/*
      app.module.ts                            + UploadsModule, ScansModule, QrCodesModule, StylesModule, PublicModule
      mail/templates.ts                        uses shared escapeHtml
      shared/html.ts (+spec)                   escapeHtml, SafeHtml, raw, html``
      shared/content/checker.ts (+spec)        isSafeUrl, isUuid, Checker/Scope field readers, Validated
      shared/content/patterns.ts               PHONE_RE, INTL_PHONE_RE, EMAIL_RE
      shared/content/style.ts (+spec)          validateStyle (object ≤ 8 KB)
      shared/database/migrations/20261129000002-codes-pages.js
      shared/database/models.registry.ts       + 6 models
      qr-codes/
        qr-types.ts  qr-code.entity.ts  slug.ts (+spec)
        content/static-content.ts (+spec)
        code-view.ts  dto/code.dto.ts  qr-codes.service.ts  qr-codes.controller.ts  qr-codes.module.ts
      pages/
        page.entity.ts  page.types.ts  page-data.ts (+spec)  theme.ts (+spec)
      uploads/
        upload.entity.ts  upload.types.ts  file-type.ts (+spec)  upload-view.ts
        dto/upload.dto.ts  uploads.service.ts  uploads.controller.ts  upload-files.controller.ts  uploads.module.ts
      styles/
        saved-style.entity.ts  dto/style.dto.ts  styles.service.ts  styles.controller.ts  styles.module.ts
      scans/
        scan.entity.ts  stats-days.ts (+spec)  scan-deduper.ts (+spec)
        scans.service.ts  scan-recorder.service.ts  scans.module.ts
      reports/abuse-report.entity.ts
      public/
        request-info.ts (+spec)  vcard.ts (+spec)  report-input.ts (+spec)  page-headers.ts
        i18n/messages.ts
        templates/styles.ts  templates/parts.ts  templates/layout.ts
        templates/hosted-pages.ts  templates/status-pages.ts  templates/templates.spec.ts
        assets/page-js.ts
        public-pages.service.ts  public-pages.controller.ts  assets.controller.ts  public.module.ts
```

## API added by this plan

| Method | Path | Body / query | Response |
|---|---|---|---|
| GET | `/api/codes` | `?type=` | `{ codes: CodeView[] }` newest first, with `scanCount` |
| POST | `/api/codes` | `{ type, name, content?, style?, page?: { data, theme? }, hideFooter? }` | `201 { code }` |
| GET | `/api/codes/:id` | | `{ code }` |
| PATCH | `/api/codes/:id` | `{ name?, content?, style?, page?: { data?, theme? }, hideFooter? }` | `{ code }` |
| DELETE | `/api/codes/:id` | | `204` |
| POST | `/api/codes/:id/toggle` | `{ active: boolean }` | `{ code }` |
| POST | `/api/codes/:id/downloaded` | `{ format?: 'png'\|'svg'\|'pdf' }` | `204` |
| GET | `/api/codes/:id/stats` | | `{ stats: { total, days: [{ date, count }] × 30 } }` |
| POST | `/api/uploads` | multipart `file` + `kind` (`pdf`\|`image`\|`logo`) | `201 { upload }` |
| GET | `/api/uploads` | `?kind=` | `{ uploads }` |
| GET/POST | `/api/styles` | `{ name, style }` | `{ styles }` / `201 { style }` |
| DELETE | `/api/styles/:id` | | `204` |
| GET | `/s/:slug` | `?lang=ar\|en` | 302 or HTML page; 404 / 410 / 500 pages |
| GET | `/s/:slug/contact.vcf` | | vCard 3.0 |
| GET/POST | `/s/:slug/report` | urlencoded `reason`, `details` | HTML form / thanks |
| GET | `/s-assets/page.js` | | copy-button script |
| GET | `/s-assets/u/:id` | | the uploaded file |

`CodeView` = `{ id, kind, type, name, slug, url, content, style, isActive, hideFooter, page: { data, theme } | null, scanCount, createdAt, updatedAt }`. For static codes `content` holds the content and `page` is `null`; for hosted codes `content` is `{}` and the page holds it. A PATCH that includes `page.data` replaces the whole page data.

## Test database

Same as Plan 1: Postgres on `localhost:5433` inside WSL Docker (`wsl -e docker start scanvas-test-pg`). `npm run test:int` migrates before running. Unit tests: `npx jest`.

---

### Task 1: Shared HTML escaping and the content checker

**Files:**
- Create: `backend/src/shared/html.ts`, `backend/src/shared/html.spec.ts`
- Create: `backend/src/shared/content/checker.ts`, `backend/src/shared/content/checker.spec.ts`
- Modify: `backend/src/mail/templates.ts` (import `escapeHtml` from `shared/html` instead of defining it)

**Interfaces:**
- Produces: `escapeHtml(value: string): string`; `class SafeHtml { value: string }`; `raw(value: string): SafeHtml`; tagged template `html\`...\`: SafeHtml` that escapes every interpolation except `SafeHtml`, joins arrays, and renders `null`/`undefined`/`false` as nothing.
- Produces: `type FieldErrors = Record<string,string>`; `type UrlScheme`; `ALL_SCHEMES`, `WEB_SCHEMES`; `isSafeUrl(value: unknown, schemes?): value is string`; `isUuid(value): value is string`; `isPlainObject(value): value is Record<string, unknown>`; `compact(obj)`; `interface UploadRef { path; id; expect: 'pdf'|'image' }`; `interface Validated<T> { value: T; errors: FieldErrors; uploads: UploadRef[] }`; `class Checker { errors; uploads; fail(path, code); scope(value, path, required = true): Scope | null; result(value): Validated }`; `class Scope { key(name); has(name); fail(name, code); str(name, {required?, max, pattern?}); url(name, {required?, schemes?, prefix?}); upload(name, expect, required?); bool(name); num(name, {min, max, required?}); oneOf(name, options, required?); list(name, {max, required?}); each(name, opts, read); strList(name, {max, item}); uploadList(name, expect, max) }`.
- Error codes written into `fields`: `required`, `invalid`, `too_long`, `invalid_url`, `too_many` (and later `too_large`, `unknown_upload`).

- [ ] **Step 1: Write the failing tests**

`backend/src/shared/html.spec.ts`:
```ts
import { escapeHtml, html, raw } from './html';

describe('html', () => {
  it('escapes every interpolated value', () => {
    const name = '<script>alert("x")</script>';
    const title = 'a" onmouseover="x';
    expect(html`<p title="${title}">${name}</p>`.value).toBe(
      '<p title="a&quot; onmouseover=&quot;x">&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</p>',
    );
  });

  it('keeps nested html, joins arrays and drops empty values', () => {
    const items = ['a', '<b>'].map((i) => html`<li>${i}</li>`);
    expect(html`<ul>${items}</ul>${null}${undefined}${false}${0}`.value).toBe('<ul><li>a</li><li>&lt;b&gt;</li></ul>0');
  });

  it('passes trusted markup through raw()', () => {
    expect(html`${raw('<br>')}`.value).toBe('<br>');
  });

  it('escapes the five special characters', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
  });
});
```

`backend/src/shared/content/checker.spec.ts`:
```ts
import { Checker, isSafeUrl, isUuid, WEB_SCHEMES } from './checker';

const UUID = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';

describe('isSafeUrl', () => {
  it.each(['https://example.com', 'http://example.com/a?b=1#c', 'tel:+201000000000', 'mailto:a@b.co', 'https://example.com/مرحبا'])(
    'accepts %s',
    (url) => expect(isSafeUrl(url)).toBe(true),
  );

  it.each([
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html,<b>x</b>',
    'vbscript:x',
    'file:///etc/passwd',
    '//evil.com',
    '/relative',
    'https://',
    ' https://example.com',
    'java\nscript:alert(1)',
    'https://user:pass@example.com',
    'https://exa mple.com',
    '',
  ])('rejects %j', (url) => expect(isSafeUrl(url)).toBe(false));

  it('rejects non-strings and very long urls', () => {
    expect(isSafeUrl(42)).toBe(false);
    expect(isSafeUrl(null)).toBe(false);
    expect(isSafeUrl(`https://example.com/${'a'.repeat(2048)}`)).toBe(false);
  });

  it('narrows schemes when asked', () => {
    expect(isSafeUrl('tel:+20100', WEB_SCHEMES)).toBe(false);
    expect(isSafeUrl('https://a.com', WEB_SCHEMES)).toBe(true);
  });
});

describe('isUuid', () => {
  it('accepts only canonical uuids', () => {
    expect(isUuid(UUID)).toBe(true);
    expect(isUuid('../../etc/passwd')).toBe(false);
    expect(isUuid(`${UUID}x`)).toBe(false);
  });
});

describe('Checker', () => {
  it('reads strings: trims, requires and caps the length', () => {
    const c = new Checker();
    const s = c.scope({ a: '  hi ', b: '   ', c: 'x'.repeat(6), d: 5 }, 'root')!;
    expect(s.str('a', { max: 5, required: true })).toBe('hi');
    expect(s.str('b', { max: 5, required: true })).toBeUndefined();
    expect(s.str('c', { max: 5 })).toBeUndefined();
    expect(s.str('d', { max: 5 })).toBeUndefined();
    expect(s.str('missing', { max: 5 })).toBeUndefined();
    expect(c.errors).toEqual({ 'root.b': 'required', 'root.c': 'too_long', 'root.d': 'invalid' });
  });

  it('checks urls with a prefix, lists, list items and uploads', () => {
    const c = new Checker();
    const s = c.scope(
      {
        u: 'javascript:alert(1)',
        e: ' https://www.google.com/maps/embed?pb=1 ',
        f: 'https://evil.com/maps/embed',
        list: [1, 2, 3],
        items: [{ x: 'ok' }, 'nope'],
        up: 'not-a-uuid',
        ok: UUID.toUpperCase(),
      },
      'r',
    )!;
    s.url('u');
    expect(s.url('e', { prefix: 'https://www.google.com/maps/embed' })).toBe('https://www.google.com/maps/embed?pb=1');
    s.url('f', { prefix: 'https://www.google.com/maps/embed' });
    expect(s.list('list', { max: 2 })).toEqual([]);
    expect(s.each('items', { max: 5 }, (it) => it.str('x', { max: 5, required: true }))).toEqual(['ok']);
    s.upload('up', 'image');
    expect(s.upload('ok', 'pdf')).toBe(UUID);
    expect(c.errors).toEqual({
      'r.u': 'invalid_url',
      'r.f': 'invalid_url',
      'r.list': 'too_many',
      'r.items.1': 'invalid',
      'r.up': 'invalid',
    });
    expect(c.uploads).toEqual([{ path: 'r.ok', id: UUID, expect: 'pdf' }]);
  });

  it('reads numbers, booleans, choices and string lists', () => {
    const c = new Checker();
    const s = c.scope({ n: 91, b: 'yes', o: 'WPA2', l: ['a', 7], e: [] }, 'r')!;
    expect(s.num('n', { min: -90, max: 90 })).toBeUndefined();
    expect(s.num('m', { min: 0, max: 1, required: true })).toBeUndefined();
    expect(s.bool('b')).toBeUndefined();
    expect(s.oneOf('o', ['WPA', 'WEP'] as const)).toBeUndefined();
    expect(s.strList('l', { max: 5, item: { max: 3 } })).toEqual(['a']);
    expect(s.list('e', { max: 3, required: true })).toEqual([]);
    expect(c.errors).toEqual({
      'r.n': 'invalid',
      'r.m': 'required',
      'r.b': 'invalid',
      'r.o': 'invalid',
      'r.l.1': 'invalid',
      'r.e': 'required',
    });
  });

  it('reports a root that is missing or not an object', () => {
    const c = new Checker();
    expect(c.scope('x', 'content')).toBeNull();
    expect(c.scope(undefined, 'page.data')).toBeNull();
    expect(c.scope([], 'page.theme')).toBeNull();
    expect(c.errors).toEqual({ content: 'invalid', 'page.data': 'required', 'page.theme': 'invalid' });
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd backend && npx jest src/shared`
Expected: FAIL with "Cannot find module './html'" and "Cannot find module './checker'".

- [ ] **Step 3: Implement**

`backend/src/shared/html.ts`:
```ts
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Markup that is already safe. Only `html` and `raw` create it. */
export class SafeHtml {
  constructor(readonly value: string) {}

  toString(): string {
    return this.value;
  }
}

/** Marks trusted, developer-written markup (never user input) as safe. */
export const raw = (value: string): SafeHtml => new SafeHtml(value);

export type HtmlValue = SafeHtml | string | number | boolean | null | undefined | HtmlValue[];

function render(value: HtmlValue): string {
  if (value === null || value === undefined || value === false) return '';
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  return escapeHtml(String(value));
}

/** Tagged template that escapes every interpolated value unless it is SafeHtml. */
export function html(strings: TemplateStringsArray, ...values: HtmlValue[]): SafeHtml {
  let out = strings[0];
  values.forEach((value, i) => {
    out += render(value) + strings[i + 1];
  });
  return new SafeHtml(out);
}
```

`backend/src/shared/content/checker.ts`:
```ts
export type FieldErrors = Record<string, string>;
export type UrlScheme = 'http:' | 'https:' | 'tel:' | 'mailto:';

export const ALL_SCHEMES: readonly UrlScheme[] = ['http:', 'https:', 'tel:', 'mailto:'];
export const WEB_SCHEMES: readonly UrlScheme[] = ['http:', 'https:'];
export const HTTPS_ONLY: readonly UrlScheme[] = ['https:'];
export const MAX_URL_LENGTH = 2048;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Whitespace and control characters: browsers silently drop some of them, which can hide a scheme.
const UNSAFE_CHARS = /[\s\u0000-\u001f\u007f-\u009f]/;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isSafeUrl(value: unknown, schemes: readonly UrlScheme[] = ALL_SCHEMES): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) return false;
  if (UNSAFE_CHARS.test(value)) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (!schemes.includes(url.protocol as UrlScheme)) return false;
  if (url.protocol === 'http:' || url.protocol === 'https:') {
    if (!url.hostname || url.username || url.password) return false;
  }
  return true;
}

/** Drops keys whose value is undefined, so stored JSON only holds what was given. */
export function compact<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

export type UploadExpect = 'pdf' | 'image';

export interface UploadRef {
  path: string;
  id: string;
  expect: UploadExpect;
}

export interface Validated<T = Record<string, unknown>> {
  value: T;
  errors: FieldErrors;
  uploads: UploadRef[];
}

export interface StrOptions {
  required?: boolean;
  max: number;
  pattern?: RegExp;
}

export interface UrlOptions {
  required?: boolean;
  schemes?: readonly UrlScheme[];
  prefix?: string;
}

export interface ListOptions {
  max: number;
  required?: boolean;
}

const isBlank = (v: unknown): boolean => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

/** Collects field errors (first error per path wins) and the uploads a value refers to. */
export class Checker {
  readonly errors: FieldErrors = {};
  readonly uploads: UploadRef[] = [];

  fail(path: string, code: string): void {
    if (!(path in this.errors)) this.errors[path] = code;
  }

  scope(value: unknown, path: string, required = true): Scope | null {
    if (value === undefined || value === null) {
      if (required) this.fail(path, 'required');
      return null;
    }
    if (!isPlainObject(value)) {
      this.fail(path, 'invalid');
      return null;
    }
    return new Scope(this, value, path);
  }

  result<T>(value: T): Validated<T> {
    return { value, errors: this.errors, uploads: this.uploads };
  }

  string(path: string, raw: unknown, opts: StrOptions): string | undefined {
    if (isBlank(raw)) return this.missing(path, opts.required);
    if (typeof raw !== 'string') return this.invalid(path);
    const value = raw.trim();
    if (value.length > opts.max) return this.invalid(path, 'too_long');
    if (opts.pattern && !opts.pattern.test(value)) return this.invalid(path);
    return value;
  }

  url(path: string, raw: unknown, opts: UrlOptions = {}): string | undefined {
    if (isBlank(raw)) return this.missing(path, opts.required);
    const value = typeof raw === 'string' ? raw.trim() : raw;
    if (!isSafeUrl(value, opts.schemes) || (opts.prefix && !value.startsWith(opts.prefix))) {
      return this.invalid(path, 'invalid_url');
    }
    return value;
  }

  upload(path: string, raw: unknown, expect: UploadExpect, required = false): string | undefined {
    if (isBlank(raw)) return this.missing(path, required);
    if (!isUuid(raw)) return this.invalid(path);
    const id = raw.toLowerCase();
    this.uploads.push({ path, id, expect });
    return id;
  }

  private missing(path: string, required?: boolean): undefined {
    if (required) this.fail(path, 'required');
    return undefined;
  }

  private invalid(path: string, code = 'invalid'): undefined {
    this.fail(path, code);
    return undefined;
  }
}

/** Reads the fields of one object; every error is reported at `<path>.<field>`. */
export class Scope {
  constructor(
    private readonly checker: Checker,
    private readonly src: Record<string, unknown>,
    readonly path: string,
  ) {}

  key(name: string): string {
    return `${this.path}.${name}`;
  }

  has(name: string): boolean {
    return !isBlank(this.src[name]);
  }

  fail(name: string, code: string): void {
    this.checker.fail(this.key(name), code);
  }

  str(name: string, opts: StrOptions): string | undefined {
    return this.checker.string(this.key(name), this.src[name], opts);
  }

  url(name: string, opts: UrlOptions = {}): string | undefined {
    return this.checker.url(this.key(name), this.src[name], opts);
  }

  upload(name: string, expect: UploadExpect, required = false): string | undefined {
    return this.checker.upload(this.key(name), this.src[name], expect, required);
  }

  bool(name: string): boolean | undefined {
    const v = this.src[name];
    if (v === undefined || v === null) return undefined;
    if (typeof v !== 'boolean') {
      this.fail(name, 'invalid');
      return undefined;
    }
    return v;
  }

  num(name: string, opts: { min: number; max: number; required?: boolean }): number | undefined {
    const v = this.src[name];
    if (isBlank(v)) {
      if (opts.required) this.fail(name, 'required');
      return undefined;
    }
    if (typeof v !== 'number' || !Number.isFinite(v) || v < opts.min || v > opts.max) {
      this.fail(name, 'invalid');
      return undefined;
    }
    return v;
  }

  oneOf<T extends string>(name: string, options: readonly T[], required = false): T | undefined {
    const v = this.src[name];
    if (isBlank(v)) {
      if (required) this.fail(name, 'required');
      return undefined;
    }
    if (typeof v !== 'string' || !options.includes(v as T)) {
      this.fail(name, 'invalid');
      return undefined;
    }
    return v as T;
  }

  list(name: string, opts: ListOptions): unknown[] {
    const v = this.src[name];
    if (v === undefined || v === null) {
      if (opts.required) this.fail(name, 'required');
      return [];
    }
    if (!Array.isArray(v)) {
      this.fail(name, 'invalid');
      return [];
    }
    if (v.length > opts.max) {
      this.fail(name, 'too_many');
      return [];
    }
    if (opts.required && v.length === 0) this.fail(name, 'required');
    return v;
  }

  /** Opens every element of a list as an object and maps it with `read`. */
  each<T>(name: string, opts: ListOptions, read: (item: Scope) => T | null | undefined): T[] {
    const out: T[] = [];
    this.list(name, opts).forEach((raw, i) => {
      const item = this.checker.scope(raw, `${this.key(name)}.${i}`);
      const value = item ? read(item) : undefined;
      if (value !== null && value !== undefined) out.push(value);
    });
    return out;
  }

  strList(name: string, opts: { max: number; item: StrOptions }): string[] {
    const out: string[] = [];
    this.list(name, { max: opts.max }).forEach((raw, i) => {
      const value = this.checker.string(`${this.key(name)}.${i}`, raw, { ...opts.item, required: true });
      if (value !== undefined) out.push(value);
    });
    return out;
  }

  uploadList(name: string, expect: UploadExpect, max: number): string[] {
    const out: string[] = [];
    this.list(name, { max }).forEach((raw, i) => {
      const id = this.checker.upload(`${this.key(name)}.${i}`, raw, expect, true);
      if (id !== undefined) out.push(id);
    });
    return out;
  }
}
```

`backend/src/mail/templates.ts`:
```ts
import { escapeHtml } from '../shared/html';
import type { Locale } from '../users/user.types';
import type { MailMessage } from './mail.service';

type Content = Omit<MailMessage, 'to'>;

const COPY = {
  verify: {
    en: { subject: 'Confirm your Scanvas email', hello: 'Hi', body: 'Confirm your email to start your 14-day trial.', cta: 'Confirm email', note: 'This link expires in 24 hours.' },
    ar: { subject: 'أكّد بريدك على Scanvas', hello: 'أهلاً', body: 'أكّد بريدك الإلكتروني لتبدأ تجربتك المجانية لمدة 14 يوم.', cta: 'تأكيد البريد', note: 'الرابط صالح لمدة 24 ساعة.' },
  },
  reset: {
    en: { subject: 'Reset your Scanvas password', hello: 'Hi', body: 'Someone asked to reset your password. If it was you, use the link below.', cta: 'Reset password', note: 'This link expires in 1 hour. If you did not ask for this, ignore this email.' },
    ar: { subject: 'إعادة تعيين كلمة المرور على Scanvas', hello: 'أهلاً', body: 'وصلنا طلب لإعادة تعيين كلمة المرور. لو الطلب منك استخدم الرابط ده.', cta: 'إعادة تعيين كلمة المرور', note: 'الرابط صالح لمدة ساعة. لو مطلبتش ده تجاهل الرسالة.' },
  },
} as const;

function render(kind: keyof typeof COPY, locale: Locale, name: string, link: string): Content {
  const c = COPY[kind][locale] ?? COPY[kind].en;
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const text = `${c.hello} ${name},\n\n${c.body}\n\n${link}\n\n${c.note}\n\nScanvas`;
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><body style="font-family:Arial,sans-serif;color:#111;line-height:1.6">
<p>${c.hello} ${escapeHtml(name)},</p>
<p>${c.body}</p>
<p><a href="${link}" style="display:inline-block;background:#111;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${c.cta}</a></p>
<p style="color:#555;font-size:13px">${c.note}</p>
<p style="color:#555;font-size:13px">Scanvas</p>
</body></html>`;
  return { subject: c.subject, text, html };
}

export const verifyEmailMessage = (locale: Locale, name: string, link: string) => render('verify', locale, name, link);
export const resetPasswordMessage = (locale: Locale, name: string, link: string) => render('reset', locale, name, link);
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd backend && npx jest`
Expected: PASS, including the existing `mail/templates.spec.ts`.

---

### Task 2: Schema for codes, pages, uploads, styles, scans and reports

**Files:**
- Create: `backend/src/shared/database/migrations/20261129000002-codes-pages.js`
- Create: `backend/src/qr-codes/qr-types.ts`, `backend/src/qr-codes/qr-code.entity.ts`
- Create: `backend/src/pages/page.types.ts`, `backend/src/pages/page.entity.ts`
- Create: `backend/src/uploads/upload.types.ts`, `backend/src/uploads/upload.entity.ts`
- Create: `backend/src/styles/saved-style.entity.ts`, `backend/src/scans/scan.entity.ts`, `backend/src/reports/abuse-report.entity.ts`
- Modify: `backend/src/shared/database/models.registry.ts`, `backend/test/utils/test-app.ts` (resetDb), `backend/.env.test` (UPLOADS_DIR), `.gitignore`
- Test: `backend/test/schema.int-spec.ts`

**Interfaces:**
- Produces: `STATIC_TYPES`, `HOSTED_TYPES`, `QR_TYPES`, types `StaticType`, `HostedType`, `QrType`, `QrKind`, `isHostedType(t)`, `kindOf(t): QrKind`.
- Produces models: `QrCode { id, userId, owner?: User, kind, type, name, slug: string|null, content, style, isActive, hideFooter, page?: Page|null, createdAt, updatedAt }`; `Page { id, qrCodeId, type, data, theme: Theme }`; `Upload { id, userId, kind, path, mime, sizeBytes, createdAt }`; `SavedStyle { id, userId, name, style, createdAt }`; `Scan { id, qrCodeId, scannedAt, device, country, referrer }`; `AbuseReport { id, qrCodeId, reason, details, status, createdAt }`.
- Produces: `Theme { accent: string; mode: 'light'|'dark' }`, `THEME_MODES`, `HEX_COLOR_RE`, `DEFAULT_THEME = { accent: '#2563eb', mode: 'light' }`; `UPLOAD_KINDS`, `UploadKind`; `Device = 'ios'|'android'|'desktop'|'other'`; `REPORT_REASONS = ['phishing','scam','malware','illegal','other']`, `ReportReason`, `ReportStatus`.
- Associations: `QrCode` belongsTo `User` as `owner` and hasOne `Page` as `page`. Deleting a code cascades to its page, scans and reports; deleting a user cascades to codes, uploads and styles.

- [ ] **Step 1: Write the failing test**

`backend/test/schema.int-spec.ts`:
```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd backend && npm run test:int -- schema`
Expected: FAIL with "Cannot find module '../src/pages/page.entity'".

- [ ] **Step 3: Migration**

`backend/src/shared/database/migrations/20261129000002-codes-pages.js`:
```js
'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { DataTypes } = Sequelize;
    const timestamps = {
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    };
    const fk = (model) => ({
      type: DataTypes.UUID,
      allowNull: false,
      references: { model, key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    });

    await queryInterface.createTable('qr_codes', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: fk('users'),
      kind: { type: DataTypes.STRING(10), allowNull: false },
      type: { type: DataTypes.STRING(20), allowNull: false },
      name: { type: DataTypes.STRING(120), allowNull: false },
      slug: { type: DataTypes.STRING(16), allowNull: true, unique: true },
      content: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      style: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      hide_footer: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      ...timestamps,
    });
    await queryInterface.addIndex('qr_codes', ['user_id']);

    await queryInterface.createTable('pages', {
      id: { type: DataTypes.UUID, primaryKey: true },
      qr_code_id: { ...fk('qr_codes'), unique: true },
      type: { type: DataTypes.STRING(20), allowNull: false },
      data: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      theme: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      ...timestamps,
    });

    await queryInterface.createTable('uploads', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: fk('users'),
      kind: { type: DataTypes.STRING(10), allowNull: false },
      path: { type: DataTypes.STRING(255), allowNull: false },
      mime: { type: DataTypes.STRING(50), allowNull: false },
      size_bytes: { type: DataTypes.INTEGER, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('uploads', ['user_id']);

    await queryInterface.createTable('saved_styles', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: fk('users'),
      name: { type: DataTypes.STRING(60), allowNull: false },
      style: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      ...timestamps,
    });
    await queryInterface.addIndex('saved_styles', ['user_id']);

    await queryInterface.createTable('scans', {
      id: { type: DataTypes.UUID, primaryKey: true },
      qr_code_id: fk('qr_codes'),
      scanned_at: { type: DataTypes.DATE, allowNull: false },
      device: { type: DataTypes.STRING(10), allowNull: false },
      country: { type: DataTypes.STRING(2), allowNull: true },
      referrer: { type: DataTypes.STRING(500), allowNull: true },
    });
    await queryInterface.addIndex('scans', ['qr_code_id', 'scanned_at']);

    await queryInterface.createTable('abuse_reports', {
      id: { type: DataTypes.UUID, primaryKey: true },
      qr_code_id: fk('qr_codes'),
      reason: { type: DataTypes.STRING(20), allowNull: false },
      details: { type: DataTypes.STRING(1000), allowNull: true },
      status: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'open' },
      ...timestamps,
    });
    await queryInterface.addIndex('abuse_reports', ['status', 'created_at']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('abuse_reports');
    await queryInterface.dropTable('scans');
    await queryInterface.dropTable('saved_styles');
    await queryInterface.dropTable('uploads');
    await queryInterface.dropTable('pages');
    await queryInterface.dropTable('qr_codes');
  },
};
```

- [ ] **Step 4: Types and entities**

`backend/src/qr-codes/qr-types.ts`:
```ts
export const STATIC_TYPES = ['website', 'text', 'wifi', 'email', 'sms', 'whatsapp', 'location'] as const;
export const HOSTED_TYPES = ['website_dynamic', 'pdf', 'app_store', 'vcard', 'portfolio', 'payment'] as const;

export type StaticType = (typeof STATIC_TYPES)[number];
export type HostedType = (typeof HOSTED_TYPES)[number];
export type QrType = StaticType | HostedType;
export type QrKind = 'static' | 'hosted';

export const QR_TYPES: readonly QrType[] = [...STATIC_TYPES, ...HOSTED_TYPES];

export const isHostedType = (type: string): type is HostedType => (HOSTED_TYPES as readonly string[]).includes(type);
export const kindOf = (type: QrType): QrKind => (isHostedType(type) ? 'hosted' : 'static');
```

`backend/src/pages/page.types.ts`:
```ts
export type ThemeMode = 'light' | 'dark';
export const THEME_MODES: readonly ThemeMode[] = ['light', 'dark'];

export interface Theme {
  accent: string;
  mode: ThemeMode;
}

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
export const DEFAULT_THEME: Theme = { accent: '#2563eb', mode: 'light' };
```

`backend/src/qr-codes/qr-code.entity.ts`:
```ts
import { BelongsTo, Column, DataType, Default, ForeignKey, HasOne, Model, PrimaryKey, Table } from 'sequelize-typescript';
import { Page } from '../pages/page.entity';
import { User } from '../users/user.entity';
import type { QrKind, QrType } from './qr-types';

@Table({ tableName: 'qr_codes', underscored: true })
export class QrCode extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  declare userId: string;

  @BelongsTo(() => User, 'userId')
  declare owner?: User;

  @Column({ type: DataType.STRING(10), allowNull: false })
  declare kind: QrKind;

  @Column({ type: DataType.STRING(20), allowNull: false })
  declare type: QrType;

  @Column({ type: DataType.STRING(120), allowNull: false })
  declare name: string;

  @Column({ type: DataType.STRING(16), allowNull: true, unique: true })
  declare slug: string | null;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare content: Record<string, unknown>;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare style: Record<string, unknown>;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isActive: boolean;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare hideFooter: boolean;

  @HasOne(() => Page, 'qrCodeId')
  declare page?: Page | null;

  declare createdAt: Date;
  declare updatedAt: Date;
}
```

`backend/src/pages/page.entity.ts`:
```ts
import { Column, DataType, Default, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript';
import { QrCode } from '../qr-codes/qr-code.entity';
import type { HostedType } from '../qr-codes/qr-types';
import type { Theme } from './page.types';

@Table({ tableName: 'pages', underscored: true })
export class Page extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @ForeignKey(() => QrCode)
  @Column({ type: DataType.UUID, allowNull: false, unique: true })
  declare qrCodeId: string;

  @Column({ type: DataType.STRING(20), allowNull: false })
  declare type: HostedType;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare data: Record<string, unknown>;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare theme: Theme;

  declare createdAt: Date;
  declare updatedAt: Date;
}
```

`backend/src/uploads/upload.types.ts`:
```ts
export const UPLOAD_KINDS = ['pdf', 'image', 'logo'] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];
```

`backend/src/uploads/upload.entity.ts`:
```ts
import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';
import type { UploadKind } from './upload.types';

@Table({ tableName: 'uploads', underscored: true, updatedAt: false })
export class Upload extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare userId: string;

  @Column({ type: DataType.STRING(10), allowNull: false })
  declare kind: UploadKind;

  /** Relative to UPLOADS_DIR: `<user_id>/<id>.<ext>`. */
  @Column({ type: DataType.STRING(255), allowNull: false })
  declare path: string;

  @Column({ type: DataType.STRING(50), allowNull: false })
  declare mime: string;

  @Column({ type: DataType.INTEGER, allowNull: false })
  declare sizeBytes: number;

  declare createdAt: Date;
}
```

`backend/src/styles/saved-style.entity.ts`:
```ts
import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

@Table({ tableName: 'saved_styles', underscored: true })
export class SavedStyle extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare userId: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  declare name: string;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare style: Record<string, unknown>;

  declare createdAt: Date;
  declare updatedAt: Date;
}
```

`backend/src/scans/scan.entity.ts`:
```ts
import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

export type Device = 'ios' | 'android' | 'desktop' | 'other';

/** One row per counted scan. IP addresses are never stored. */
@Table({ tableName: 'scans', underscored: true, timestamps: false })
export class Scan extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare qrCodeId: string;

  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, allowNull: false })
  declare scannedAt: Date;

  @Column({ type: DataType.STRING(10), allowNull: false })
  declare device: Device;

  @Column({ type: DataType.STRING(2), allowNull: true })
  declare country: string | null;

  @Column({ type: DataType.STRING(500), allowNull: true })
  declare referrer: string | null;
}
```

`backend/src/reports/abuse-report.entity.ts`:
```ts
import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

export const REPORT_REASONS = ['phishing', 'scam', 'malware', 'illegal', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportStatus = 'open' | 'dismissed' | 'actioned';

@Table({ tableName: 'abuse_reports', underscored: true })
export class AbuseReport extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare qrCodeId: string;

  @Column({ type: DataType.STRING(20), allowNull: false })
  declare reason: ReportReason;

  @Column({ type: DataType.STRING(1000), allowNull: true })
  declare details: string | null;

  @Default('open')
  @Column({ type: DataType.STRING(10), allowNull: false })
  declare status: ReportStatus;

  declare createdAt: Date;
  declare updatedAt: Date;
}
```

- [ ] **Step 5: Register models, reset the new tables, configure uploads for tests**

`backend/src/shared/database/models.registry.ts`:
```ts
import { ActivityEvent } from '../../activity/activity-event.entity';
import { EmailToken } from '../../auth/entities/email-token.entity';
import { RefreshToken } from '../../auth/entities/refresh-token.entity';
import { Page } from '../../pages/page.entity';
import { QrCode } from '../../qr-codes/qr-code.entity';
import { AbuseReport } from '../../reports/abuse-report.entity';
import { Scan } from '../../scans/scan.entity';
import { SavedStyle } from '../../styles/saved-style.entity';
import { Upload } from '../../uploads/upload.entity';
import { User } from '../../users/user.entity';

export const sequelizeModels = [User, ActivityEvent, RefreshToken, EmailToken, QrCode, Page, Upload, SavedStyle, Scan, AbuseReport];
```

`backend/test/utils/test-app.ts`:
```ts
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Sequelize } from 'sequelize-typescript';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { MailService } from '../../src/mail/mail.service';
import { FakeMailService } from './fake-mail';

export interface TestContext {
  app: NestExpressApplication;
  mail: FakeMailService;
  sequelize: Sequelize;
  http: () => ReturnType<typeof request.agent>;
  close(): Promise<void>;
}

export async function createTestApp(): Promise<TestContext> {
  const mail = new FakeMailService();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailService)
    .useValue(mail)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  await app.init();
  const sequelize = app.get(Sequelize);
  return {
    app,
    mail,
    sequelize,
    http: () => request.agent(app.getHttpServer()),
    close: () => app.close(),
  };
}

export async function resetDb(sequelize: Sequelize): Promise<void> {
  await sequelize.query(
    'TRUNCATE users, refresh_tokens, email_tokens, activity_events, qr_codes, pages, uploads, saved_styles, scans, abuse_reports RESTART IDENTITY CASCADE',
  );
}
```

`backend/.env.test`:
```
NODE_ENV=test
DB_HOST=localhost
DB_PORT=5433
DB_USER=postgres
DB_PASSWORD=postgres
DB_DATABASE=scanvas_test
DB_SCHEMA=public
JWT_ACCESS_SECRET=test-access-secret-0123456789abcdef0123456789
PUBLIC_BASE_URL=http://localhost:3000
THROTTLE_DISABLED=true
TRIAL_DAYS=14
TRIAL_HOSTED_QUOTA=10
UPGRADE_CONTACT=https://wa.me/200000000000
UPLOADS_DIR=test-uploads
```

`.gitignore`:
```
node_modules/
dist/
public/
.env
*.log
coverage/
frontend/node_modules/
frontend/dist/
backend/uploads/
backend/test-uploads/
.superpowers/
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `cd backend && npm run test:int`
Expected: PASS (schema tests plus all Plan 1 tests; the migration runs in global setup).

---

### Task 3: Slug generation with collision retry

**Files:**
- Create: `backend/src/qr-codes/slug.ts`
- Test: `backend/src/qr-codes/slug.spec.ts`

**Interfaces:**
- Produces: `SLUG_ALPHABET`, `SLUG_LENGTH = 7`, `SLUG_ATTEMPTS = 5`, `SLUG_RE`; `randomSlug(): string`; `isSlugCollision(err: unknown): boolean` (a `UniqueConstraintError` on `slug`); `withUniqueSlug<T>(attempt: (slug) => Promise<T>, isCollision = isSlugCollision, generate = randomSlug): Promise<T>` which throws `AppError('SLUG_EXHAUSTED', 500)` after 5 collisions.
- Each attempt must run in its own transaction (a failed insert aborts a Postgres transaction).

- [ ] **Step 1: Write the failing test**

`backend/src/qr-codes/slug.spec.ts`:
```ts
import { UniqueConstraintError } from 'sequelize';
import { isSlugCollision, randomSlug, SLUG_ALPHABET, SLUG_RE, withUniqueSlug } from './slug';

const collision = () => new UniqueConstraintError({ fields: { slug: 'taken' } });

describe('slugs', () => {
  it('are 7 characters from the lookalike-free alphabet', () => {
    for (let i = 0; i < 500; i++) expect(randomSlug()).toMatch(SLUG_RE);
    expect(SLUG_ALPHABET).toBe('23456789abcdefghjkmnpqrstuvwxyz');
    for (const ch of '01ilo') expect(SLUG_ALPHABET).not.toContain(ch);
    expect(SLUG_RE.test('abc1234')).toBe(false);
    expect(SLUG_RE.test('ABCDEFG')).toBe(false);
  });

  it('are random', () => {
    expect(new Set(Array.from({ length: 200 }, randomSlug)).size).toBe(200);
  });

  it('retries a collision and returns the first free slug', async () => {
    const generate = jest.fn().mockReturnValueOnce('aaaaaaa').mockReturnValueOnce('bbbbbbb');
    const tried: string[] = [];
    const result = await withUniqueSlug(
      async (slug) => {
        tried.push(slug);
        if (slug === 'aaaaaaa') throw collision();
        return slug;
      },
      isSlugCollision,
      generate,
    );
    expect(result).toBe('bbbbbbb');
    expect(tried).toEqual(['aaaaaaa', 'bbbbbbb']);
  });

  it('gives up after 5 collisions with SLUG_EXHAUSTED', async () => {
    const attempt = jest.fn().mockRejectedValue(collision());
    await expect(withUniqueSlug(attempt)).rejects.toMatchObject({ code: 'SLUG_EXHAUSTED' });
    expect(attempt).toHaveBeenCalledTimes(5);
  });

  it('rethrows any other error at once', async () => {
    const attempt = jest.fn().mockRejectedValue(new Error('db down'));
    await expect(withUniqueSlug(attempt)).rejects.toThrow('db down');
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('recognises a unique error on the slug column only', () => {
    expect(isSlugCollision(collision())).toBe(true);
    expect(isSlugCollision(new UniqueConstraintError({ fields: { email: 'x' } }))).toBe(false);
    expect(isSlugCollision(new Error('x'))).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd backend && npx jest src/qr-codes/slug`
Expected: FAIL with "Cannot find module './slug'".

- [ ] **Step 3: Implement**

`backend/src/qr-codes/slug.ts`:
```ts
import { randomInt } from 'crypto';
import { UniqueConstraintError } from 'sequelize';
import { AppError } from '../shared/errors/app-error';

/** No 0/o, 1/i/l: easy to read aloud and to type from a printed poster. */
export const SLUG_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
export const SLUG_LENGTH = 7;
export const SLUG_ATTEMPTS = 5;
export const SLUG_RE = new RegExp(`^[${SLUG_ALPHABET}]{${SLUG_LENGTH}}$`);

export function randomSlug(): string {
  let slug = '';
  for (let i = 0; i < SLUG_LENGTH; i++) slug += SLUG_ALPHABET[randomInt(SLUG_ALPHABET.length)];
  return slug;
}

export function isSlugCollision(err: unknown): boolean {
  return err instanceof UniqueConstraintError && Object.prototype.hasOwnProperty.call(err.fields ?? {}, 'slug');
}

/** Runs `attempt` with fresh slugs until one is free. Each attempt must use its own transaction. */
export async function withUniqueSlug<T>(
  attempt: (slug: string) => Promise<T>,
  isCollision: (err: unknown) => boolean = isSlugCollision,
  generate: () => string = randomSlug,
): Promise<T> {
  for (let i = 0; i < SLUG_ATTEMPTS; i++) {
    try {
      return await attempt(generate());
    } catch (err) {
      if (!isCollision(err)) throw err;
    }
  }
  throw new AppError('SLUG_EXHAUSTED', 500, 'Could not create a short link. Please try again');
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd backend && npx jest src/qr-codes/slug`
Expected: PASS.

---

### Task 4: Static content validation

**Files:**
- Create: `backend/src/shared/content/patterns.ts`
- Create: `backend/src/qr-codes/content/static-content.ts`
- Test: `backend/src/qr-codes/content/static-content.spec.ts`

**Interfaces:**
- Consumes: `Checker`, `Scope`, `compact`, `Validated`, `WEB_SCHEMES` (Task 1); `StaticType` (Task 2).
- Produces: `PHONE_RE`, `INTL_PHONE_RE`, `EMAIL_RE`; `WIFI_SECURITY = ['WPA','WEP','none']`; `TEXT_MAX = 500`; `validateStaticContent(type: StaticType, input: unknown): Validated` with errors under `content.*` and a cleaned value holding only known keys.
- Content shapes: website `{ url }`; text `{ text }`; wifi `{ ssid, password?, security, hidden }`; email `{ to, subject?, body? }`; sms `{ phone, message? }`; whatsapp `{ phone, message? }` (phone in international digits); location `{ lat, lng }` and/or `{ mapsUrl }`.

- [ ] **Step 1: Write the failing test**

`backend/src/qr-codes/content/static-content.spec.ts`:
```ts
import type { StaticType } from '../qr-types';
import { validateStaticContent } from './static-content';

const ok = (type: StaticType, content: unknown) => {
  const result = validateStaticContent(type, content);
  expect(result.errors).toEqual({});
  return result.value;
};
const errors = (type: StaticType, content: unknown) => validateStaticContent(type, content).errors;

describe('static content', () => {
  it('website needs an http(s) url', () => {
    expect(ok('website', { url: ' https://example.com ' })).toEqual({ url: 'https://example.com' });
    expect(errors('website', { url: 'javascript:alert(1)' })).toEqual({ 'content.url': 'invalid_url' });
    expect(errors('website', { url: 'mailto:a@b.co' })).toEqual({ 'content.url': 'invalid_url' });
    expect(errors('website', {})).toEqual({ 'content.url': 'required' });
  });

  it('text allows up to 500 characters, in any language', () => {
    expect(ok('text', { text: 'x'.repeat(500) })).toEqual({ text: 'x'.repeat(500) });
    expect(ok('text', { text: 'مرحبا بكم' })).toEqual({ text: 'مرحبا بكم' });
    expect(errors('text', { text: 'x'.repeat(501) })).toEqual({ 'content.text': 'too_long' });
  });

  it('wifi needs a network name, a known security and a password unless the network is open', () => {
    expect(ok('wifi', { ssid: 'Cafe', password: 'secret12', security: 'WPA' })).toEqual({
      ssid: 'Cafe', password: 'secret12', security: 'WPA', hidden: false,
    });
    expect(ok('wifi', { ssid: 'Open', password: 'ignored', security: 'none', hidden: true })).toEqual({
      ssid: 'Open', security: 'none', hidden: true,
    });
    expect(errors('wifi', { ssid: '', security: 'WPA2' })).toEqual({ 'content.ssid': 'required', 'content.security': 'invalid' });
    expect(errors('wifi', { ssid: 'A', security: 'WEP' })).toEqual({ 'content.password': 'required' });
    expect(errors('wifi', { ssid: 'A', security: 'none', hidden: 'yes' })).toEqual({ 'content.hidden': 'invalid' });
  });

  it('email needs a valid address', () => {
    expect(ok('email', { to: 'a@b.co', subject: 'Hi', body: 'Hello' })).toEqual({ to: 'a@b.co', subject: 'Hi', body: 'Hello' });
    expect(errors('email', { to: 'nope' })).toEqual({ 'content.to': 'invalid' });
  });

  it('sms takes a phone number; whatsapp needs international digits', () => {
    expect(ok('sms', { phone: '+20 100 123 4567', message: 'Hi' })).toEqual({ phone: '+20 100 123 4567', message: 'Hi' });
    expect(errors('sms', { phone: 'call me' })).toEqual({ 'content.phone': 'invalid' });
    expect(ok('whatsapp', { phone: '201001234567' })).toEqual({ phone: '201001234567' });
    expect(errors('whatsapp', { phone: '+20 100' })).toEqual({ 'content.phone': 'invalid' });
  });

  it('location takes coordinates or a maps link', () => {
    expect(ok('location', { lat: 30.04, lng: 31.23 })).toEqual({ lat: 30.04, lng: 31.23 });
    expect(ok('location', { mapsUrl: 'https://maps.app.goo.gl/abc' })).toEqual({ mapsUrl: 'https://maps.app.goo.gl/abc' });
    expect(errors('location', { lat: 91 })).toEqual({ 'content.lat': 'invalid', 'content.lng': 'required' });
    expect(errors('location', { mapsUrl: 'javascript:x' })).toEqual({ 'content.mapsUrl': 'invalid_url' });
  });

  it('drops unknown keys and rejects a missing or non-object content', () => {
    expect(ok('text', { text: 'a', extra: 'x', constructor: 'y' })).toEqual({ text: 'a' });
    expect(errors('text', 'hello')).toEqual({ content: 'invalid' });
    expect(errors('text', undefined)).toEqual({ content: 'required' });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd backend && npx jest src/qr-codes/content`
Expected: FAIL with "Cannot find module './static-content'".

- [ ] **Step 3: Implement**

`backend/src/shared/content/patterns.ts`:
```ts
/** A phone number as people type it: digits, spaces, dashes and brackets, optional leading +. */
export const PHONE_RE = /^\+?[0-9][0-9 ()-]{2,30}$/;
/** International format without spaces (E.164 digits), as wa.me links need. */
export const INTL_PHONE_RE = /^\+?[1-9][0-9]{6,14}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
```

`backend/src/qr-codes/content/static-content.ts`:
```ts
import { Checker, compact, Scope, Validated, WEB_SCHEMES } from '../../shared/content/checker';
import { EMAIL_RE, INTL_PHONE_RE, PHONE_RE } from '../../shared/content/patterns';
import type { StaticType } from '../qr-types';

export const WIFI_SECURITY = ['WPA', 'WEP', 'none'] as const;
export const TEXT_MAX = 500;

type Reader = (s: Scope) => Record<string, unknown>;

const READERS: Record<StaticType, Reader> = {
  website: (s) => ({ url: s.url('url', { required: true, schemes: WEB_SCHEMES }) }),

  text: (s) => ({ text: s.str('text', { required: true, max: TEXT_MAX }) }),

  wifi: (s) => {
    const ssid = s.str('ssid', { required: true, max: 32 });
    const security = s.oneOf('security', WIFI_SECURITY, true);
    const needsPassword = security === 'WPA' || security === 'WEP';
    return {
      ssid,
      password: security === 'none' ? undefined : s.str('password', { required: needsPassword, max: 63 }),
      security,
      hidden: s.bool('hidden') ?? false,
    };
  },

  email: (s) => ({
    to: s.str('to', { required: true, max: 320, pattern: EMAIL_RE }),
    subject: s.str('subject', { max: 200 }),
    body: s.str('body', { max: 2000 }),
  }),

  sms: (s) => ({
    phone: s.str('phone', { required: true, max: 32, pattern: PHONE_RE }),
    message: s.str('message', { max: TEXT_MAX }),
  }),

  whatsapp: (s) => ({
    phone: s.str('phone', { required: true, max: 16, pattern: INTL_PHONE_RE }),
    message: s.str('message', { max: TEXT_MAX }),
  }),

  location: (s) => {
    const needsCoordinates = !s.has('mapsUrl');
    return {
      lat: s.num('lat', { min: -90, max: 90, required: needsCoordinates }),
      lng: s.num('lng', { min: -180, max: 180, required: needsCoordinates }),
      mapsUrl: s.url('mapsUrl', { schemes: WEB_SCHEMES }),
    };
  },
};

export function validateStaticContent(type: StaticType, input: unknown): Validated {
  const checker = new Checker();
  const scope = checker.scope(input, 'content');
  return checker.result(scope ? compact(READERS[type](scope)) : {});
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd backend && npx jest src/qr-codes/content`
Expected: PASS.

---

### Task 5: Page data, theme and style validation

**Files:**
- Create: `backend/src/pages/page-data.ts`, `backend/src/pages/theme.ts`, `backend/src/shared/content/style.ts`
- Test: `backend/src/pages/page-data.spec.ts`, `backend/src/pages/theme.spec.ts`, `backend/src/shared/content/style.spec.ts`

**Interfaces:**
- Consumes: Task 1 checker, Task 4 patterns, Task 2 `HostedType`, `Theme`, `DEFAULT_THEME`, `HEX_COLOR_RE`, `THEME_MODES`.
- Produces: `validatePageData(type: HostedType, input: unknown): Validated` (errors under `page.data.*`, uploads listed with `expect`); `validateTheme(input: unknown): Validated<Theme>` (missing → `DEFAULT_THEME`, errors under `page.theme.*`, accent lower-cased); `validateStyle(input: unknown, path = 'style'): Validated` (`invalid` unless a plain object, `too_large` over `MAX_STYLE_BYTES = 8192`).
- Produces constants: `SOCIAL_NETWORKS`, `WALLET_PROVIDERS = ['vodafone','orange','etisalat','we']`, `PAYMENT_KINDS = ['instapay','wallet','bank','cash']`, `MAPS_EMBED_PREFIX = 'https://www.google.com/maps/embed'`, `PAGE_LIMITS`.
- Page data shapes (camelCase JSON):
  - `website_dynamic { url }`
  - `pdf { fileId (pdf upload), title, description?, coverId? (image) }`
  - `app_store { appName, description?, iconId?, iosUrl?, androidUrl? }` (at least one https store link)
  - `vcard { photoId?, name, jobTitle?, company?, phones: string[] ≤5, emails: string[] ≤5, website?, address?, note?, social[] }`
  - `portfolio { photoId?, name, headline?, bio?, links: [{label,url}] ≤20, gallery: uploadId[] ≤12, social[] }`
  - `payment { businessName, logoId?, description?, methods[1..20], branches: [{ name, mapsUrl, embedUrl?, reviewUrl? }] ≤20, social[], footerNote? }`; methods: `instapay { address, link? }`, `wallet { provider, number }`, `bank { bankName, accountName, accountNumber }`, `cash { note? }`
  - `social: [{ network, url }] ≤12`

- [ ] **Step 1: Write the failing tests**

`backend/src/pages/page-data.spec.ts`:
```ts
import { validatePageData } from './page-data';

const IMG = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';
const PDF = '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b';
const check = validatePageData;

describe('page data', () => {
  it('website_dynamic needs an http(s) url', () => {
    expect(check('website_dynamic', { url: 'https://example.com/menu' }).value).toEqual({ url: 'https://example.com/menu' });
    expect(check('website_dynamic', { url: 'tel:+20100' }).errors).toEqual({ 'page.data.url': 'invalid_url' });
  });

  it('pdf needs a file and a title, and lists the uploads it refers to', () => {
    const result = check('pdf', { fileId: PDF, title: ' Menu ', coverId: IMG, extra: 1 });
    expect(result.errors).toEqual({});
    expect(result.value).toEqual({ fileId: PDF, title: 'Menu', coverId: IMG });
    expect(result.uploads).toEqual([
      { path: 'page.data.fileId', id: PDF, expect: 'pdf' },
      { path: 'page.data.coverId', id: IMG, expect: 'image' },
    ]);
    expect(check('pdf', { title: 'x' }).errors).toEqual({ 'page.data.fileId': 'required' });
    expect(check('pdf', { fileId: '../../etc/passwd', title: 'x' }).errors).toEqual({ 'page.data.fileId': 'invalid' });
  });

  it('app_store needs a name and at least one https store link', () => {
    expect(check('app_store', { appName: 'A' }).errors).toEqual({ 'page.data.iosUrl': 'required' });
    expect(check('app_store', { appName: 'A', androidUrl: 'http://play.google.com/x' }).errors).toEqual({ 'page.data.androidUrl': 'invalid_url' });
    expect(check('app_store', { appName: 'A', iosUrl: 'https://apps.apple.com/app/id1' }).errors).toEqual({});
  });

  it('vcard checks phones and emails and caps the lists', () => {
    expect(check('vcard', { name: 'Ana', phones: ['+20 100 000 0000'], emails: ['ana@x.com'], website: 'https://ana.dev' }).errors).toEqual({});
    expect(check('vcard', { name: 'Ana', phones: ['call me'], emails: ['nope'] }).errors).toEqual({
      'page.data.phones.0': 'invalid', 'page.data.emails.0': 'invalid',
    });
    expect(check('vcard', { name: 'Ana', phones: Array(6).fill('+201000000000') }).errors).toEqual({ 'page.data.phones': 'too_many' });
    expect(check('vcard', {}).errors).toEqual({ 'page.data.name': 'required' });
  });

  it('portfolio caps the gallery at 12 images and links at 20, and checks link urls', () => {
    expect(check('portfolio', { name: 'A', gallery: Array(12).fill(IMG) }).errors).toEqual({});
    expect(check('portfolio', { name: 'A', gallery: Array(12).fill(IMG) }).uploads).toHaveLength(12);
    expect(check('portfolio', { name: 'A', gallery: Array(13).fill(IMG) }).errors).toEqual({ 'page.data.gallery': 'too_many' });
    expect(check('portfolio', { name: 'A', links: Array(21).fill({ label: 'x', url: 'https://x.com' }) }).errors).toEqual({ 'page.data.links': 'too_many' });
    expect(check('portfolio', { name: 'A', links: [{ label: 'x', url: 'javascript:alert(1)' }] }).errors).toEqual({ 'page.data.links.0.url': 'invalid_url' });
  });

  it('payment accepts every method kind', () => {
    const result = check('payment', {
      businessName: 'Taweena',
      methods: [
        { kind: 'instapay', address: 'taweena@instapay', link: 'https://ipn.eg/S/taweena' },
        { kind: 'wallet', provider: 'vodafone', number: '01000000000' },
        { kind: 'bank', bankName: 'CIB', accountName: 'Taweena LLC', accountNumber: 'EG380019000500000000263180002' },
        { kind: 'cash', note: 'Pay at the counter' },
      ],
      branches: [{ name: 'Zamalek', mapsUrl: 'https://maps.app.goo.gl/x', embedUrl: 'https://www.google.com/maps/embed?pb=!1m18', reviewUrl: 'https://g.page/r/x/review' }],
      social: [{ network: 'instagram', url: 'https://instagram.com/taweena' }],
      footerNote: 'Thank you',
    });
    expect(result.errors).toEqual({});
    expect(result.value.methods).toHaveLength(4);
    expect(result.value.branches).toEqual([{ name: 'Zamalek', mapsUrl: 'https://maps.app.goo.gl/x', embedUrl: 'https://www.google.com/maps/embed?pb=!1m18', reviewUrl: 'https://g.page/r/x/review' }]);
  });

  it('payment needs at least one valid method', () => {
    expect(check('payment', { businessName: 'T', methods: [] }).errors).toEqual({ 'page.data.methods': 'required' });
    expect(check('payment', { businessName: 'T', methods: [{ kind: 'crypto' }, { kind: 'wallet', provider: 'paypal', number: 'x' }] }).errors).toEqual({
      'page.data.methods.0.kind': 'invalid',
      'page.data.methods.1.provider': 'invalid',
      'page.data.methods.1.number': 'invalid',
    });
  });

  it('payment map embeds must be https Google Maps embed links', () => {
    const base = { businessName: 'T', methods: [{ kind: 'cash' }] };
    expect(check('payment', { ...base, branches: [{ name: 'A', mapsUrl: 'https://maps.google.com', embedUrl: 'https://evil.example/maps/embed' }] }).errors).toEqual({ 'page.data.branches.0.embedUrl': 'invalid_url' });
    expect(check('payment', { ...base, branches: [{ name: 'A', mapsUrl: 'https://maps.google.com', embedUrl: 'http://www.google.com/maps/embed?pb=1' }] }).errors).toEqual({ 'page.data.branches.0.embedUrl': 'invalid_url' });
  });

  it('social links need a known network', () => {
    expect(check('portfolio', { name: 'A', social: [{ network: 'myspace', url: 'https://x.com' }] }).errors).toEqual({ 'page.data.social.0.network': 'invalid' });
  });

  it('rejects page data that is missing or not an object', () => {
    expect(check('pdf', []).errors).toEqual({ 'page.data': 'invalid' });
    expect(check('pdf', undefined).errors).toEqual({ 'page.data': 'required' });
  });
});
```

`backend/src/pages/theme.spec.ts`:
```ts
import { DEFAULT_THEME } from './page.types';
import { validateTheme } from './theme';

describe('page theme', () => {
  it('defaults when missing', () => {
    expect(validateTheme(undefined)).toEqual({ value: DEFAULT_THEME, errors: {}, uploads: [] });
  });

  it('accepts a hex accent and a mode', () => {
    expect(validateTheme({ accent: '#FF5500', mode: 'dark' }).value).toEqual({ accent: '#ff5500', mode: 'dark' });
  });

  it('rejects anything that is not a plain hex colour', () => {
    expect(validateTheme({ accent: 'red;}</style><script>', mode: 'neon' }).errors).toEqual({
      'page.theme.accent': 'too_long', 'page.theme.mode': 'invalid',
    });
    expect(validateTheme({ accent: '#12345g' }).errors).toEqual({ 'page.theme.accent': 'invalid' });
    expect(validateTheme('dark').errors).toEqual({ 'page.theme': 'invalid' });
  });
});
```

`backend/src/shared/content/style.spec.ts`:
```ts
import { validateStyle } from './style';

describe('style', () => {
  it('accepts a small object as is', () => {
    expect(validateStyle({ dots: 'rounded', fg: '#000000' })).toEqual({ value: { dots: 'rounded', fg: '#000000' }, errors: {}, uploads: [] });
  });

  it('rejects anything that is not a plain object', () => {
    for (const value of [null, 'x', [1], 5, undefined]) expect(validateStyle(value).errors).toEqual({ style: 'invalid' });
  });

  it('rejects more than 8 KB', () => {
    expect(validateStyle({ a: 'x'.repeat(8000) }).errors).toEqual({});
    expect(validateStyle({ a: 'x'.repeat(8200) }).errors).toEqual({ style: 'too_large' });
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd backend && npx jest src/pages src/shared/content/style`
Expected: FAIL with "Cannot find module './page-data'", "./theme" and "./style".

- [ ] **Step 3: Implement**

`backend/src/pages/page-data.ts`:
```ts
import { Checker, compact, HTTPS_ONLY, Scope, Validated, WEB_SCHEMES } from '../shared/content/checker';
import { EMAIL_RE, PHONE_RE } from '../shared/content/patterns';
import type { HostedType } from '../qr-codes/qr-types';

export const SOCIAL_NETWORKS = ['facebook', 'instagram', 'tiktok', 'x', 'linkedin', 'youtube', 'snapchat', 'telegram', 'whatsapp', 'website'] as const;
export const WALLET_PROVIDERS = ['vodafone', 'orange', 'etisalat', 'we'] as const;
export const PAYMENT_KINDS = ['instapay', 'wallet', 'bank', 'cash'] as const;
export const MAPS_EMBED_PREFIX = 'https://www.google.com/maps/embed';
export const PAGE_LIMITS = { gallery: 12, links: 20, social: 12, phones: 5, emails: 5, methods: 20, branches: 20 } as const;

type Reader = (s: Scope) => Record<string, unknown>;

function social(s: Scope) {
  return s.each('social', { max: PAGE_LIMITS.social }, (item) =>
    compact({ network: item.oneOf('network', SOCIAL_NETWORKS, true), url: item.url('url', { required: true }) }),
  );
}

function paymentMethod(s: Scope): Record<string, unknown> | null {
  const kind = s.oneOf('kind', PAYMENT_KINDS, true);
  switch (kind) {
    case 'instapay':
      return compact({ kind, address: s.str('address', { required: true, max: 120 }), link: s.url('link', { schemes: HTTPS_ONLY }) });
    case 'wallet':
      return compact({
        kind,
        provider: s.oneOf('provider', WALLET_PROVIDERS, true),
        number: s.str('number', { required: true, max: 32, pattern: PHONE_RE }),
      });
    case 'bank':
      return compact({
        kind,
        bankName: s.str('bankName', { required: true, max: 120 }),
        accountName: s.str('accountName', { required: true, max: 120 }),
        accountNumber: s.str('accountNumber', { required: true, max: 64 }),
      });
    case 'cash':
      return compact({ kind, note: s.str('note', { max: 300 }) });
    default:
      return null;
  }
}

function branch(s: Scope): Record<string, unknown> {
  return compact({
    name: s.str('name', { required: true, max: 120 }),
    mapsUrl: s.url('mapsUrl', { required: true, schemes: WEB_SCHEMES }),
    embedUrl: s.url('embedUrl', { schemes: HTTPS_ONLY, prefix: MAPS_EMBED_PREFIX }),
    reviewUrl: s.url('reviewUrl', { schemes: WEB_SCHEMES }),
  });
}

const READERS: Record<HostedType, Reader> = {
  website_dynamic: (s) => ({ url: s.url('url', { required: true, schemes: WEB_SCHEMES }) }),

  pdf: (s) => ({
    fileId: s.upload('fileId', 'pdf', true),
    title: s.str('title', { required: true, max: 120 }),
    description: s.str('description', { max: 1000 }),
    coverId: s.upload('coverId', 'image'),
  }),

  app_store: (s) => {
    if (!s.has('iosUrl') && !s.has('androidUrl')) s.fail('iosUrl', 'required');
    return {
      appName: s.str('appName', { required: true, max: 80 }),
      description: s.str('description', { max: 500 }),
      iconId: s.upload('iconId', 'image'),
      iosUrl: s.url('iosUrl', { schemes: HTTPS_ONLY }),
      androidUrl: s.url('androidUrl', { schemes: HTTPS_ONLY }),
    };
  },

  vcard: (s) => ({
    photoId: s.upload('photoId', 'image'),
    name: s.str('name', { required: true, max: 120 }),
    jobTitle: s.str('jobTitle', { max: 120 }),
    company: s.str('company', { max: 120 }),
    phones: s.strList('phones', { max: PAGE_LIMITS.phones, item: { max: 32, pattern: PHONE_RE } }),
    emails: s.strList('emails', { max: PAGE_LIMITS.emails, item: { max: 320, pattern: EMAIL_RE } }),
    website: s.url('website', { schemes: WEB_SCHEMES }),
    address: s.str('address', { max: 300 }),
    note: s.str('note', { max: 500 }),
    social: social(s),
  }),

  portfolio: (s) => ({
    photoId: s.upload('photoId', 'image'),
    name: s.str('name', { required: true, max: 120 }),
    headline: s.str('headline', { max: 160 }),
    bio: s.str('bio', { max: 2000 }),
    links: s.each('links', { max: PAGE_LIMITS.links }, (item) =>
      compact({ label: item.str('label', { required: true, max: 60 }), url: item.url('url', { required: true }) }),
    ),
    gallery: s.uploadList('gallery', 'image', PAGE_LIMITS.gallery),
    social: social(s),
  }),

  payment: (s) => ({
    businessName: s.str('businessName', { required: true, max: 120 }),
    logoId: s.upload('logoId', 'image'),
    description: s.str('description', { max: 300 }),
    methods: s.each('methods', { max: PAGE_LIMITS.methods, required: true }, paymentMethod),
    branches: s.each('branches', { max: PAGE_LIMITS.branches }, branch),
    social: social(s),
    footerNote: s.str('footerNote', { max: 300 }),
  }),
};

export function validatePageData(type: HostedType, input: unknown): Validated {
  const checker = new Checker();
  const scope = checker.scope(input, 'page.data');
  return checker.result(scope ? compact(READERS[type](scope)) : {});
}
```

`backend/src/pages/theme.ts`:
```ts
import { Checker, Validated } from '../shared/content/checker';
import { DEFAULT_THEME, HEX_COLOR_RE, Theme, THEME_MODES } from './page.types';

export function validateTheme(input: unknown): Validated<Theme> {
  const checker = new Checker();
  if (input === undefined || input === null) return checker.result({ ...DEFAULT_THEME });
  const s = checker.scope(input, 'page.theme');
  return checker.result({
    accent: s?.str('accent', { max: 7, pattern: HEX_COLOR_RE })?.toLowerCase() ?? DEFAULT_THEME.accent,
    mode: s?.oneOf('mode', THEME_MODES) ?? DEFAULT_THEME.mode,
  });
}
```

`backend/src/shared/content/style.ts`:
```ts
import { isPlainObject, Validated } from './checker';

export const MAX_STYLE_BYTES = 8 * 1024;

/** QR designer settings are owned by the frontend; the server only checks shape and size. */
export function validateStyle(input: unknown, path = 'style'): Validated {
  if (!isPlainObject(input)) return { value: {}, errors: { [path]: 'invalid' }, uploads: [] };
  if (Buffer.byteLength(JSON.stringify(input), 'utf8') > MAX_STYLE_BYTES) {
    return { value: {}, errors: { [path]: 'too_large' }, uploads: [] };
  }
  return { value: input, errors: {}, uploads: [] };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd backend && npx jest`
Expected: PASS.

---
### Task 6: Uploads (store, list, serve) and their rate limit

**Files:**
- Create: `backend/src/uploads/file-type.ts` (+ `file-type.spec.ts`), `backend/src/uploads/upload-view.ts`, `backend/src/uploads/dto/upload.dto.ts`
- Create: `backend/src/uploads/uploads.service.ts`, `backend/src/uploads/uploads.controller.ts`, `backend/src/uploads/upload-files.controller.ts`, `backend/src/uploads/uploads.module.ts`
- Modify: `backend/src/bootstrap.ts` (prefix excludes), `backend/src/app.module.ts`, `backend/test/global-setup.ts`
- Create: `backend/test/utils/accounts.ts`, `backend/test/utils/fixtures.ts`
- Test: `backend/test/uploads.int-spec.ts`, `backend/test/throttle-public.int-spec.ts`

**Interfaces:**
- Consumes: `Upload`, `UPLOAD_KINDS`, `UploadKind` (Task 2); `FieldErrors`, `UploadRef`, `isUuid` (Task 1); `ActivityService.record`; `AppError`.
- Produces: `detectFileType(buf: Buffer): FileType | null`; `kindAccepts(kind, type): boolean`; `MAX_UPLOAD_BYTES: Record<UploadKind, number>`; `MULTER_FILE_LIMIT`.
- Produces: `UploadsService { root: string; store(user, kind, file?: IncomingFile): Promise<Upload>; list(userId, kind?): Promise<Upload[]>; findById(id: string): Promise<Upload|null>; absolutePath(upload): string; checkRefs(userId, refs: UploadRef[]): Promise<FieldErrors> }` (`unknown_upload` when the upload is missing, belongs to someone else, or is the wrong kind of file for the slot).
- Produces: `uploadUrl(id) = '/s-assets/u/<id>'`; `toUploadView(upload): { id, kind, mime, sizeBytes, url, createdAt }`.
- Errors: no file → `400 VALIDATION_FAILED { file: 'required' }`; wrong content → `400 UNSUPPORTED_FILE { file: 'unsupported_type' }`; too big → `413 PAYLOAD_TOO_LARGE`.
- Test helpers: `account(ctx, { email?, plan?, verified?, locale? }): Promise<{ agent, user }>`; `pngBytes(size?)`, `pdfBytes(size?)`, `SVG_BYTES`, `MB`, `uploadFile(agent, kind, bytes, filename, contentType?)`, `binary` (supertest parser).
- `configureApp` excludes `s/{*path}` and `s-assets/{*path}` from the `/api` prefix.

- [ ] **Step 1: Write the failing unit test**

`backend/src/uploads/file-type.spec.ts`:
```ts
import { detectFileType, kindAccepts, MAX_UPLOAD_BYTES } from './file-type';

const withMagic = (magic: number[] | string, size = 32) => {
  const head = typeof magic === 'string' ? Buffer.from(magic) : Buffer.from(magic);
  const buf = Buffer.alloc(Math.max(size, head.length));
  head.copy(buf);
  return buf;
};

describe('file type detection', () => {
  it('detects pdf, png, jpeg and webp from their first bytes', () => {
    expect(detectFileType(withMagic('%PDF-1.7'))).toEqual({ mime: 'application/pdf', ext: 'pdf' });
    expect(detectFileType(withMagic([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toEqual({ mime: 'image/png', ext: 'png' });
    expect(detectFileType(withMagic([0xff, 0xd8, 0xff, 0xe0]))).toEqual({ mime: 'image/jpeg', ext: 'jpg' });
    expect(detectFileType(withMagic('RIFF\0\0\0\0WEBPVP8 '))).toEqual({ mime: 'image/webp', ext: 'webp' });
  });

  it('rejects svg, html, gif, other RIFF files, empty and truncated files', () => {
    const rejected = [
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      Buffer.from('<?xml version="1.0"?><svg/>'),
      Buffer.from('<!doctype html><script>alert(1)</script>'),
      Buffer.from('GIF89a'),
      Buffer.from('RIFF\0\0\0\0WAVEfmt '),
      Buffer.alloc(0),
      Buffer.from([0x89, 0x50]),
    ];
    for (const buf of rejected) expect(detectFileType(buf)).toBeNull();
  });

  it('pdf slots take only pdfs; image and logo slots take only images', () => {
    const pdf = { mime: 'application/pdf', ext: 'pdf' } as const;
    const png = { mime: 'image/png', ext: 'png' } as const;
    expect(kindAccepts('pdf', pdf)).toBe(true);
    expect(kindAccepts('pdf', png)).toBe(false);
    expect(kindAccepts('image', png)).toBe(true);
    expect(kindAccepts('logo', png)).toBe(true);
    expect(kindAccepts('image', pdf)).toBe(false);
  });

  it('limits pdfs to 10 MB and images to 3 MB', () => {
    expect(MAX_UPLOAD_BYTES).toEqual({ pdf: 10 * 1024 * 1024, image: 3 * 1024 * 1024, logo: 3 * 1024 * 1024 });
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `cd backend && npx jest src/uploads`
Expected: FAIL with "Cannot find module './file-type'".

- [ ] **Step 3: Implement file type detection**

`backend/src/uploads/file-type.ts`:
```ts
import type { UploadKind } from './upload.types';

export type UploadMime = 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp';

export interface FileType {
  mime: UploadMime;
  ext: 'pdf' | 'png' | 'jpg' | 'webp';
}

const MB = 1024 * 1024;
export const MAX_UPLOAD_BYTES: Record<UploadKind, number> = { pdf: 10 * MB, image: 3 * MB, logo: 3 * MB };
/** Hard stop in multer; the per-kind limit is checked after the type is known. */
export const MULTER_FILE_LIMIT = 10 * MB;

function startsWith(buf: Buffer, bytes: number[], offset = 0): boolean {
  return buf.length >= offset + bytes.length && bytes.every((b, i) => buf[offset + i] === b);
}

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** Decides the type from the file's first bytes only; names and declared types are ignored. */
export function detectFileType(buf: Buffer): FileType | null {
  if (startsWith(buf, ascii('%PDF-'))) return { mime: 'application/pdf', ext: 'pdf' };
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', ext: 'png' };
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' };
  if (startsWith(buf, ascii('RIFF')) && startsWith(buf, ascii('WEBP'), 8)) return { mime: 'image/webp', ext: 'webp' };
  return null;
}

export function kindAccepts(kind: UploadKind, type: FileType): boolean {
  return kind === 'pdf' ? type.mime === 'application/pdf' : type.mime !== 'application/pdf';
}
```

- [ ] **Step 4: Run it to verify it passes**

Run: `cd backend && npx jest src/uploads`
Expected: PASS.

- [ ] **Step 5: Write the failing integration tests and helpers**

`backend/test/utils/accounts.ts`:
```ts
import { User } from '../../src/users/user.entity';
import type { Locale, Plan } from '../../src/users/user.types';
import type { TestContext } from './test-app';

export type Agent = ReturnType<TestContext['http']>;

export interface Account {
  agent: Agent;
  user: User;
}

let counter = 0;

/** Signs up through the API (so the agent holds real session cookies), then sets plan and verification directly. */
export async function account(
  ctx: TestContext,
  opts: { email?: string; plan?: Plan; verified?: boolean; locale?: Locale } = {},
): Promise<Account> {
  const email = opts.email ?? `user${++counter}@example.com`;
  const agent = ctx.http();
  const res = await agent.post('/api/auth/signup').send({ email, password: 'longenough1', name: 'Test User', locale: opts.locale });
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  const user = (await User.findOne({ where: { email } }))!;
  await user.update({
    plan: opts.plan ?? 'trial',
    emailVerifiedAt: opts.verified === false ? null : new Date(),
    trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
  });
  return { agent, user };
}
```

`backend/test/utils/fixtures.ts`:
```ts
import type { Agent } from './accounts';

export const MB = 1024 * 1024;

function withHeader(header: Buffer, size: number, fill = 0): Buffer {
  const buf = Buffer.alloc(Math.max(size, header.length), fill);
  header.copy(buf);
  return buf;
}

/** Bytes with a real PNG signature; the rest is padding (only the signature is checked). */
export const pngBytes = (size = 128) => withHeader(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), size);
export const pdfBytes = (size = 256) => withHeader(Buffer.from('%PDF-1.4\n'), size, 0x20);
export const SVG_BYTES = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

const TYPES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf', svg: 'image/svg+xml',
};

export function uploadFile(agent: Agent, kind: string, bytes: Buffer, filename: string, contentType?: string) {
  const ext = filename.split('.').pop() ?? '';
  return agent
    .post('/api/uploads')
    .field('kind', kind)
    .attach('file', bytes, { filename, contentType: contentType ?? TYPES[ext] ?? 'application/octet-stream' });
}

/** supertest parser that keeps the raw response bytes. */
export function binary(res: any, done: (err: Error | null, body: Buffer) => void): void {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => done(null, Buffer.concat(chunks)));
}
```

`backend/test/global-setup.ts`:
```ts
import { execSync } from 'child_process';
import * as dotenv from 'dotenv';
import { rmSync } from 'fs';
import { join } from 'path';

export default async function globalSetup() {
  dotenv.config({ path: join(__dirname, '..', '.env.test'), override: true, quiet: true });
  // Files written by earlier runs (UPLOADS_DIR=test-uploads in .env.test).
  rmSync(join(__dirname, '..', 'test-uploads'), { recursive: true, force: true });
  execSync('npx sequelize-cli db:migrate --env development', {
    cwd: join(__dirname, '..'),
    env: process.env,
    stdio: 'inherit',
  });
}
```

`backend/test/uploads.int-spec.ts`:
```ts
import { randomUUID } from 'crypto';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { ActivityEvent } from '../src/activity/activity-event.entity';
import { Upload } from '../src/uploads/upload.entity';
import { account } from './utils/accounts';
import { binary, MB, pdfBytes, pngBytes, SVG_BYTES, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('uploads', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('stores an image under UPLOADS_DIR/<user>/<id>.<ext> and serves it inline with nosniff', async () => {
    const { agent, user } = await account(ctx);
    const res = await uploadFile(agent, 'logo', pngBytes(), 'logo.png');
    expect(res.status).toBe(201);
    const view = res.body.upload;
    expect(view).toMatchObject({ kind: 'logo', mime: 'image/png', sizeBytes: 128, url: `/s-assets/u/${view.id}` });

    const row = await Upload.findByPk(view.id);
    expect(row!.path).toBe(`${user.id}/${view.id}.png`);
    expect(existsSync(resolve('test-uploads', row!.path))).toBe(true);

    const file = await ctx.http().get(view.url).buffer(true).parse(binary);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('image/png');
    expect(file.headers['x-content-type-options']).toBe('nosniff');
    expect(file.headers['content-disposition']).toBe('inline');
    expect(Buffer.compare(file.body, pngBytes())).toBe(0);

    const events = await ActivityEvent.findAll({ where: { userId: user.id, action: 'upload.create' } });
    expect(events).toHaveLength(1);
    expect(events[0].targetId).toBe(view.id);
  });

  it('decides the type from the content, not the file name or the declared type', async () => {
    const { agent } = await account(ctx);
    const disguised = await uploadFile(agent, 'image', pngBytes(), 'photo.pdf', 'application/pdf');
    expect(disguised.status).toBe(201);
    expect(disguised.body.upload.mime).toBe('image/png');

    const refused: Array<[string, Buffer, string, string]> = [
      ['image', SVG_BYTES, 'x.svg', 'image/svg+xml'],
      ['logo', SVG_BYTES, 'x.png', 'image/png'],
      ['pdf', pngBytes(), 'x.pdf', 'application/pdf'],
      ['image', pdfBytes(), 'x.png', 'image/png'],
      ['image', Buffer.from('<html><script>alert(1)</script></html>'), 'x.jpg', 'image/jpeg'],
    ];
    for (const [kind, bytes, name, type] of refused) {
      const res = await uploadFile(agent, kind, bytes, name, type);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({ code: 'UNSUPPORTED_FILE', fields: { file: 'unsupported_type' } });
    }
    expect(await Upload.count()).toBe(1);
  });

  it('limits images to 3 MB and PDFs to 10 MB', async () => {
    const { agent } = await account(ctx);
    expect((await uploadFile(agent, 'image', pngBytes(3 * MB), 'a.png')).status).toBe(201);
    const big = await uploadFile(agent, 'image', pngBytes(3 * MB + 1), 'b.png');
    expect(big.status).toBe(413);
    expect(big.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect((await uploadFile(agent, 'pdf', pdfBytes(10 * MB), 'a.pdf')).status).toBe(201);
    const huge = await uploadFile(agent, 'pdf', pdfBytes(10 * MB + 1), 'b.pdf');
    expect(huge.status).toBe(413);
    expect(huge.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(await Upload.count()).toBe(2);
  });

  it('needs a file, a known kind and a session', async () => {
    const { agent } = await account(ctx);
    const noFile = await agent.post('/api/uploads').field('kind', 'image');
    expect(noFile.status).toBe(400);
    expect(noFile.body.error).toMatchObject({ code: 'VALIDATION_FAILED', fields: { file: 'required' } });
    const badKind = await uploadFile(agent, 'video', pngBytes(), 'a.png');
    expect(badKind.status).toBe(400);
    expect(Object.keys(badKind.body.error.fields)).toEqual(['kind']);
    expect((await uploadFile(ctx.http(), 'image', pngBytes(), 'a.png')).status).toBe(401);
  });

  it('lists only my uploads, optionally by kind, and 404s unknown files', async () => {
    const a = await account(ctx);
    const b = await account(ctx);
    await uploadFile(a.agent, 'logo', pngBytes(), 'a.png');
    await uploadFile(a.agent, 'pdf', pdfBytes(), 'a.pdf');
    await uploadFile(b.agent, 'logo', pngBytes(), 'b.png');
    expect((await a.agent.get('/api/uploads')).body.uploads).toHaveLength(2);
    const logos = (await a.agent.get('/api/uploads?kind=logo')).body.uploads;
    expect(logos.map((u: { kind: string }) => u.kind)).toEqual(['logo']);
    expect((await ctx.http().get(`/s-assets/u/${randomUUID()}`)).status).toBe(404);
    expect((await ctx.http().get('/s-assets/u/not-a-uuid')).status).toBe(404);
  });
});
```

`backend/test/throttle-public.int-spec.ts`:
```ts
import { account } from './utils/accounts';
import { pngBytes, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('upload and public page rate limits', () => {
  let ctx: TestContext;
  // A fresh app per test so in-memory rate-limit counters never leak between tests.
  beforeAll(() => { process.env.THROTTLE_DISABLED = 'false'; });
  beforeEach(async () => {
    ctx = await createTestApp();
    await resetDb(ctx.sequelize);
  });
  afterEach(() => ctx.close());
  afterAll(() => { process.env.THROTTLE_DISABLED = 'true'; });

  it('allows 30 uploads an hour, then 429', async () => {
    const { agent } = await account(ctx);
    for (let i = 0; i < 30; i++) expect((await uploadFile(agent, 'image', pngBytes(), 'a.png')).status).toBe(201);
    const blocked = await uploadFile(agent, 'image', pngBytes(), 'a.png');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});
```

- [ ] **Step 6: Run them to verify they fail**

Run: `cd backend && npm run test:int -- uploads throttle-public`
Expected: FAIL; `/api/uploads` returns 404.

- [ ] **Step 7: Implement the uploads module**

`backend/src/uploads/upload-view.ts`:
```ts
import { Upload } from './upload.entity';
import type { UploadKind } from './upload.types';

export interface UploadView {
  id: string;
  kind: UploadKind;
  mime: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

export const uploadUrl = (id: string): string => `/s-assets/u/${id}`;

export function toUploadView(upload: Upload): UploadView {
  return {
    id: upload.id,
    kind: upload.kind,
    mime: upload.mime,
    sizeBytes: upload.sizeBytes,
    url: uploadUrl(upload.id),
    createdAt: upload.createdAt.toISOString(),
  };
}
```

`backend/src/uploads/dto/upload.dto.ts`:
```ts
import { IsIn, IsOptional } from 'class-validator';
import { UPLOAD_KINDS } from '../upload.types';
import type { UploadKind } from '../upload.types';

export class CreateUploadDto {
  @IsIn(UPLOAD_KINDS, { message: 'kind must be pdf, image or logo' })
  kind!: UploadKind;
}

export class ListUploadsDto {
  @IsOptional()
  @IsIn(UPLOAD_KINDS)
  kind?: UploadKind;
}
```

`backend/src/uploads/uploads.service.ts`:
```ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { dirname, resolve, sep } from 'path';
import { ActivityService } from '../activity/activity.service';
import { FieldErrors, isUuid, UploadRef } from '../shared/content/checker';
import { AppError } from '../shared/errors/app-error';
import { User } from '../users/user.entity';
import { detectFileType, kindAccepts, MAX_UPLOAD_BYTES } from './file-type';
import { Upload } from './upload.entity';
import type { UploadKind } from './upload.types';

export interface IncomingFile {
  buffer: Buffer;
}

@Injectable()
export class UploadsService {
  readonly root: string;

  constructor(
    @InjectModel(Upload) private readonly uploads: typeof Upload,
    private readonly activity: ActivityService,
    config: ConfigService,
  ) {
    this.root = resolve(config.get<string>('UPLOADS_DIR') || './uploads');
  }

  async store(user: User, kind: UploadKind, file: IncomingFile | undefined): Promise<Upload> {
    if (!file?.buffer?.length) throw new AppError('VALIDATION_FAILED', 400, 'Choose a file to upload', { file: 'required' });
    const type = detectFileType(file.buffer);
    if (!type || !kindAccepts(kind, type)) {
      throw new AppError('UNSUPPORTED_FILE', 400, 'This file type is not allowed', { file: 'unsupported_type' });
    }
    const size = file.buffer.length;
    if (size > MAX_UPLOAD_BYTES[kind]) throw new AppError('PAYLOAD_TOO_LARGE', 413, 'This file is too large', { file: 'too_large' });

    const id = randomUUID();
    const path = `${user.id}/${id}.${type.ext}`;
    const absolute = resolve(this.root, path);
    await mkdir(dirname(absolute), { recursive: true });
    await writeFile(absolute, file.buffer, { flag: 'wx' });

    let upload: Upload;
    try {
      upload = await this.uploads.create({ id, userId: user.id, kind, path, mime: type.mime, sizeBytes: size } as any);
    } catch (err) {
      await unlink(absolute).catch(() => undefined);
      throw err;
    }
    await this.activity.record({ userId: user.id, action: 'upload.create', targetType: 'upload', targetId: id, meta: { kind, mime: type.mime, size } });
    return upload;
  }

  list(userId: string, kind?: UploadKind): Promise<Upload[]> {
    return this.uploads.findAll({ where: kind ? { userId, kind } : { userId }, order: [['createdAt', 'DESC']], limit: 200 });
  }

  async findById(id: string): Promise<Upload | null> {
    return isUuid(id) ? this.uploads.findByPk(id.toLowerCase()) : null;
  }

  absolutePath(upload: Upload): string {
    const absolute = resolve(this.root, upload.path);
    if (!absolute.startsWith(this.root + sep)) throw new Error(`Upload ${upload.id} points outside UPLOADS_DIR`);
    return absolute;
  }

  /** Every referenced upload must exist, belong to the user and suit its slot (pdf vs image). */
  async checkRefs(userId: string, refs: UploadRef[]): Promise<FieldErrors> {
    if (!refs.length) return {};
    const ids = [...new Set(refs.map((r) => r.id))];
    const rows = await this.uploads.findAll({ where: { id: ids, userId } });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const errors: FieldErrors = {};
    for (const ref of refs) {
      const row = byId.get(ref.id);
      const fits = row && (ref.expect === 'pdf' ? row.mime === 'application/pdf' : row.mime.startsWith('image/'));
      if (!fits && !(ref.path in errors)) errors[ref.path] = 'unknown_upload';
    }
    return errors;
  }
}
```

`backend/src/uploads/uploads.controller.ts`:
```ts
import { Body, Controller, Get, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { CreateUploadDto, ListUploadsDto } from './dto/upload.dto';
import { MULTER_FILE_LIMIT } from './file-type';
import { toUploadView } from './upload-view';
import { IncomingFile, UploadsService } from './uploads.service';

@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  // Spec §9 asks for 30 an hour per user; the throttler runs before sign-in is resolved, so it counts per IP.
  @Throttle({ default: { limit: 30, ttl: 3_600_000 } })
  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MULTER_FILE_LIMIT, files: 1, fields: 5 } }))
  async create(@CurrentUser() user: User, @Body() dto: CreateUploadDto, @UploadedFile() file?: IncomingFile) {
    return { upload: toUploadView(await this.uploads.store(user, dto.kind, file)) };
  }

  @Get()
  async list(@CurrentUser() user: User, @Query() query: ListUploadsDto) {
    return { uploads: (await this.uploads.list(user.id, query.kind)).map(toUploadView) };
  }
}
```

`backend/src/uploads/upload-files.controller.ts`:
```ts
import { Controller, Get, Param, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { Public } from '../auth/decorators/public.decorator';
import { UploadsService } from './uploads.service';

/** Uploaded files are public by id (they appear on hosted pages). Served outside /api. */
@Public()
@SkipThrottle({ default: true, ip: true })
@Controller('s-assets/u')
export class UploadFilesController {
  constructor(private readonly uploads: UploadsService) {}

  @Get(':id')
  async serve(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const upload = await this.uploads.findById(id);
    if (!upload) return this.notFound(res);
    const stream = createReadStream(this.uploads.absolutePath(upload));
    stream.on('error', () => (res.headersSent ? res.destroy() : this.notFound(res)));
    stream.on('open', () => {
      res.status(200).set({
        'Content-Type': upload.mime,
        'Content-Length': String(upload.sizeBytes),
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      stream.pipe(res);
    });
  }

  private notFound(res: Response): void {
    res.status(404).set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }).type('text/plain').send('Not found');
  }
}
```

`backend/src/uploads/uploads.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { UploadFilesController } from './upload-files.controller';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';

@Module({
  imports: [ActivityModule],
  controllers: [UploadsController, UploadFilesController],
  providers: [UploadsService],
  exports: [UploadsService],
})
export class UploadsModule {}
```

`backend/src/bootstrap.ts`:
```ts
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { HttpExceptionFilter } from './shared/errors/http-exception.filter';
import { validationPipe } from './shared/errors/validation';

export function configureApp(app: NestExpressApplication): void {
  // Number of reverse proxies in front of the app (nginx = 1, Cloudflare + nginx = 2). 0 = trust none.
  const hops = parseInt(process.env.TRUST_PROXY ?? '1', 10);
  app.set('trust proxy', hops > 0 ? hops : false);
  app.use(cookieParser());
  // Hosted pages (/s/<slug>) and their assets live outside the API prefix.
  app.setGlobalPrefix('api', { exclude: ['s/{*path}', 's-assets/{*path}'] });
  app.useGlobalPipes(validationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());

  const corsOrigin = process.env.CORS_ORIGIN;
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return callback(null, true);
      callback(null, Boolean(corsOrigin) && origin === corsOrigin);
    },
    credentials: true,
  });
}
```

`backend/src/app.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { DatabaseModule } from './shared/database/database.module';
import { validateEnv } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { ActivityModule } from './activity/activity.module';
import { UsersModule } from './users/users.module';
import { PlansModule } from './plans/plans.module';
import { MailModule } from './mail/mail.module';
import { AuthModule } from './auth/auth.module';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlerGuard } from './auth/guards/app-throttler.guard';
import { ScheduleModule } from '@nestjs/schedule';
import { AdminModule } from './admin/admin.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { UploadsModule } from './uploads/uploads.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
      exclude: ['/api/{*path}', '/s/{*path}', '/s-assets/{*path}'],
      serveStaticOptions: { fallthrough: true },
    }),
    DatabaseModule,
    HealthModule,
    UsersModule,
    ActivityModule,
    PlansModule,
    MailModule,
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ttl: 60_000, limit: 120 },
        // Always keyed by IP, even on routes whose default bucket is keyed by email.
        { name: 'ip', ttl: 3_600_000, limit: 2_000, getTracker: (req: Record<string, any>) => req.ip },
      ],
      skipIf: () => process.env.THROTTLE_DISABLED === 'true',
    }),
    AuthModule,
    ScheduleModule.forRoot(),
    SchedulerModule,
    AdminModule,
    UploadsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
})
export class AppModule {}
```

- [ ] **Step 8: Run the tests to verify they pass**

Run: `cd backend && npm run test:int`
Expected: PASS (uploads, throttle-public and all earlier suites).

---

### Task 7: Codes API (CRUD, plan rules, ownership, toggle, downloads, stats)

**Files:**
- Create: `backend/src/scans/stats-days.ts` (+ `stats-days.spec.ts`), `backend/src/scans/scans.service.ts`, `backend/src/scans/scans.module.ts`
- Create: `backend/src/qr-codes/code-view.ts`, `backend/src/qr-codes/dto/code.dto.ts`, `backend/src/qr-codes/qr-codes.service.ts`, `backend/src/qr-codes/qr-codes.controller.ts`, `backend/src/qr-codes/qr-codes.module.ts`
- Modify: `backend/src/app.module.ts`
- Test: `backend/test/codes.int-spec.ts`

**Interfaces:**
- Consumes: `QrCode`, `Page`, `kindOf`, `QR_TYPES` (Task 2); `withUniqueSlug` (Task 3); `validateStaticContent` (Task 4); `validatePageData`, `validateTheme`, `validateStyle` (Task 5); `UploadsService.checkRefs` (Task 6); `PlansService.assertCanCreateHosted(user, hostedCount)`, `assertCanEdit(user)`; `ActivityService.record`.
- Produces: `STATS_DAYS = 30`; `fillDays(rows: { d: string; count: number|string }[], now: Date, days?): DayCount[]` (oldest first, UTC days, zero-filled); `ScansService { countsFor(ids): Promise<Map<string, number>>; stats(qrCodeId, now?): Promise<ScanStats> }` with `ScanStats = { total: number; days: { date: 'YYYY-MM-DD'; count: number }[] }`.
- Produces: `toCodeView(code, baseUrl, scanCount): CodeView`; `QrCodesService { list(user, type?); get(user, id); create(user, input); update(user, id, changes); remove(user, id); toggle(user, id, active); recordDownload(user, id, format?); stats(user, id); findOwned(user, id) }`.
- Activity: `qr.create { type, kind }`, `qr.update { fields }`, `page.update { type }`, `qr.delete { type }`, `qr.toggle { active }`, `qr.download { format }`, all with `targetType: 'qr_code'`.

- [ ] **Step 1: Write the failing unit test**

`backend/src/scans/stats-days.spec.ts`:
```ts
import { fillDays, firstDay } from './stats-days';

describe('scan stats days', () => {
  const now = new Date('2026-11-29T23:59:00Z');

  it('returns 30 UTC days, oldest first, zero-filled', () => {
    const days = fillDays([{ d: '2026-11-29', count: '3' }, { d: '2026-10-31', count: 1 }, { d: '2026-10-30', count: 9 }], now);
    expect(days).toHaveLength(30);
    expect(days[0]).toEqual({ date: '2026-10-31', count: 1 });
    expect(days[29]).toEqual({ date: '2026-11-29', count: 3 });
    expect(days[15]).toEqual({ date: '2026-11-15', count: 0 });
    expect(days.reduce((sum, d) => sum + d.count, 0)).toBe(4);
  });

  it('starts the window at midnight UTC 29 days ago', () => {
    expect(firstDay(now, 30).toISOString()).toBe('2026-10-31T00:00:00.000Z');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `cd backend && npx jest src/scans`
Expected: FAIL with "Cannot find module './stats-days'".

- [ ] **Step 3: Implement days and the scans query service**

`backend/src/scans/stats-days.ts`:
```ts
export const STATS_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface DayCount {
  date: string;
  count: number;
}

export const utcDay = (d: Date): string => d.toISOString().slice(0, 10);

/** Midnight UTC of the first day in a window of `days` days ending today. */
export function firstDay(now: Date, days: number): Date {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(today - (days - 1) * DAY_MS);
}

export function fillDays(rows: { d: string; count: number | string }[], now: Date, days = STATS_DAYS): DayCount[] {
  const counts = new Map(rows.map((r) => [r.d, Number(r.count)]));
  const start = firstDay(now, days).getTime();
  return Array.from({ length: days }, (_, i) => {
    const date = utcDay(new Date(start + i * DAY_MS));
    return { date, count: counts.get(date) ?? 0 };
  });
}
```

`backend/src/scans/scans.service.ts`:
```ts
import { Injectable } from '@nestjs/common';
import { QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { DayCount, fillDays, firstDay, STATS_DAYS } from './stats-days';

export interface ScanStats {
  total: number;
  days: DayCount[];
}

@Injectable()
export class ScansService {
  constructor(private readonly sequelize: Sequelize) {}

  async countsFor(qrCodeIds: string[]): Promise<Map<string, number>> {
    if (!qrCodeIds.length) return new Map();
    const rows = await this.select<{ qr_code_id: string; count: number }>(
      'SELECT qr_code_id, COUNT(*)::int AS count FROM scans WHERE qr_code_id IN (:ids) GROUP BY qr_code_id',
      { ids: qrCodeIds },
    );
    return new Map(rows.map((r) => [r.qr_code_id, Number(r.count)]));
  }

  async stats(qrCodeId: string, now = new Date()): Promise<ScanStats> {
    const [days, totals] = await Promise.all([
      this.select<{ d: string; count: number }>(
        `SELECT to_char(scanned_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS d, COUNT(*)::int AS count
           FROM scans WHERE qr_code_id = :id AND scanned_at >= :from GROUP BY d`,
        { id: qrCodeId, from: firstDay(now, STATS_DAYS) },
      ),
      this.select<{ total: number }>('SELECT COUNT(*)::int AS total FROM scans WHERE qr_code_id = :id', { id: qrCodeId }),
    ]);
    return { total: Number(totals[0]?.total ?? 0), days: fillDays(days, now) };
  }

  private select<T extends object>(sql: string, replacements: Record<string, unknown>): Promise<T[]> {
    return this.sequelize.query<T>(sql, { replacements, type: QueryTypes.SELECT });
  }
}
```

`backend/src/scans/scans.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ScansService } from './scans.service';

@Module({ providers: [ScansService], exports: [ScansService] })
export class ScansModule {}
```

- [ ] **Step 4: Run the unit test to verify it passes**

Run: `cd backend && npx jest src/scans`
Expected: PASS.

- [ ] **Step 5: Write the failing integration test**

`backend/test/codes.int-spec.ts`:
```ts
import { ActivityEvent } from '../src/activity/activity-event.entity';
import { QrCode } from '../src/qr-codes/qr-code.entity';
import { SLUG_RE } from '../src/qr-codes/slug';
import { Scan } from '../src/scans/scan.entity';
import { account } from './utils/accounts';
import { pdfBytes, pngBytes, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

const website = { type: 'website', name: 'Site', content: { url: 'https://example.com' } };
const dynamic = { type: 'website_dynamic', name: 'Menu link', page: { data: { url: 'https://example.com/menu' } } };
const DAY = 24 * 60 * 60 * 1000;

describe('codes API', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('saves a static code without a slug on every plan, verified or not', async () => {
    for (const opts of [{ plan: 'trial' }, { plan: 'paid' }, { plan: 'expired' }, { verified: false }] as const) {
      const { agent } = await account(ctx, opts);
      const res = await agent.post('/api/codes').send(website);
      expect(res.status).toBe(201);
      expect(res.body.code).toMatchObject({
        kind: 'static', type: 'website', name: 'Site', slug: null, url: null,
        content: { url: 'https://example.com' }, page: null, scanCount: 0, isActive: true, hideFooter: false,
      });
    }
  });

  it('creates a hosted code with a 7-character slug, its page and the default theme', async () => {
    const { agent, user } = await account(ctx);
    const res = await agent.post('/api/codes').send(dynamic);
    expect(res.status).toBe(201);
    const code = res.body.code;
    expect(code.slug).toMatch(SLUG_RE);
    expect(code.url).toBe(`http://localhost:3000/s/${code.slug}`);
    expect(code.content).toEqual({});
    expect(code.page).toEqual({ data: { url: 'https://example.com/menu' }, theme: { accent: '#2563eb', mode: 'light' } });
    const events = await ActivityEvent.findAll({ where: { userId: user.id, action: 'qr.create' } });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ targetType: 'qr_code', targetId: code.id, meta: { type: 'website_dynamic', kind: 'hosted' } });
  });

  it('returns field errors for bad content, page data, theme, style and type, and saves nothing', async () => {
    const { agent } = await account(ctx);
    const bad = await agent.post('/api/codes').send({ ...website, content: { url: 'javascript:alert(1)' }, style: 'big' });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toEqual({
      code: 'VALIDATION_FAILED', message: 'Invalid input', fields: { 'content.url': 'invalid_url', style: 'invalid' },
    });

    const payment = await agent.post('/api/codes').send({
      type: 'payment', name: 'Pay',
      page: {
        data: { businessName: 'T', methods: [{ kind: 'cash' }], branches: [{ name: 'A', mapsUrl: 'https://maps.google.com', embedUrl: 'https://evil.example/embed' }] },
        theme: { accent: 'red' },
      },
    });
    expect(payment.body.error.fields).toEqual({ 'page.data.branches.0.embedUrl': 'invalid_url', 'page.theme.accent': 'invalid' });

    const type = await agent.post('/api/codes').send({ type: 'event', name: 'x' });
    expect(type.status).toBe(400);
    expect(Object.keys(type.body.error.fields)).toEqual(['type']);

    const missing = await agent.post('/api/codes').send({ type: 'pdf', name: 'x' });
    expect(missing.body.error.fields).toEqual({ 'page.data': 'required' });

    const notObject = await agent.post('/api/codes').send({ type: 'pdf', name: 'x', page: 'nope' });
    expect(notObject.body.error.fields).toEqual({ page: 'invalid', 'page.data': 'required' });

    expect(await QrCode.count()).toBe(0);
  });

  it('enforces the trial quota of hosted codes and email verification', async () => {
    const { agent } = await account(ctx);
    for (let i = 0; i < 10; i++) expect((await agent.post('/api/codes').send(dynamic)).status).toBe(201);
    const over = await agent.post('/api/codes').send(dynamic);
    expect(over.status).toBe(403);
    expect(over.body.error.code).toBe('QUOTA_REACHED');
    expect((await agent.post('/api/codes').send(website)).status).toBe(201);

    const unverified = await account(ctx, { verified: false });
    const blocked = await unverified.agent.post('/api/codes').send(dynamic);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  // Review Focus 3
  it('an expired plan locks hosted edits but still allows toggling, deleting and static codes', async () => {
    const { agent, user } = await account(ctx);
    const hosted = (await agent.post('/api/codes').send(dynamic)).body.code;
    const saved = (await agent.post('/api/codes').send(website)).body.code;
    await user.update({ plan: 'expired' });

    const edit = await agent.patch(`/api/codes/${hosted.id}`).send({ name: 'New name' });
    expect(edit.status).toBe(403);
    expect(edit.body.error.code).toBe('PLAN_LOCKED');
    expect((await agent.post('/api/codes').send(dynamic)).body.error.code).toBe('PLAN_LOCKED');

    const staticEdit = await agent.patch(`/api/codes/${saved.id}`).send({ content: { url: 'https://new.example' } });
    expect(staticEdit.status).toBe(200);
    expect(staticEdit.body.code.content).toEqual({ url: 'https://new.example' });
    expect((await agent.post('/api/codes').send(website)).status).toBe(201);

    const off = await agent.post(`/api/codes/${hosted.id}/toggle`).send({ active: false });
    expect(off.status).toBe(200);
    expect(off.body.code.isActive).toBe(false);
    expect((await agent.get(`/api/codes/${hosted.id}/stats`)).status).toBe(200);
    expect((await agent.delete(`/api/codes/${hosted.id}`)).status).toBe(204);
    expect(await QrCode.count({ where: { id: hosted.id } })).toBe(0);
  });

  // Review Focus 4
  it("hides other users' codes and treats malformed ids as not found", async () => {
    const a = await account(ctx);
    const b = await account(ctx);
    const code = (await a.agent.post('/api/codes').send(dynamic)).body.code;
    const responses = await Promise.all([
      b.agent.get(`/api/codes/${code.id}`),
      b.agent.patch(`/api/codes/${code.id}`).send({ name: 'mine now' }),
      b.agent.delete(`/api/codes/${code.id}`),
      b.agent.post(`/api/codes/${code.id}/toggle`).send({ active: false }),
      b.agent.post(`/api/codes/${code.id}/downloaded`).send({}),
      b.agent.get(`/api/codes/${code.id}/stats`),
      a.agent.get('/api/codes/not-a-uuid'),
      a.agent.get(`/api/codes/${encodeURIComponent(`${code.id}'; DROP TABLE qr_codes;--`)}`),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
    expect((await b.agent.get('/api/codes')).body.codes).toEqual([]);
    const mine = await a.agent.get(`/api/codes/${code.id}`);
    expect(mine.body.code).toMatchObject({ name: 'Menu link', isActive: true });
  });

  // Review Focus 2
  it("rejects page data that points at another user's upload or the wrong kind of file", async () => {
    const a = await account(ctx);
    const b = await account(ctx);
    const theirPdf = (await uploadFile(b.agent, 'pdf', pdfBytes(), 'b.pdf')).body.upload.id;
    const myImage = (await uploadFile(a.agent, 'image', pngBytes(), 'a.png')).body.upload.id;
    const myPdf = (await uploadFile(a.agent, 'pdf', pdfBytes(), 'a.pdf')).body.upload.id;
    const pdfCode = (data: Record<string, unknown>) => a.agent.post('/api/codes').send({ type: 'pdf', name: 'Menu', page: { data: { title: 'Menu', ...data } } });

    expect((await pdfCode({ fileId: theirPdf })).body.error.fields).toEqual({ 'page.data.fileId': 'unknown_upload' });
    expect((await pdfCode({ fileId: myImage })).body.error.fields).toEqual({ 'page.data.fileId': 'unknown_upload' });
    expect((await pdfCode({ fileId: myPdf, coverId: theirPdf })).body.error.fields).toEqual({ 'page.data.coverId': 'unknown_upload' });
    const created = await pdfCode({ fileId: myPdf, coverId: myImage });
    expect(created.status).toBe(201);
    expect(created.body.code.page.data).toEqual({ fileId: myPdf, title: 'Menu', coverId: myImage });
  });

  it('updates name, style, footer, page data and theme, keeps the slug and records activity', async () => {
    const { agent, user } = await account(ctx);
    const code = (await agent.post('/api/codes').send(dynamic)).body.code;
    const res = await agent.patch(`/api/codes/${code.id}`).send({
      name: ' Renamed ', hideFooter: true, style: { dots: 'rounded' },
      page: { data: { url: 'https://example.com/new' }, theme: { accent: '#FF5500', mode: 'dark' } },
    });
    expect(res.status).toBe(200);
    expect(res.body.code).toMatchObject({
      name: 'Renamed', slug: code.slug, hideFooter: true, style: { dots: 'rounded' },
      page: { data: { url: 'https://example.com/new' }, theme: { accent: '#ff5500', mode: 'dark' } },
    });

    const themeOnly = await agent.patch(`/api/codes/${code.id}`).send({ page: { theme: { mode: 'light' } } });
    expect(themeOnly.body.code.page).toEqual({ data: { url: 'https://example.com/new' }, theme: { accent: '#2563eb', mode: 'light' } });

    const bad = await agent.patch(`/api/codes/${code.id}`).send({ page: { data: { url: 'ftp://x.example' } } });
    expect(bad.status).toBe(400);
    expect(bad.body.error.fields).toEqual({ 'page.data.url': 'invalid_url' });

    const events = await ActivityEvent.findAll({ where: { userId: user.id } });
    const update = events.find((e) => e.action === 'qr.update');
    expect(update!.meta).toEqual({ fields: ['name', 'style', 'hideFooter'] });
    expect(events.filter((e) => e.action === 'page.update')).toHaveLength(2);
  });

  it('lists codes newest first with scan counts, and filters by type', async () => {
    const { agent } = await account(ctx);
    const first = (await agent.post('/api/codes').send(dynamic)).body.code;
    const second = (await agent.post('/api/codes').send(website)).body.code;
    await Scan.bulkCreate([{ qrCodeId: first.id, device: 'ios' }, { qrCodeId: first.id, device: 'android' }] as any[]);

    const list = (await agent.get('/api/codes')).body.codes;
    expect(list.map((c: { id: string }) => c.id)).toEqual([second.id, first.id]);
    expect(list.map((c: { scanCount: number }) => c.scanCount)).toEqual([0, 2]);
    expect(list[1].page.data).toEqual({ url: 'https://example.com/menu' });
    const filtered = (await agent.get('/api/codes?type=website')).body.codes;
    expect(filtered.map((c: { id: string }) => c.id)).toEqual([second.id]);
    expect((await agent.get('/api/codes?type=event')).status).toBe(400);
    expect((await agent.get(`/api/codes/${first.id}`)).body.code.scanCount).toBe(2);
  });

  it('toggles, records downloads and returns 30 days of scan stats', async () => {
    const { agent, user } = await account(ctx);
    const code = (await agent.post('/api/codes').send(dynamic)).body.code;
    expect((await agent.post(`/api/codes/${code.id}/toggle`).send({ active: false })).body.code.isActive).toBe(false);
    expect((await agent.post(`/api/codes/${code.id}/toggle`).send({ active: true })).body.code.isActive).toBe(true);
    expect((await agent.post(`/api/codes/${code.id}/toggle`).send({})).status).toBe(400);
    expect((await agent.post(`/api/codes/${code.id}/downloaded`).send({ format: 'svg' })).status).toBe(204);
    expect((await agent.post(`/api/codes/${code.id}/downloaded`).send({ format: 'exe' })).status).toBe(400);

    const now = Date.now();
    await Scan.bulkCreate([
      { qrCodeId: code.id, device: 'ios', scannedAt: new Date(now) },
      { qrCodeId: code.id, device: 'ios', scannedAt: new Date(now - 2 * DAY) },
      { qrCodeId: code.id, device: 'ios', scannedAt: new Date(now - 40 * DAY) },
    ] as any[]);
    const stats = (await agent.get(`/api/codes/${code.id}/stats`)).body.stats;
    expect(stats.total).toBe(3);
    expect(stats.days).toHaveLength(30);
    expect(stats.days[29]).toEqual({ date: new Date(now).toISOString().slice(0, 10), count: 1 });
    expect(stats.days.reduce((sum: number, d: { count: number }) => sum + d.count, 0)).toBe(2);

    const events = await ActivityEvent.findAll({ where: { userId: user.id }, order: [['createdAt', 'ASC']] });
    expect(events.filter((e) => e.action === 'qr.toggle').map((e) => e.meta)).toEqual([{ active: false }, { active: true }]);
    expect(events.find((e) => e.action === 'qr.download')!.meta).toEqual({ format: 'svg' });
  });

  it('deletes a code with its page and scans and records qr.delete', async () => {
    const { agent, user } = await account(ctx);
    const code = (await agent.post('/api/codes').send(dynamic)).body.code;
    await Scan.create({ qrCodeId: code.id, device: 'other' } as any);
    expect((await agent.delete(`/api/codes/${code.id}`)).status).toBe(204);
    expect(await Scan.count()).toBe(0);
    expect((await agent.get(`/api/codes/${code.id}`)).status).toBe(404);
    const deleted = await ActivityEvent.findOne({ where: { userId: user.id, action: 'qr.delete' } });
    expect(deleted!.meta).toEqual({ type: 'website_dynamic' });
  });
});
```

- [ ] **Step 6: Run it to verify it fails**

Run: `cd backend && npm run test:int -- codes`
Expected: FAIL; `/api/codes` returns 404.

- [ ] **Step 7: Implement the codes module**

`backend/src/qr-codes/code-view.ts`:
```ts
import type { Theme } from '../pages/page.types';
import { QrCode } from './qr-code.entity';
import type { QrKind, QrType } from './qr-types';

export interface CodeView {
  id: string;
  kind: QrKind;
  type: QrType;
  name: string;
  slug: string | null;
  url: string | null;
  content: Record<string, unknown>;
  style: Record<string, unknown>;
  isActive: boolean;
  hideFooter: boolean;
  page: { data: Record<string, unknown>; theme: Theme } | null;
  scanCount: number;
  createdAt: string;
  updatedAt: string;
}

export function toCodeView(code: QrCode, baseUrl: string, scanCount: number): CodeView {
  return {
    id: code.id,
    kind: code.kind,
    type: code.type,
    name: code.name,
    slug: code.slug,
    url: code.slug ? `${baseUrl}/s/${code.slug}` : null,
    content: code.content,
    style: code.style,
    isActive: code.isActive,
    hideFooter: code.hideFooter,
    page: code.page ? { data: code.page.data, theme: code.page.theme } : null,
    scanCount,
    createdAt: code.createdAt.toISOString(),
    updatedAt: code.updatedAt.toISOString(),
  };
}
```

`backend/src/qr-codes/dto/code.dto.ts`:
```ts
import { Allow, IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../auth/dto/transforms';
import { QR_TYPES } from '../qr-types';
import type { QrType } from '../qr-types';

export const DOWNLOAD_FORMATS = ['png', 'svg', 'pdf'] as const;
export type DownloadFormat = (typeof DOWNLOAD_FORMATS)[number];

// content, style and page are checked by the per-type rules in the service (they return dotted field paths).
export class CreateCodeDto {
  @IsIn(QR_TYPES, { message: 'Unknown QR code type' })
  type!: QrType;

  @Trim()
  @IsString({ message: 'Name is required' })
  @MinLength(1, { message: 'Name is required' })
  @MaxLength(120)
  name!: string;

  @Allow()
  content?: unknown;

  @Allow()
  style?: unknown;

  @Allow()
  page?: unknown;

  @IsOptional()
  @IsBoolean()
  hideFooter?: boolean;
}

export class UpdateCodeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1, { message: 'Name is required' })
  @MaxLength(120)
  name?: string;

  @Allow()
  content?: unknown;

  @Allow()
  style?: unknown;

  @Allow()
  page?: unknown;

  @IsOptional()
  @IsBoolean()
  hideFooter?: boolean;
}

export class ToggleCodeDto {
  @IsBoolean({ message: 'active must be true or false' })
  active!: boolean;
}

export class DownloadedDto {
  @IsOptional()
  @IsIn(DOWNLOAD_FORMATS)
  format?: DownloadFormat;
}

export class ListCodesDto {
  @IsOptional()
  @IsIn(QR_TYPES)
  type?: QrType;
}
```

`backend/src/qr-codes/qr-codes.service.ts`:
```ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ActivityService } from '../activity/activity.service';
import { Page } from '../pages/page.entity';
import { validatePageData } from '../pages/page-data';
import { validateTheme } from '../pages/theme';
import { PlansService } from '../plans/plans.service';
import { ScanStats, ScansService } from '../scans/scans.service';
import { FieldErrors, isPlainObject, isUuid, Validated } from '../shared/content/checker';
import { validateStyle } from '../shared/content/style';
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
      this.sequelize.transaction(async (transaction) => {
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

  private hostedCount(userId: string): Promise<number> {
    return this.codes.count({ where: { userId, kind: 'hosted' } });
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
```

`backend/src/qr-codes/qr-codes.controller.ts`:
```ts
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { CreateCodeDto, DownloadedDto, ListCodesDto, ToggleCodeDto, UpdateCodeDto } from './dto/code.dto';
import { QrCodesService } from './qr-codes.service';

@Controller('codes')
export class QrCodesController {
  constructor(private readonly codes: QrCodesService) {}

  @Get()
  async list(@CurrentUser() user: User, @Query() query: ListCodesDto) {
    return { codes: await this.codes.list(user, query.type) };
  }

  @Post()
  async create(@CurrentUser() user: User, @Body() dto: CreateCodeDto) {
    return { code: await this.codes.create(user, dto) };
  }

  @Get(':id')
  async get(@CurrentUser() user: User, @Param('id') id: string) {
    return { code: await this.codes.get(user, id) };
  }

  @Patch(':id')
  async update(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: UpdateCodeDto) {
    return { code: await this.codes.update(user, id, dto) };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('id') id: string) {
    await this.codes.remove(user, id);
  }

  @Post(':id/toggle')
  @HttpCode(200)
  async toggle(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: ToggleCodeDto) {
    return { code: await this.codes.toggle(user, id, dto.active) };
  }

  @Post(':id/downloaded')
  @HttpCode(204)
  async downloaded(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: DownloadedDto) {
    await this.codes.recordDownload(user, id, dto.format);
  }

  @Get(':id/stats')
  async stats(@CurrentUser() user: User, @Param('id') id: string) {
    return { stats: await this.codes.stats(user, id) };
  }
}
```

`backend/src/qr-codes/qr-codes.module.ts`:
```ts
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
```

`backend/src/app.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { DatabaseModule } from './shared/database/database.module';
import { validateEnv } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { ActivityModule } from './activity/activity.module';
import { UsersModule } from './users/users.module';
import { PlansModule } from './plans/plans.module';
import { MailModule } from './mail/mail.module';
import { AuthModule } from './auth/auth.module';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlerGuard } from './auth/guards/app-throttler.guard';
import { ScheduleModule } from '@nestjs/schedule';
import { AdminModule } from './admin/admin.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { UploadsModule } from './uploads/uploads.module';
import { ScansModule } from './scans/scans.module';
import { QrCodesModule } from './qr-codes/qr-codes.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
      exclude: ['/api/{*path}', '/s/{*path}', '/s-assets/{*path}'],
      serveStaticOptions: { fallthrough: true },
    }),
    DatabaseModule,
    HealthModule,
    UsersModule,
    ActivityModule,
    PlansModule,
    MailModule,
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ttl: 60_000, limit: 120 },
        // Always keyed by IP, even on routes whose default bucket is keyed by email.
        { name: 'ip', ttl: 3_600_000, limit: 2_000, getTracker: (req: Record<string, any>) => req.ip },
      ],
      skipIf: () => process.env.THROTTLE_DISABLED === 'true',
    }),
    AuthModule,
    ScheduleModule.forRoot(),
    SchedulerModule,
    AdminModule,
    UploadsModule,
    ScansModule,
    QrCodesModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
})
export class AppModule {}
```

- [ ] **Step 8: Run all suites to verify they pass**

Run: `cd backend && npx jest && npm run test:int`
Expected: PASS.

---

### Task 8: Saved styles

**Files:**
- Create: `backend/src/styles/dto/style.dto.ts`, `backend/src/styles/styles.service.ts`, `backend/src/styles/styles.controller.ts`, `backend/src/styles/styles.module.ts`
- Modify: `backend/src/app.module.ts`
- Test: `backend/test/styles.int-spec.ts`

**Interfaces:**
- Consumes: `SavedStyle` (Task 2), `validateStyle` (Task 5), `isUuid` (Task 1), `ActivityService.record`.
- Produces: `GET /api/styles → { styles: StyleView[] }` newest first; `POST /api/styles { name, style } → 201 { style: StyleView }`; `DELETE /api/styles/:id → 204`; `StyleView = { id, name, style, createdAt }`; `MAX_SAVED_STYLES = 50` (`409 LIMIT_REACHED` beyond it); activity `style.save { name }`.

- [ ] **Step 1: Write the failing test**

`backend/test/styles.int-spec.ts`:
```ts
import { randomUUID } from 'crypto';
import { ActivityEvent } from '../src/activity/activity-event.entity';
import { SavedStyle } from '../src/styles/saved-style.entity';
import { account } from './utils/accounts';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('saved styles', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('saves, lists and deletes my styles, on any plan, and records style.save', async () => {
    const { agent, user } = await account(ctx, { plan: 'expired' });
    const first = await agent.post('/api/styles').send({ name: ' Brand ', style: { dots: 'rounded', fg: '#111111' } });
    expect(first.status).toBe(201);
    expect(first.body.style).toMatchObject({ name: 'Brand', style: { dots: 'rounded', fg: '#111111' } });
    const second = (await agent.post('/api/styles').send({ name: 'Dark', style: {} })).body.style;

    const list = (await agent.get('/api/styles')).body.styles;
    expect(list.map((s: { id: string }) => s.id)).toEqual([second.id, first.body.style.id]);

    expect((await agent.delete(`/api/styles/${second.id}`)).status).toBe(204);
    expect((await agent.get('/api/styles')).body.styles).toHaveLength(1);
    const events = await ActivityEvent.findAll({ where: { userId: user.id, action: 'style.save' } });
    expect(events).toHaveLength(2);
    expect(events.map((e) => e.meta.name).sort()).toEqual(['Brand', 'Dark']);
  });

  it('rejects a style that is missing, not an object, or over 8 KB, and a missing name', async () => {
    const { agent } = await account(ctx);
    expect((await agent.post('/api/styles').send({ name: 'x' })).body.error.fields).toEqual({ style: 'invalid' });
    expect((await agent.post('/api/styles').send({ name: 'x', style: [1, 2] })).body.error.fields).toEqual({ style: 'invalid' });
    const big = await agent.post('/api/styles').send({ name: 'x', style: { a: 'x'.repeat(9000) } });
    expect(big.status).toBe(400);
    expect(big.body.error.fields).toEqual({ style: 'too_large' });
    const noName = await agent.post('/api/styles').send({ name: '  ', style: {} });
    expect(Object.keys(noName.body.error.fields)).toEqual(['name']);
    expect(await SavedStyle.count()).toBe(0);
  });

  it("cannot see or delete another user's style", async () => {
    const a = await account(ctx);
    const b = await account(ctx);
    const style = (await a.agent.post('/api/styles').send({ name: 'Mine', style: {} })).body.style;
    expect((await b.agent.get('/api/styles')).body.styles).toEqual([]);
    for (const id of [style.id, randomUUID(), 'not-a-uuid']) {
      const res = await b.agent.delete(`/api/styles/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
    expect(await SavedStyle.count()).toBe(1);
  });

  it('caps saved styles at 50 per user', async () => {
    const { agent, user } = await account(ctx);
    await SavedStyle.bulkCreate(Array.from({ length: 50 }, (_, i) => ({ userId: user.id, name: `S${i}`, style: {} })) as any[]);
    const res = await agent.post('/api/styles').send({ name: 'One more', style: {} });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LIMIT_REACHED');
  });

  it('needs a session', async () => {
    expect((await ctx.http().get('/api/styles')).status).toBe(401);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `cd backend && npm run test:int -- styles`
Expected: FAIL; `/api/styles` returns 404.

- [ ] **Step 3: Implement**

`backend/src/styles/dto/style.dto.ts`:
```ts
import { Allow, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../auth/dto/transforms';

export class CreateStyleDto {
  @Trim()
  @IsString({ message: 'Name is required' })
  @MinLength(1, { message: 'Name is required' })
  @MaxLength(60)
  name!: string;

  @Allow()
  style?: unknown;
}
```

`backend/src/styles/styles.service.ts`:
```ts
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ActivityService } from '../activity/activity.service';
import { isUuid } from '../shared/content/checker';
import { validateStyle } from '../shared/content/style';
import { AppError } from '../shared/errors/app-error';
import { User } from '../users/user.entity';
import { SavedStyle } from './saved-style.entity';

export const MAX_SAVED_STYLES = 50;

export interface StyleView {
  id: string;
  name: string;
  style: Record<string, unknown>;
  createdAt: string;
}

const toStyleView = (s: SavedStyle): StyleView => ({ id: s.id, name: s.name, style: s.style, createdAt: s.createdAt.toISOString() });

@Injectable()
export class StylesService {
  constructor(
    @InjectModel(SavedStyle) private readonly styles: typeof SavedStyle,
    private readonly activity: ActivityService,
  ) {}

  async list(user: User): Promise<StyleView[]> {
    const rows = await this.styles.findAll({ where: { userId: user.id }, order: [['createdAt', 'DESC']] });
    return rows.map(toStyleView);
  }

  async create(user: User, name: string, style: unknown): Promise<StyleView> {
    const checked = validateStyle(style);
    if (Object.keys(checked.errors).length) throw new AppError('VALIDATION_FAILED', 400, 'Invalid input', checked.errors);
    if ((await this.styles.count({ where: { userId: user.id } })) >= MAX_SAVED_STYLES) {
      throw new AppError('LIMIT_REACHED', 409, `You can save up to ${MAX_SAVED_STYLES} styles`);
    }
    const row = await this.styles.create({ userId: user.id, name, style: checked.value } as any);
    await this.activity.record({ userId: user.id, action: 'style.save', targetType: 'saved_style', targetId: row.id, meta: { name } });
    return toStyleView(row);
  }

  async remove(user: User, id: string): Promise<void> {
    const row = isUuid(id) ? await this.styles.findOne({ where: { id: id.toLowerCase(), userId: user.id } }) : null;
    if (!row) throw new AppError('NOT_FOUND', 404, 'Style not found');
    await row.destroy();
  }
}
```

`backend/src/styles/styles.controller.ts`:
```ts
import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { CreateStyleDto } from './dto/style.dto';
import { StylesService } from './styles.service';

@Controller('styles')
export class StylesController {
  constructor(private readonly styles: StylesService) {}

  @Get()
  async list(@CurrentUser() user: User) {
    return { styles: await this.styles.list(user) };
  }

  @Post()
  async create(@CurrentUser() user: User, @Body() dto: CreateStyleDto) {
    return { style: await this.styles.create(user, dto.name, dto.style) };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('id') id: string) {
    await this.styles.remove(user, id);
  }
}
```

`backend/src/styles/styles.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { StylesController } from './styles.controller';
import { StylesService } from './styles.service';

@Module({ imports: [ActivityModule], controllers: [StylesController], providers: [StylesService] })
export class StylesModule {}
```

`backend/src/app.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { DatabaseModule } from './shared/database/database.module';
import { validateEnv } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { ActivityModule } from './activity/activity.module';
import { UsersModule } from './users/users.module';
import { PlansModule } from './plans/plans.module';
import { MailModule } from './mail/mail.module';
import { AuthModule } from './auth/auth.module';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlerGuard } from './auth/guards/app-throttler.guard';
import { ScheduleModule } from '@nestjs/schedule';
import { AdminModule } from './admin/admin.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { UploadsModule } from './uploads/uploads.module';
import { ScansModule } from './scans/scans.module';
import { QrCodesModule } from './qr-codes/qr-codes.module';
import { StylesModule } from './styles/styles.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
      exclude: ['/api/{*path}', '/s/{*path}', '/s-assets/{*path}'],
      serveStaticOptions: { fallthrough: true },
    }),
    DatabaseModule,
    HealthModule,
    UsersModule,
    ActivityModule,
    PlansModule,
    MailModule,
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ttl: 60_000, limit: 120 },
        // Always keyed by IP, even on routes whose default bucket is keyed by email.
        { name: 'ip', ttl: 3_600_000, limit: 2_000, getTracker: (req: Record<string, any>) => req.ip },
      ],
      skipIf: () => process.env.THROTTLE_DISABLED === 'true',
    }),
    AuthModule,
    ScheduleModule.forRoot(),
    SchedulerModule,
    AdminModule,
    UploadsModule,
    ScansModule,
    QrCodesModule,
    StylesModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
})
export class AppModule {}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd backend && npm run test:int`
Expected: PASS.

---
### Task 9: Request helpers, scan de-duplication, vCard builder, report input

**Files:**
- Create: `backend/src/scans/scan-deduper.ts` (+ `scan-deduper.spec.ts`)
- Create: `backend/src/public/request-info.ts` (+ `request-info.spec.ts`)
- Create: `backend/src/public/vcard.ts` (+ `vcard.spec.ts`)
- Create: `backend/src/public/report-input.ts` (+ `report-input.spec.ts`)

**Interfaces:**
- Consumes: `Device` (Task 2), `REPORT_REASONS`, `ReportReason` (Task 2), `LOCALES`, `Locale`, `isSafeUrl`, `isPlainObject`, `HTTPS_ONLY`, `WEB_SCHEMES` (Task 1).
- Produces: `class ScanDeduper(windowMs, maxEntries = 10_000) { shouldRecord(key: string, now: number): boolean; size: number }` (a repeat inside the window does not extend it; memory stays bounded).
- Produces: `deviceFromUa(ua?): Device` (bots and link previews count as `other`); `countryFrom(header?): string | null` (two letters, `XX`/`T1` → null); `referrerFrom(header?): string | null` (≤ 500 chars); `pickLocale(query: unknown, acceptLanguage: string | undefined, fallback: Locale): Locale`; `appStoreRedirect(data, device): string | null`.
- Produces: `escapeVcardText(v)`, `foldLine(line)` (75 octets, continuation lines start with a space, never splits a character), `buildVcard(input: VcardInput): string` (vCard 3.0, CRLF), `vcardFromPage(data): VcardInput`.
- Produces: `parseReport(body: unknown): { reason: ReportReason; details: string | null } | null`, `MAX_REPORT_DETAILS = 1000`.

- [ ] **Step 1: Write the failing tests**

`backend/src/scans/scan-deduper.spec.ts`:
```ts
import { ScanDeduper } from './scan-deduper';

describe('ScanDeduper', () => {
  it('lets the first scan through and drops repeats from the same slug and IP for 30 seconds', () => {
    const d = new ScanDeduper(30_000);
    expect(d.shouldRecord('abc|1.1.1.1', 0)).toBe(true);
    expect(d.shouldRecord('abc|1.1.1.1', 29_999)).toBe(false);
    expect(d.shouldRecord('abc|2.2.2.2', 10)).toBe(true);
    expect(d.shouldRecord('xyz|1.1.1.1', 10)).toBe(true);
    expect(d.shouldRecord('abc|1.1.1.1', 30_000)).toBe(true);
  });

  it('does not extend the window on a dropped repeat', () => {
    const d = new ScanDeduper(30_000);
    d.shouldRecord('k', 0);
    expect(d.shouldRecord('k', 20_000)).toBe(false);
    expect(d.shouldRecord('k', 30_000)).toBe(true);
  });

  it('stays bounded under a flood of new visitors', () => {
    const d = new ScanDeduper(30_000, 100);
    for (let i = 0; i < 1000; i++) d.shouldRecord(`k${i}`, i);
    expect(d.size).toBeLessThanOrEqual(100);
    expect(d.shouldRecord('k999', 1000)).toBe(false);
  });
});
```

`backend/src/public/request-info.spec.ts`:
```ts
import { appStoreRedirect, countryFrom, deviceFromUa, pickLocale, referrerFrom } from './request-info';

describe('deviceFromUa', () => {
  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1', 'ios'],
    ['Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15', 'ios'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36', 'android'],
    ['Mozilla/5.0 (Linux; Android 13; Cubot X50) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36', 'android'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36', 'desktop'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15', 'desktop'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0', 'desktop'],
    ['Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 (compatible; Googlebot/2.1)', 'other'],
    ['WhatsApp/2.23.20.0 A', 'other'],
    ['facebookexternalhit/1.1', 'other'],
    ['curl/8.4.0', 'other'],
  ])('%s', (ua, device) => expect(deviceFromUa(ua)).toBe(device));

  it('treats a missing user agent as other', () => {
    expect(deviceFromUa(undefined)).toBe('other');
  });
});

describe('countryFrom and referrerFrom', () => {
  it('keeps two-letter Cloudflare countries only', () => {
    expect(countryFrom('eg')).toBe('EG');
    expect(countryFrom(' SA ')).toBe('SA');
    expect(countryFrom('XX')).toBeNull();
    expect(countryFrom('T1')).toBeNull();
    expect(countryFrom('EGY')).toBeNull();
    expect(countryFrom(undefined)).toBeNull();
  });

  it('caps the referrer at 500 characters', () => {
    expect(referrerFrom('https://instagram.com/')).toBe('https://instagram.com/');
    expect(referrerFrom(`https://x.com/${'a'.repeat(600)}`)).toHaveLength(500);
    expect(referrerFrom('')).toBeNull();
    expect(referrerFrom(undefined)).toBeNull();
  });
});

describe('pickLocale', () => {
  it('prefers ?lang, then Accept-Language by quality, then the fallback', () => {
    expect(pickLocale('ar', 'en-US,en;q=0.9', 'en')).toBe('ar');
    expect(pickLocale('AR', undefined, 'en')).toBe('ar');
    expect(pickLocale('fr', 'ar-EG,ar;q=0.9', 'en')).toBe('ar');
    expect(pickLocale(undefined, 'fr-FR,ar;q=0.8,en;q=0.9', 'ar')).toBe('en');
    expect(pickLocale(undefined, 'en;q=0, ar;q=0.1', 'en')).toBe('ar');
    expect(pickLocale(undefined, '*', 'ar')).toBe('ar');
    expect(pickLocale(['ar', 'en'], 'fr', 'en')).toBe('en');
    expect(pickLocale(undefined, undefined, 'ar')).toBe('ar');
  });
});

describe('appStoreRedirect', () => {
  const data = { iosUrl: 'https://apps.apple.com/app/id1', androidUrl: 'https://play.google.com/store/apps/details?id=x' };

  it('sends phones to their own store and everyone else to the page', () => {
    expect(appStoreRedirect(data, 'ios')).toBe(data.iosUrl);
    expect(appStoreRedirect(data, 'android')).toBe(data.androidUrl);
    expect(appStoreRedirect(data, 'desktop')).toBeNull();
    expect(appStoreRedirect(data, 'other')).toBeNull();
  });

  it('shows the page when the phone has no link or the link is unsafe', () => {
    expect(appStoreRedirect({ androidUrl: data.androidUrl }, 'ios')).toBeNull();
    expect(appStoreRedirect({ iosUrl: 'javascript:alert(1)' }, 'ios')).toBeNull();
  });
});
```

`backend/src/public/vcard.spec.ts`:
```ts
import { buildVcard, escapeVcardText, foldLine, vcardFromPage } from './vcard';

describe('vCard', () => {
  it('escapes backslashes, commas, semicolons and newlines', () => {
    expect(escapeVcardText('a\\b,c;d\ne\r\nf')).toBe('a\\\\b\\,c\\;d\\ne\\nf');
  });

  it('leaves short lines alone and folds ASCII at exactly 75 octets', () => {
    expect(foldLine('FN:Ana')).toBe('FN:Ana');
    const parts = foldLine('X'.repeat(160)).split('\r\n');
    expect(parts.map((p) => p.length)).toEqual([75, 75, 12]);
    expect(parts.slice(1).every((p) => p.startsWith(' '))).toBe(true);
  });

  it('folds Arabic text by octets without splitting a character', () => {
    const line = `NOTE:${'مرحبا بكم '.repeat(20)}`;
    const parts = foldLine(line).split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) {
      expect(Buffer.byteLength(part, 'utf8')).toBeLessThanOrEqual(75);
      expect(Buffer.from(part, 'utf8').toString('utf8')).toBe(part);
      expect(part).not.toContain('\uFFFD');
    }
    expect(parts.map((p, i) => (i === 0 ? p : p.slice(1))).join('')).toBe(line);
  });

  it('builds a vCard 3.0 with CRLF line endings', () => {
    const card = buildVcard({
      name: 'Ana Ali', jobTitle: 'Designer', company: 'Studio; Co', phones: ['+20 100 000 0000'], emails: ['ana@x.com'],
      website: 'https://ana.dev/a,b', address: '1 Nile St, Cairo', note: 'Line 1\nLine 2',
    });
    expect(card).toBe([
      'BEGIN:VCARD', 'VERSION:3.0', 'N:;Ana Ali;;;', 'FN:Ana Ali', 'ORG:Studio\\; Co', 'TITLE:Designer',
      'TEL;TYPE=CELL:+20 100 000 0000', 'EMAIL;TYPE=INTERNET:ana@x.com', 'URL:https://ana.dev/a,b',
      'ADR;TYPE=WORK:;;1 Nile St\\, Cairo;;;;', 'NOTE:Line 1\\nLine 2', 'END:VCARD', '',
    ].join('\r\n'));
  });

  it('omits empty fields and cannot be broken out of with newlines', () => {
    expect(buildVcard({ name: 'A' })).toBe('BEGIN:VCARD\r\nVERSION:3.0\r\nN:;A;;;\r\nFN:A\r\nEND:VCARD\r\n');
    const card = buildVcard({ name: 'A\r\nEND:VCARD\r\nBEGIN:VCARD' });
    expect(card.match(/^BEGIN:VCARD$/gm)).toHaveLength(1);
  });

  it('reads a page safely, dropping junk and unsafe links', () => {
    expect(vcardFromPage({ name: 'Ana', phones: ['+201', 7, ''], emails: 'x', website: 'javascript:alert(1)', note: 5 })).toEqual({
      name: 'Ana', jobTitle: undefined, company: undefined, phones: ['+201'], emails: [], website: undefined, address: undefined, note: undefined,
    });
  });
});
```

`backend/src/public/report-input.spec.ts`:
```ts
import { parseReport } from './report-input';

describe('parseReport', () => {
  it('accepts a known reason with optional details', () => {
    expect(parseReport({ reason: 'scam', details: '  Fake bank page ' })).toEqual({ reason: 'scam', details: 'Fake bank page' });
    expect(parseReport({ reason: 'other' })).toEqual({ reason: 'other', details: null });
  });

  it('rejects an unknown or missing reason', () => {
    expect(parseReport({ reason: 'spam' })).toBeNull();
    expect(parseReport({ reason: ['scam'] })).toBeNull();
    expect(parseReport({})).toBeNull();
    expect(parseReport(undefined)).toBeNull();
  });

  it('caps details at 1000 characters and ignores non-text details', () => {
    expect(parseReport({ reason: 'scam', details: 'x'.repeat(1500) })!.details).toHaveLength(1000);
    expect(parseReport({ reason: 'scam', details: ['a', 'b'] })!.details).toBeNull();
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `cd backend && npx jest src/scans src/public`
Expected: FAIL with "Cannot find module" for each new file.

- [ ] **Step 3: Implement**

`backend/src/scans/scan-deduper.ts`:
```ts
/**
 * Remembers when a (slug, IP) key last produced a counted scan, in memory only.
 * A repeat inside the window is dropped and does not extend the window.
 */
export class ScanDeduper {
  private readonly seen = new Map<string, number>();

  constructor(
    private readonly windowMs: number,
    private readonly maxEntries = 10_000,
  ) {}

  get size(): number {
    return this.seen.size;
  }

  shouldRecord(key: string, now: number): boolean {
    const last = this.seen.get(key);
    if (last !== undefined && now - last < this.windowMs) return false;
    this.seen.delete(key);
    this.seen.set(key, now);
    if (this.seen.size > this.maxEntries) this.prune(now);
    return true;
  }

  private prune(now: number): void {
    for (const [key, at] of this.seen) {
      if (now - at >= this.windowMs) this.seen.delete(key);
    }
    // Still too many (a flood inside one window): forget the oldest first. Map keeps insertion order.
    for (const key of this.seen.keys()) {
      if (this.seen.size <= this.maxEntries) break;
      this.seen.delete(key);
    }
  }
}
```

`backend/src/public/request-info.ts`:
```ts
import type { Device } from '../scans/scan.entity';
import { HTTPS_ONLY, isSafeUrl } from '../shared/content/checker';
import { LOCALES } from '../users/user.types';
import type { Locale } from '../users/user.types';

// Crawlers and link-preview fetchers (WhatsApp, Facebook) are not people scanning a code.
const BOT_RE = /googlebot|bingbot|crawler|spider|\bbot\b|curl\/|wget\/|python-requests|okhttp|facebookexternalhit|whatsapp/i;

export function deviceFromUa(ua: string | undefined): Device {
  if (!ua) return 'other';
  if (BOT_RE.test(ua)) return 'other';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  if (/Windows NT|Macintosh|X11|CrOS/i.test(ua)) return 'desktop';
  return 'other';
}

/** Cloudflare's CF-IPCountry; XX (unknown) and T1 (Tor) are not countries. */
export function countryFrom(header: string | undefined): string | null {
  const value = (header ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(value) && value !== 'XX' ? value : null;
}

export const MAX_REFERRER = 500;

export function referrerFrom(header: string | undefined): string | null {
  const value = (header ?? '').trim();
  return value ? value.slice(0, MAX_REFERRER) : null;
}

const isLocale = (value: string): value is Locale => (LOCALES as string[]).includes(value);

export function pickLocale(query: unknown, acceptLanguage: string | undefined, fallback: Locale): Locale {
  if (typeof query === 'string' && isLocale(query.toLowerCase())) return query.toLowerCase() as Locale;
  const ranked = (acceptLanguage ?? '')
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return { lang: tag.trim().toLowerCase().split('-')[0], q: q ? parseFloat(q.slice(2)) : 1, index };
    })
    .filter((entry) => entry.lang && !Number.isNaN(entry.q) && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  const hit = ranked.find((entry) => isLocale(entry.lang));
  return hit ? (hit.lang as Locale) : fallback;
}

/** iPhones go to the App Store and Android phones to Google Play; everyone else sees the page. */
export function appStoreRedirect(data: Record<string, unknown>, device: Device): string | null {
  const url = device === 'ios' ? data.iosUrl : device === 'android' ? data.androidUrl : undefined;
  return isSafeUrl(url, HTTPS_ONLY) ? url : null;
}
```

`backend/src/public/vcard.ts`:
```ts
import { isSafeUrl, WEB_SCHEMES } from '../shared/content/checker';

export interface VcardInput {
  name: string;
  jobTitle?: string;
  company?: string;
  phones?: string[];
  emails?: string[];
  website?: string;
  address?: string;
  note?: string;
}

/** RFC 2426 text escaping. */
export function escapeVcardText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

/** Folds a content line at 75 octets; continuation lines start with one space. Never splits a code point. */
export function foldLine(line: string): string {
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const size = Buffer.byteLength(ch, 'utf8');
    if (bytes + size > limit) {
      out.push(current);
      current = '';
      bytes = 0;
      limit = 74;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n ');
}

export function buildVcard(input: VcardInput): string {
  const e = escapeVcardText;
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:;${e(input.name)};;;`, `FN:${e(input.name)}`];
  if (input.company) lines.push(`ORG:${e(input.company)}`);
  if (input.jobTitle) lines.push(`TITLE:${e(input.jobTitle)}`);
  for (const phone of input.phones ?? []) lines.push(`TEL;TYPE=CELL:${e(phone)}`);
  for (const email of input.emails ?? []) lines.push(`EMAIL;TYPE=INTERNET:${e(email)}`);
  // URL is a URI value, not text, so it is not escaped; validated URLs contain no line breaks.
  if (input.website) lines.push(`URL:${input.website}`);
  if (input.address) lines.push(`ADR;TYPE=WORK:;;${e(input.address)};;;;`);
  if (input.note) lines.push(`NOTE:${e(input.note)}`);
  lines.push('END:VCARD');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const strs = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim()) : [];

export function vcardFromPage(data: Record<string, unknown>): VcardInput {
  return {
    name: str(data.name) ?? '',
    jobTitle: str(data.jobTitle),
    company: str(data.company),
    phones: strs(data.phones),
    emails: strs(data.emails),
    website: isSafeUrl(data.website, WEB_SCHEMES) ? data.website : undefined,
    address: str(data.address),
    note: str(data.note),
  };
}
```

`backend/src/public/report-input.ts`:
```ts
import { REPORT_REASONS } from '../reports/abuse-report.entity';
import type { ReportReason } from '../reports/abuse-report.entity';
import { isPlainObject } from '../shared/content/checker';

export const MAX_REPORT_DETAILS = 1000;

export interface ReportInput {
  reason: ReportReason;
  details: string | null;
}

export function parseReport(body: unknown): ReportInput | null {
  if (!isPlainObject(body)) return null;
  const reason = body.reason;
  if (typeof reason !== 'string' || !(REPORT_REASONS as readonly string[]).includes(reason)) return null;
  const details = typeof body.details === 'string' ? body.details.trim().slice(0, MAX_REPORT_DETAILS) : '';
  return { reason: reason as ReportReason, details: details || null };
}
```

- [ ] **Step 4: Run them to verify they pass**

Run: `cd backend && npx jest`
Expected: PASS.

---

### Task 10: Hosted page templates, messages and the copy script

**Files:**
- Create: `backend/src/public/i18n/messages.ts`
- Create: `backend/src/public/templates/styles.ts`, `parts.ts`, `layout.ts`, `hosted-pages.ts`, `status-pages.ts`
- Create: `backend/src/public/assets/page-js.ts`
- Test: `backend/src/public/templates/templates.spec.ts`

**Interfaces:**
- Consumes: `html`, `raw`, `SafeHtml` (Task 1); `isSafeUrl`, `isUuid`, `HTTPS_ONLY`, `WEB_SCHEMES` (Task 1); `Theme`, `DEFAULT_THEME`, `HEX_COLOR_RE` (Task 2); `MAPS_EMBED_PREFIX` (Task 5); `uploadUrl` (Task 6); `REPORT_REASONS` (Task 2).
- Produces: `MESSAGES`, `MessageKey`, `Translate`, `translator(locale): Translate` (same keys in `en` and `ar`, enforced by the type).
- Produces: `STYLES` (all page CSS, one place to restyle); `layout(opts: LayoutOptions): string`; `onAccent(hex): '#ffffff' | '#111111'`.
- Produces: `renderHostedPage(ctx: HostedPageContext): string` with `HostedPageContext = { type: HostedType; slug: string; data: Record<string, unknown>; theme: Theme; locale: Locale; brand: boolean; baseUrl: string }`.
- Produces: `renderStatusPage(kind: 'notFound'|'inactive'|'error', locale, baseUrl): string`; `renderReportForm({ slug, locale, baseUrl, error?, details? }): string`; `renderReportThanks({ slug, locale, baseUrl }): string`.
- Produces: `PAGE_JS` (served at `/s-assets/page.js`; only wires `[data-copy]` buttons).
- Every page links `/s-assets/page.js`, shows "Report this page" (`/s/<slug>/report?lang=<locale>`), and shows "Made with Scanvas" when `brand` is true. Templates re-check URLs, upload ids, the accent colour and the map embed prefix, so bad data that reached the database is dropped, not rendered.

- [ ] **Step 1: Write the failing test**

`backend/src/public/templates/templates.spec.ts`:
```ts
import { DEFAULT_THEME } from '../../pages/page.types';
import { PAGE_JS } from '../assets/page-js';
import { renderHostedPage } from './hosted-pages';
import { onAccent } from './layout';
import { renderReportForm, renderReportThanks, renderStatusPage } from './status-pages';

const IMG = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';
const PDF = '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b';
const base = { slug: 'abc2345', theme: DEFAULT_THEME, locale: 'en' as const, brand: true, baseUrl: 'https://scanvas.test' };

describe('hosted page templates', () => {
  // Review Focus 1
  it('escapes user text everywhere', () => {
    const evil = `<script>alert(1)</script>"'><img src=x onerror=alert(1)>`;
    const out = renderHostedPage({ ...base, type: 'vcard', data: { name: evil, jobTitle: evil, note: evil, phones: [evil], address: evil } });
    expect(out).not.toContain('<script>alert');
    expect(out).not.toContain('<img src=x');
    expect(out).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('never renders unsafe links, even if they reached the database', () => {
    const out = renderHostedPage({
      ...base, type: 'portfolio',
      data: { name: 'A', links: [{ label: 'bad', url: 'javascript:alert(1)' }], social: [{ network: 'x', url: 'javascript:alert(2)' }], gallery: ['../../etc/passwd'] },
    });
    expect(out).not.toContain('javascript:');
    expect(out).not.toContain('etc/passwd');
  });

  it('drops a bad accent colour instead of writing it into the CSS', () => {
    const out = renderHostedPage({ ...base, type: 'pdf', theme: { accent: 'red}</style><script>alert(1)</script>', mode: 'light' }, data: { title: 'x' } });
    expect(out).toContain('--accent:#2563eb');
    expect(out).not.toContain('<script>alert');
  });

  it('writes Arabic pages right-to-left with Arabic labels', () => {
    const out = renderHostedPage({ ...base, locale: 'ar', type: 'vcard', data: { name: 'أحمد' } });
    expect(out).toContain('<html lang="ar" dir="rtl"');
    expect(out).toContain('حفظ جهة الاتصال');
    expect(out).toContain('href="/s/abc2345/report?lang=ar"');
  });

  it('shows Made with Scanvas unless the brand is hidden, and always the report link', () => {
    const shown = renderHostedPage({ ...base, type: 'pdf', data: { title: 'x' } });
    expect(shown).toContain('Made with Scanvas');
    expect(shown).toContain('href="https://scanvas.test/"');
    expect(shown).toContain('href="/s/abc2345/report?lang=en"');
    const hidden = renderHostedPage({ ...base, brand: false, type: 'pdf', data: { title: 'x' } });
    expect(hidden).not.toContain('Made with Scanvas');
    expect(hidden).toContain('Report this page');
  });

  it('applies the theme and loads only the copy script', () => {
    const out = renderHostedPage({ ...base, theme: { accent: '#FACC15', mode: 'dark' }, type: 'pdf', data: { title: 'x' } });
    expect(out).toContain('data-mode="dark"');
    expect(out).toContain('--accent:#facc15;--on-accent:#111111');
    expect(out.match(/<script/g)).toHaveLength(1);
    expect(out).toContain('<script src="/s-assets/page.js" defer></script>');
  });

  it('renders the pdf page', () => {
    const out = renderHostedPage({ ...base, type: 'pdf', data: { fileId: PDF, title: 'Dinner menu', description: 'Served 6 to 11', coverId: IMG } });
    expect(out).toContain(`href="/s-assets/u/${PDF}"`);
    expect(out).toContain('Open PDF');
    expect(out).toContain(`src="/s-assets/u/${IMG}"`);
    expect(out).toContain('<title>Dinner menu</title>');
  });

  it('renders the app store page with both store buttons', () => {
    const out = renderHostedPage({
      ...base, type: 'app_store',
      data: { appName: 'Scanvas', iosUrl: 'https://apps.apple.com/app/id1', androidUrl: 'https://play.google.com/store/apps/details?id=io.scanvas' },
    });
    expect(out).toContain('href="https://apps.apple.com/app/id1"');
    expect(out).toContain('Download on the App Store');
    expect(out).toContain('href="https://play.google.com/store/apps/details?id=io.scanvas"');
    expect(out).toContain('Get it on Google Play');
  });

  it('renders the business card with call, copy and save-contact actions', () => {
    const out = renderHostedPage({
      ...base, type: 'vcard',
      data: { name: 'Ana Ali', jobTitle: 'Designer', company: 'Studio', phones: ['+20 100 000 0000'], emails: ['ana@x.com'], website: 'https://ana.dev' },
    });
    expect(out).toContain('href="/s/abc2345/contact.vcf"');
    expect(out).toContain('href="tel:+201000000000"');
    expect(out).toContain('data-copy="+20 100 000 0000"');
    expect(out).toContain('href="mailto:ana@x.com"');
    expect(out).toContain('Designer · Studio');
  });

  it('renders the portfolio with links and a gallery', () => {
    const out = renderHostedPage({
      ...base, type: 'portfolio',
      data: { name: 'Ana', headline: 'Designer', bio: 'Hello', links: [{ label: 'Dribbble', url: 'https://dribbble.com/ana' }], gallery: [IMG, IMG, IMG] },
    });
    expect(out).toContain('href="https://dribbble.com/ana"');
    expect(out.match(/src="\/s-assets\/u\//g)).toHaveLength(3);
  });

  it('renders the payment page like the Taweena page', () => {
    const out = renderHostedPage({
      ...base, type: 'payment',
      data: {
        businessName: 'Taweena', logoId: IMG,
        methods: [
          { kind: 'instapay', address: 'taweena@instapay', link: 'https://ipn.eg/S/taweena' },
          { kind: 'wallet', provider: 'vodafone', number: '01000000000' },
          { kind: 'bank', bankName: 'CIB', accountName: 'Taweena LLC', accountNumber: 'EG380019000500000000263180002' },
          { kind: 'cash', note: 'Pay at the counter' },
        ],
        branches: [{ name: 'Zamalek', mapsUrl: 'https://maps.app.goo.gl/x', embedUrl: 'https://www.google.com/maps/embed?pb=!1m18', reviewUrl: 'https://g.page/r/x/review' }],
        social: [{ network: 'instagram', url: 'https://instagram.com/taweena' }],
        footerNote: 'Thank you for visiting',
      },
    });
    expect(out).toContain(`src="/s-assets/u/${IMG}"`);
    expect(out).toContain('data-copy="taweena@instapay"');
    expect(out).toContain('href="https://ipn.eg/S/taweena"');
    expect(out).toContain('Vodafone Cash');
    expect(out).toContain('data-copy="01000000000"');
    expect(out).toContain('data-copy="EG380019000500000000263180002"');
    expect(out).toContain('Pay at the counter');
    expect(out).toContain('<iframe class="map" src="https://www.google.com/maps/embed?pb=!1m18"');
    expect(out).toContain('href="https://maps.app.goo.gl/x"');
    expect(out).toContain('Directions');
    expect(out).toContain('href="https://g.page/r/x/review"');
    expect(out).toContain('Instagram');
    expect(out).toContain('Thank you for visiting');
  });

  it('leaves out a map embed that is not a Google Maps embed', () => {
    const out = renderHostedPage({
      ...base, type: 'payment',
      data: { businessName: 'T', methods: [{ kind: 'cash' }], branches: [{ name: 'A', mapsUrl: 'https://maps.google.com', embedUrl: 'https://evil.example/maps/embed' }] },
    });
    expect(out).not.toContain('<iframe');
  });

  it('picks readable text for the accent colour', () => {
    expect(onAccent('#2563eb')).toBe('#ffffff');
    expect(onAccent('#facc15')).toBe('#111111');
    expect(onAccent('#000000')).toBe('#ffffff');
  });
});

describe('status and report pages', () => {
  it('renders not found, inactive and error pages in both languages', () => {
    expect(renderStatusPage('notFound', 'en', '')).toContain('Page not found');
    expect(renderStatusPage('notFound', 'ar', '')).toContain('dir="rtl"');
    expect(renderStatusPage('notFound', 'ar', '')).toContain('الصفحة غير موجودة');
    expect(renderStatusPage('inactive', 'en', '')).toContain('This code is inactive');
    expect(renderStatusPage('inactive', 'ar', '')).toContain('هذا الرمز غير مفعّل');
    expect(renderStatusPage('error', 'en', '')).toContain('Something went wrong');
    expect(renderStatusPage('error', 'ar', '')).toContain('حدث خطأ ما');
  });

  it('report form posts back to the slug and escapes what was typed', () => {
    const out = renderReportForm({ slug: 'abc2345', locale: 'en', baseUrl: '', error: true, details: '</textarea><script>x</script>' });
    expect(out).toContain('action="/s/abc2345/report?lang=en"');
    expect(out).toContain('value="scam"');
    expect(out).toContain('Please choose a reason.');
    expect(out).not.toContain('</textarea><script>');
    expect(renderReportThanks({ slug: 'abc2345', locale: 'ar', baseUrl: '' })).toContain('شكراً لك');
  });
});

describe('page.js', () => {
  it('only wires copy buttons', () => {
    expect(PAGE_JS).toContain('data-copy');
    expect(PAGE_JS).not.toMatch(/eval|innerHTML|fetch\(|XMLHttpRequest/);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `cd backend && npx jest src/public/templates`
Expected: FAIL with "Cannot find module '../assets/page-js'".

- [ ] **Step 3: Messages**

`backend/src/public/i18n/messages.ts`:
```ts
import type { Locale } from '../../users/user.types';

// Scanvas's own labels on hosted pages. Users write their page content in any language.
const en = {
  'page.madeWith': 'Made with Scanvas',
  'page.report': 'Report this page',
  'page.copy': 'Copy',
  'page.copied': 'Copied',
  'page.open': 'Open',
  'page.openPdf': 'Open PDF',
  'page.appStore': 'Download on the App Store',
  'page.googlePlay': 'Get it on Google Play',
  'page.saveContact': 'Save contact',
  'page.call': 'Call',
  'page.email': 'Email',
  'page.website': 'Website',
  'page.address': 'Address',
  'page.gallery': 'Gallery',
  'page.paymentMethods': 'Payment methods',
  'page.branches': 'Branches',
  'page.directions': 'Directions',
  'page.review': 'Leave a review',
  'page.followUs': 'Follow us',
  'method.instapay': 'InstaPay',
  'method.wallet': 'Mobile wallet',
  'method.bank': 'Bank transfer',
  'method.cash': 'Cash',
  'wallet.vodafone': 'Vodafone Cash',
  'wallet.orange': 'Orange Cash',
  'wallet.etisalat': 'Etisalat Cash',
  'wallet.we': 'WE Pay',
  'bank.name': 'Bank',
  'bank.accountName': 'Account name',
  'bank.accountNumber': 'Account number / IBAN',
  'status.notFound.title': 'Page not found',
  'status.notFound.body': 'This QR code does not lead to a page. Check the code and try again.',
  'status.inactive.title': 'This code is inactive',
  'status.inactive.body': 'The owner has switched this QR code off.',
  'status.error.title': 'Something went wrong',
  'status.error.body': 'Please try again in a moment.',
  'report.title': 'Report this page',
  'report.intro': 'Tell us what is wrong with this page. We review every report.',
  'report.reason': 'Reason',
  'report.reason.phishing': 'Phishing or a fake sign-in page',
  'report.reason.scam': 'Scam or fraud',
  'report.reason.malware': 'Malware or a harmful download',
  'report.reason.illegal': 'Illegal or offensive content',
  'report.reason.other': 'Something else',
  'report.details': 'Details (optional)',
  'report.submit': 'Send report',
  'report.invalid': 'Please choose a reason.',
  'report.thanks.title': 'Thank you',
  'report.thanks.body': 'We received your report and will review it.',
};

export type MessageKey = keyof typeof en;

const ar: Record<MessageKey, string> = {
  'page.madeWith': 'صُنع باستخدام Scanvas',
  'page.report': 'الإبلاغ عن هذه الصفحة',
  'page.copy': 'نسخ',
  'page.copied': 'تم النسخ',
  'page.open': 'فتح',
  'page.openPdf': 'فتح ملف PDF',
  'page.appStore': 'حمّل التطبيق من App Store',
  'page.googlePlay': 'حمّل التطبيق من Google Play',
  'page.saveContact': 'حفظ جهة الاتصال',
  'page.call': 'اتصال',
  'page.email': 'البريد الإلكتروني',
  'page.website': 'الموقع الإلكتروني',
  'page.address': 'العنوان',
  'page.gallery': 'معرض الصور',
  'page.paymentMethods': 'طرق الدفع',
  'page.branches': 'الفروع',
  'page.directions': 'الاتجاهات',
  'page.review': 'اكتب تقييمك',
  'page.followUs': 'تابعنا',
  'method.instapay': 'إنستاباي',
  'method.wallet': 'محفظة إلكترونية',
  'method.bank': 'تحويل بنكي',
  'method.cash': 'الدفع نقداً',
  'wallet.vodafone': 'فودافون كاش',
  'wallet.orange': 'أورنج كاش',
  'wallet.etisalat': 'اتصالات كاش',
  'wallet.we': 'وي باي',
  'bank.name': 'البنك',
  'bank.accountName': 'اسم الحساب',
  'bank.accountNumber': 'رقم الحساب / IBAN',
  'status.notFound.title': 'الصفحة غير موجودة',
  'status.notFound.body': 'رمز QR هذا لا يؤدي إلى أي صفحة. تأكد من الرمز وحاول مرة أخرى.',
  'status.inactive.title': 'هذا الرمز غير مفعّل',
  'status.inactive.body': 'قام صاحب الرمز بإيقاف تشغيله.',
  'status.error.title': 'حدث خطأ ما',
  'status.error.body': 'من فضلك حاول مرة أخرى بعد قليل.',
  'report.title': 'الإبلاغ عن هذه الصفحة',
  'report.intro': 'أخبرنا بالمشكلة في هذه الصفحة. نراجع كل البلاغات.',
  'report.reason': 'السبب',
  'report.reason.phishing': 'تصيّد أو صفحة تسجيل دخول مزيفة',
  'report.reason.scam': 'نصب أو احتيال',
  'report.reason.malware': 'برامج ضارة أو تنزيل خطير',
  'report.reason.illegal': 'محتوى غير قانوني أو مسيء',
  'report.reason.other': 'سبب آخر',
  'report.details': 'تفاصيل (اختياري)',
  'report.submit': 'إرسال البلاغ',
  'report.invalid': 'من فضلك اختر سبباً.',
  'report.thanks.title': 'شكراً لك',
  'report.thanks.body': 'استلمنا بلاغك وسنقوم بمراجعته.',
};

export const MESSAGES: Record<Locale, Record<MessageKey, string>> = { en, ar };

export type Translate = (key: MessageKey) => string;

export const translator = (locale: Locale): Translate => (key) => MESSAGES[locale]?.[key] ?? MESSAGES.en[key];
```

- [ ] **Step 4: Styles, parts and layout**

`backend/src/public/templates/styles.ts`:
```ts
// All hosted-page CSS lives here so a design pass can restyle every page in one place.
// The accent colour is appended per page by layout() as --accent / --on-accent.
export const STYLES = `
:root{--accent:#2563eb;--on-accent:#ffffff;--bg:#f5f6f8;--card:#ffffff;--text:#111827;--muted:#6b7280;--border:#e5e7eb;--radius:16px}
[data-mode=dark]{--bg:#0f1115;--card:#181b21;--text:#f3f4f6;--muted:#9ca3af;--border:#2a2f38}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Arabic",Tahoma,sans-serif}
main{max-width:480px;margin:0 auto;padding:24px 16px 8px}
h1{font-size:1.5rem;line-height:1.25;margin:12px 0 4px}
h2{font-size:1rem;margin:0 0 12px}
h3{font-size:.95rem;margin:0 0 8px}
img{max-width:100%}
.hero{text-align:center;margin-bottom:20px}
.avatar{width:104px;height:104px;border-radius:50%;object-fit:cover;border:3px solid var(--card)}
.logo{width:88px;height:88px;border-radius:20px;object-fit:contain;background:var(--card);border:1px solid var(--border)}
.cover{display:block;width:100%;max-height:240px;object-fit:cover;border-radius:var(--radius);margin-bottom:12px}
.sub{color:var(--muted);margin:0;white-space:pre-line}
.note{margin:0;white-space:pre-line}
.card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:16px;margin:12px 0}
.stack{display:grid;gap:8px;margin:12px 0}
.btn{display:block;width:100%;padding:13px 16px;border:0;border-radius:12px;background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600;text-align:center;text-decoration:none;cursor:pointer}
.btn.ghost{background:transparent;color:var(--accent);border:1.5px solid var(--accent)}
.row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.row+.row{border-top:1px solid var(--border);margin-top:12px;padding-top:12px}
.row .value{font-weight:600;overflow-wrap:anywhere}
.label{color:var(--muted);font-size:.8rem}
.actions{display:flex;flex-wrap:wrap;gap:8px;flex-shrink:0}
.chip{display:inline-block;padding:7px 14px;border:1px solid var(--border);border-radius:999px;background:var(--bg);color:var(--text);font:inherit;font-size:.875rem;text-decoration:none;cursor:pointer}
.chip:disabled{opacity:.7}
.method+.method,.branch+.branch{border-top:1px solid var(--border);margin-top:16px;padding-top:16px}
.map{display:block;width:100%;height:200px;border:0;border-radius:12px;margin:0 0 10px}
.social{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
.gallery{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.gallery img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px}
.footnote{text-align:center;color:var(--muted);font-size:.9rem;white-space:pre-line}
.status{text-align:center;padding-top:18vh}
fieldset{border:0;margin:16px 0 0;padding:0}
legend,form label[for]{display:block;font-weight:600;margin:16px 0 6px}
.choice{display:flex;align-items:center;gap:8px;padding:6px 0}
textarea{width:100%;padding:10px 12px;border:1px solid var(--border);border-radius:12px;background:var(--bg);color:var(--text);font:inherit;margin-bottom:16px}
.error{color:#b91c1c;font-weight:600}
footer{text-align:center;color:var(--muted);font-size:.8rem;padding:16px 16px 28px}
footer a{color:inherit}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
`;
```

`backend/src/public/templates/parts.ts`:
```ts
import { isSafeUrl, isUuid, UrlScheme } from '../../shared/content/checker';
import { html, SafeHtml } from '../../shared/html';
import { uploadUrl } from '../../uploads/upload-view';
import type { Translate } from '../i18n/messages';

export type Data = Record<string, unknown>;

export const empty: SafeHtml = html``;
export const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
export const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
export const records = (value: unknown): Data[] =>
  list(value).filter((v): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v));
export const safeUrl = (value: unknown, schemes?: readonly UrlScheme[]): string | null => (isSafeUrl(value, schemes) ? value : null);
export const uuid = (value: unknown): string | null => (isUuid(value) ? value : null);

export function image(id: unknown, className: string, alt = '', lazy = false): SafeHtml {
  const upload = uuid(id);
  if (!upload) return empty;
  return lazy
    ? html`<img class="${className}" src="${uploadUrl(upload)}" alt="${alt}" loading="lazy">`
    : html`<img class="${className}" src="${uploadUrl(upload)}" alt="${alt}">`;
}

export function copyButton(value: string, t: Translate): SafeHtml {
  return html`<button type="button" class="chip" data-copy="${value}" data-copied="${t('page.copied')}">${t('page.copy')}</button>`;
}

export function actionLink(url: unknown, label: string, newTab = true): SafeHtml {
  const href = safeUrl(url);
  if (!href) return empty;
  return newTab
    ? html`<a class="chip" href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`
    : html`<a class="chip" href="${href}">${label}</a>`;
}

export function infoRow(label: string, value: string, actions: SafeHtml[]): SafeHtml {
  return html`<div class="row"><div>${label ? html`<div class="label">${label}</div>` : empty}<div class="value" dir="auto">${value}</div></div>${
    actions.length ? html`<div class="actions">${actions}</div>` : empty
  }</div>`;
}

export function hero(opts: { image?: SafeHtml; title: string; subtitle?: string }): SafeHtml {
  return html`<header class="hero">${opts.image ?? empty}<h1 dir="auto">${opts.title}</h1>${
    opts.subtitle ? html`<p class="sub" dir="auto">${opts.subtitle}</p>` : empty
  }</header>`;
}

const NETWORK_LABELS: Record<string, string> = {
  facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', x: 'X', linkedin: 'LinkedIn',
  youtube: 'YouTube', snapchat: 'Snapchat', telegram: 'Telegram', whatsapp: 'WhatsApp',
};

export function socialLinks(items: unknown, t: Translate): SafeHtml {
  const links = records(items)
    .map((item) => ({ url: safeUrl(item.url), label: NETWORK_LABELS[text(item.network)] ?? t('page.website') }))
    .filter((link) => link.url);
  if (!links.length) return empty;
  return html`<section class="card"><h2>${t('page.followUs')}</h2><nav class="social">${links.map(
    (link) => html`<a class="chip" href="${link.url}" target="_blank" rel="noopener noreferrer">${link.label}</a>`,
  )}</nav></section>`;
}
```

`backend/src/public/templates/layout.ts`:
```ts
import { DEFAULT_THEME, HEX_COLOR_RE, Theme } from '../../pages/page.types';
import { html, raw, SafeHtml } from '../../shared/html';
import type { Locale } from '../../users/user.types';
import { translator } from '../i18n/messages';
import { STYLES } from './styles';

export interface LayoutOptions {
  locale: Locale;
  title: string;
  body: SafeHtml;
  theme?: Theme;
  /** Show "Made with Scanvas". */
  brand: boolean;
  /** Shown on hosted pages, not on status pages. */
  reportUrl?: string;
  baseUrl: string;
}

/** Black or white text, whichever reads better on the accent colour (WCAG relative luminance). */
export function onAccent(hex: string): '#ffffff' | '#111111' {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.179 ? '#111111' : '#ffffff';
}

export function layout(o: LayoutOptions): string {
  const t = translator(o.locale);
  // Re-checked here: the accent is written into CSS, so only a plain hex colour may pass.
  const accent = o.theme && HEX_COLOR_RE.test(o.theme.accent) ? o.theme.accent.toLowerCase() : DEFAULT_THEME.accent;
  const mode = o.theme?.mode === 'dark' ? 'dark' : 'light';
  const links: SafeHtml[] = [];
  if (o.brand) links.push(html`<a href="${o.baseUrl}/">${t('page.madeWith')}</a>`);
  if (o.reportUrl) links.push(html`<a href="${o.reportUrl}">${t('page.report')}</a>`);
  const footer = links.length ? html`<footer>${links.map((link, i) => (i ? html` · ${link}` : link))}</footer>` : '';
  return html`<!doctype html>
<html lang="${o.locale}" dir="${o.locale === 'ar' ? 'rtl' : 'ltr'}" data-mode="${mode}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${o.title}</title>
<style>${raw(STYLES)}:root{--accent:${raw(accent)};--on-accent:${raw(onAccent(accent))}}</style>
<script src="/s-assets/page.js" defer></script>
</head>
<body>
<main>${o.body}</main>
${footer}
</body>
</html>
`.value;
}
```

- [ ] **Step 5: Hosted pages, status pages and the copy script**

`backend/src/public/templates/hosted-pages.ts`:
```ts
import { MAPS_EMBED_PREFIX } from '../../pages/page-data';
import type { Theme } from '../../pages/page.types';
import type { HostedType } from '../../qr-codes/qr-types';
import { HTTPS_ONLY, WEB_SCHEMES } from '../../shared/content/checker';
import { html, SafeHtml } from '../../shared/html';
import { uploadUrl } from '../../uploads/upload-view';
import type { Locale } from '../../users/user.types';
import { MessageKey, Translate, translator } from '../i18n/messages';
import { layout } from './layout';
import { actionLink, copyButton, Data, empty, hero, image, infoRow, list, records, safeUrl, socialLinks, text, uuid } from './parts';

export interface HostedPageContext {
  type: HostedType;
  slug: string;
  data: Data;
  theme: Theme;
  locale: Locale;
  brand: boolean;
  baseUrl: string;
}

interface Rendered {
  title: string;
  body: SafeHtml;
}

type Render = (data: Data, ctx: HostedPageContext, t: Translate) => Rendered;

// Normally answered with a redirect; this page only shows if the stored link is unusable.
const websiteDynamic: Render = (d, _ctx, t) => {
  const url = safeUrl(d.url, WEB_SCHEMES);
  return { title: url ?? 'Scanvas', body: url ? html`<a class="btn" href="${url}">${t('page.open')}</a>` : empty };
};

const pdf: Render = (d, _ctx, t) => {
  const fileId = uuid(d.fileId);
  return {
    title: text(d.title),
    body: html`${image(d.coverId, 'cover')}
${hero({ title: text(d.title), subtitle: text(d.description) })}
${fileId ? html`<a class="btn" href="${uploadUrl(fileId)}">${t('page.openPdf')}</a>` : empty}`,
  };
};

const appStore: Render = (d, _ctx, t) => {
  const ios = safeUrl(d.iosUrl, HTTPS_ONLY);
  const android = safeUrl(d.androidUrl, HTTPS_ONLY);
  return {
    title: text(d.appName),
    body: html`${hero({ image: image(d.iconId, 'logo'), title: text(d.appName), subtitle: text(d.description) })}
<div class="stack">${ios ? html`<a class="btn" href="${ios}">${t('page.appStore')}</a>` : empty}${
      android ? html`<a class="btn" href="${android}">${t('page.googlePlay')}</a>` : empty
    }</div>`,
  };
};

const telHref = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;

const vcard: Render = (d, ctx, t) => {
  const subtitle = [text(d.jobTitle), text(d.company)].filter(Boolean).join(' · ');
  const website = safeUrl(d.website, WEB_SCHEMES);
  const address = text(d.address);
  const note = text(d.note);
  const rows: SafeHtml[] = [
    ...list(d.phones).map(text).filter(Boolean).map((p) => infoRow(t('page.call'), p, [actionLink(telHref(p), t('page.call'), false), copyButton(p, t)])),
    ...list(d.emails).map(text).filter(Boolean).map((e) => infoRow(t('page.email'), e, [actionLink(`mailto:${e}`, t('page.email'), false), copyButton(e, t)])),
    ...(website ? [infoRow(t('page.website'), website, [actionLink(website, t('page.open'))])] : []),
    ...(address ? [infoRow(t('page.address'), address, [copyButton(address, t)])] : []),
  ];
  return {
    title: text(d.name),
    body: html`${hero({ image: image(d.photoId, 'avatar'), title: text(d.name), subtitle })}
<a class="btn" href="/s/${ctx.slug}/contact.vcf">${t('page.saveContact')}</a>
${rows.length ? html`<section class="card">${rows}</section>` : empty}
${note ? html`<section class="card"><p class="note" dir="auto">${note}</p></section>` : empty}
${socialLinks(d.social, t)}`,
  };
};

const portfolio: Render = (d, _ctx, t) => {
  const links = records(d.links)
    .map((l) => ({ url: safeUrl(l.url), label: text(l.label) }))
    .filter((l) => l.url && l.label);
  const gallery = list(d.gallery).map(uuid).filter((id): id is string => id !== null);
  const bio = text(d.bio);
  return {
    title: text(d.name),
    body: html`${hero({ image: image(d.photoId, 'avatar'), title: text(d.name), subtitle: text(d.headline) })}
${bio ? html`<section class="card"><p class="note" dir="auto">${bio}</p></section>` : empty}
${links.length ? html`<nav class="stack">${links.map((l) => html`<a class="btn ghost" href="${l.url}" target="_blank" rel="noopener noreferrer" dir="auto">${l.label}</a>`)}</nav>` : empty}
${gallery.length ? html`<section class="card"><h2>${t('page.gallery')}</h2><div class="gallery">${gallery.map((id) => image(id, 'shot', '', true))}</div></section>` : empty}
${socialLinks(d.social, t)}`,
  };
};

const WALLET_LABELS: Record<string, MessageKey> = {
  vodafone: 'wallet.vodafone', orange: 'wallet.orange', etisalat: 'wallet.etisalat', we: 'wallet.we',
};

const method = (title: string, rows: SafeHtml[]): SafeHtml => html`<div class="method"><h3>${title}</h3>${rows}</div>`;

function paymentMethod(m: Data, t: Translate): SafeHtml | null {
  switch (m.kind) {
    case 'instapay': {
      const address = text(m.address);
      return method(t('method.instapay'), [infoRow('', address, [actionLink(m.link, t('page.open')), copyButton(address, t)])]);
    }
    case 'wallet': {
      const number = text(m.number);
      const label = WALLET_LABELS[text(m.provider)];
      return method(label ? t(label) : t('method.wallet'), [infoRow('', number, [copyButton(number, t)])]);
    }
    case 'bank': {
      const accountName = text(m.accountName);
      const accountNumber = text(m.accountNumber);
      return method(t('method.bank'), [
        infoRow(t('bank.name'), text(m.bankName), []),
        infoRow(t('bank.accountName'), accountName, [copyButton(accountName, t)]),
        infoRow(t('bank.accountNumber'), accountNumber, [copyButton(accountNumber, t)]),
      ]);
    }
    case 'cash': {
      const note = text(m.note);
      return method(t('method.cash'), note ? [html`<p class="note" dir="auto">${note}</p>`] : []);
    }
    default:
      return null;
  }
}

function branch(b: Data, t: Translate): SafeHtml {
  const name = text(b.name);
  const embed = safeUrl(b.embedUrl, HTTPS_ONLY);
  const map = embed && embed.startsWith(MAPS_EMBED_PREFIX)
    ? html`<iframe class="map" src="${embed}" title="${name}" loading="lazy" allowfullscreen></iframe>`
    : empty;
  return html`<div class="branch"><h3 dir="auto">${name}</h3>
${map}
<div class="actions">${actionLink(b.mapsUrl, t('page.directions'))}${actionLink(b.reviewUrl, t('page.review'))}</div></div>`;
}

const payment: Render = (d, _ctx, t) => {
  const methods = records(d.methods).map((m) => paymentMethod(m, t)).filter((m): m is SafeHtml => m !== null);
  const branches = records(d.branches).map((b) => branch(b, t));
  const footerNote = text(d.footerNote);
  return {
    title: text(d.businessName),
    body: html`${hero({ image: image(d.logoId, 'logo'), title: text(d.businessName), subtitle: text(d.description) })}
${methods.length ? html`<section class="card"><h2>${t('page.paymentMethods')}</h2>${methods}</section>` : empty}
${branches.length ? html`<section class="card"><h2>${t('page.branches')}</h2>${branches}</section>` : empty}
${socialLinks(d.social, t)}
${footerNote ? html`<p class="footnote" dir="auto">${footerNote}</p>` : empty}`,
  };
};

const RENDERERS: Record<HostedType, Render> = {
  website_dynamic: websiteDynamic,
  pdf,
  app_store: appStore,
  vcard,
  portfolio,
  payment,
};

export function renderHostedPage(ctx: HostedPageContext): string {
  const t = translator(ctx.locale);
  const { title, body } = RENDERERS[ctx.type](ctx.data, ctx, t);
  return layout({
    locale: ctx.locale,
    title: title || 'Scanvas',
    body,
    theme: ctx.theme,
    brand: ctx.brand,
    reportUrl: `/s/${ctx.slug}/report?lang=${ctx.locale}`,
    baseUrl: ctx.baseUrl,
  });
}
```

`backend/src/public/templates/status-pages.ts`:
```ts
import { REPORT_REASONS } from '../../reports/abuse-report.entity';
import type { ReportReason } from '../../reports/abuse-report.entity';
import { html } from '../../shared/html';
import type { Locale } from '../../users/user.types';
import { MessageKey, translator } from '../i18n/messages';
import { layout } from './layout';
import { empty } from './parts';

export type StatusKind = 'notFound' | 'inactive' | 'error';

const STATUS_KEYS: Record<StatusKind, [MessageKey, MessageKey]> = {
  notFound: ['status.notFound.title', 'status.notFound.body'],
  inactive: ['status.inactive.title', 'status.inactive.body'],
  error: ['status.error.title', 'status.error.body'],
};

const REASON_KEYS: Record<ReportReason, MessageKey> = {
  phishing: 'report.reason.phishing',
  scam: 'report.reason.scam',
  malware: 'report.reason.malware',
  illegal: 'report.reason.illegal',
  other: 'report.reason.other',
};

export function renderStatusPage(kind: StatusKind, locale: Locale, baseUrl: string): string {
  const t = translator(locale);
  const [title, body] = STATUS_KEYS[kind];
  return layout({
    locale, title: t(title), brand: true, baseUrl,
    body: html`<section class="status"><h1>${t(title)}</h1><p class="sub">${t(body)}</p></section>`,
  });
}

export interface ReportPageOptions {
  slug: string;
  locale: Locale;
  baseUrl: string;
  error?: boolean;
  details?: string;
}

export function renderReportForm(o: ReportPageOptions): string {
  const t = translator(o.locale);
  const reasons = REPORT_REASONS.map(
    (reason) => html`<label class="choice"><input type="radio" name="reason" value="${reason}" required> ${t(REASON_KEYS[reason])}</label>`,
  );
  return layout({
    locale: o.locale, title: t('report.title'), brand: true, baseUrl: o.baseUrl,
    body: html`<section class="card">
<h1>${t('report.title')}</h1>
<p class="sub">${t('report.intro')}</p>
${o.error ? html`<p class="error" role="alert">${t('report.invalid')}</p>` : empty}
<form method="post" action="/s/${o.slug}/report?lang=${o.locale}">
<fieldset><legend>${t('report.reason')}</legend>${reasons}</fieldset>
<label for="details">${t('report.details')}</label>
<textarea id="details" name="details" rows="4" maxlength="1000" dir="auto">${o.details ?? ''}</textarea>
<button class="btn" type="submit">${t('report.submit')}</button>
</form>
</section>`,
  });
}

export function renderReportThanks(o: { slug: string; locale: Locale; baseUrl: string }): string {
  const t = translator(o.locale);
  return layout({
    locale: o.locale, title: t('report.thanks.title'), brand: true, baseUrl: o.baseUrl,
    body: html`<section class="status"><h1>${t('report.thanks.title')}</h1><p class="sub">${t('report.thanks.body')}</p></section>`,
  });
}
```

`backend/src/public/assets/page-js.ts`:
```ts
// Served at /s-assets/page.js. Copy-to-clipboard buttons only; no network calls, no HTML injection.
export const PAGE_JS = `(function () {
  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(area);
    return Promise.resolve();
  }
  document.addEventListener('click', function (event) {
    var target = event.target;
    var button = target && target.closest ? target.closest('[data-copy]') : null;
    if (!button) return;
    var text = button.getAttribute('data-copy') || '';
    var copy = navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(text) : fallbackCopy(text);
    copy.catch(function () { return fallbackCopy(text); }).then(function () {
      var label = button.textContent;
      button.textContent = button.getAttribute('data-copied') || label;
      button.disabled = true;
      setTimeout(function () { button.textContent = label; button.disabled = false; }, 1500);
    });
  });
})();
`;
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `cd backend && npx jest`
Expected: PASS.

---
### Task 11: Public hosted pages (`/s/:slug`), scan recording, vCard download, abuse reports

**Files:**
- Create: `backend/src/scans/scan-recorder.service.ts`; Modify: `backend/src/scans/scans.module.ts`
- Create: `backend/src/public/page-headers.ts`, `backend/src/public/public-pages.service.ts`, `backend/src/public/public-pages.controller.ts`, `backend/src/public/assets.controller.ts`, `backend/src/public/public.module.ts`
- Modify: `backend/src/app.module.ts`
- Test: `backend/test/public-pages.int-spec.ts`; Modify: `backend/test/throttle-public.int-spec.ts`

**Interfaces:**
- Consumes: everything from Tasks 2, 3 (`SLUG_RE`), 9 and 10; `PlansService.canHideFooter(owner)`; `Scan`, `AbuseReport`, `QrCode` (with `page` and `owner`).
- Produces: `ScanRecorder.record({ qrCodeId, slug, ip, device, country, referrer }, now?): void` (fire and forget, never throws, de-duplicates per `slug|ip` for 30 s, never stores the IP).
- Produces: `PAGE_CSP`, `PAGE_CACHE = 'public, max-age=60'`, `NO_STORE`, `pageHeaders(cacheControl, vary?)`.
- Produces: `PublicPagesService { baseUrl; findBySlug(slug): Promise<QrCode|null>; isLive(code): boolean; showBrand(code): boolean; createReport(code, input): Promise<void> }`.
- Routes (all `@Public()`, outside `/api`): `GET /s/:slug`, `GET /s/:slug/contact.vcf`, `GET /s/:slug/report`, `POST /s/:slug/report`, `GET /s-assets/page.js`.
- Rules: unknown slug → 404 page; switched off, or owner account disabled → 410 page; a scan is recorded only for live codes; `website_dynamic` → 302 (`Cache-Control: no-store`); `app_store` → 302 for iOS/Android when that store link exists, otherwise the page; every other type → the page with the spec headers. Pages and `.vcf` are never rate-limited; the report POST allows 5 an hour per IP.

- [ ] **Step 1: Write the failing integration tests**

`backend/test/public-pages.int-spec.ts`:
```ts
import { QueryTypes } from 'sequelize';
import { AbuseReport } from '../src/reports/abuse-report.entity';
import { Scan } from '../src/scans/scan.entity';
import { Account, account } from './utils/accounts';
import { binary, pdfBytes, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const CSP = "default-src 'self'; img-src 'self' data:; frame-src https://www.google.com; script-src 'self'; style-src 'self' 'unsafe-inline'";

describe('hosted pages', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  async function hosted(
    type: string,
    data: Record<string, unknown>,
    opts: { owner?: Account; plan?: 'trial' | 'paid'; locale?: 'ar' | 'en'; hideFooter?: boolean } = {},
  ) {
    const owner = opts.owner ?? (await account(ctx, { plan: opts.plan, locale: opts.locale }));
    const res = await owner.agent.post('/api/codes').send({ type, name: 'Test', page: { data }, hideFooter: opts.hideFooter });
    if (res.status !== 201) throw new Error(`create failed: ${JSON.stringify(res.body)}`);
    return { owner, code: res.body.code as { id: string; slug: string } };
  }

  async function waitForScans(qrCodeId: string, count: number): Promise<Scan[]> {
    const deadline = Date.now() + 3000;
    for (;;) {
      const rows = await Scan.findAll({ where: { qrCodeId } });
      if (rows.length >= count) return rows;
      if (Date.now() > deadline) throw new Error(`expected ${count} scans, found ${rows.length}`);
      await new Promise((r) => setTimeout(r, 20));
    }
  }

  const settle = () => new Promise((r) => setTimeout(r, 150));

  it('redirects a dynamic website and records the scan without the IP', async () => {
    const { code } = await hosted('website_dynamic', { url: 'https://example.com/menu' });
    const res = await ctx.http().get(`/s/${code.slug}`)
      .set('User-Agent', IPHONE).set('CF-IPCountry', 'eg').set('Referer', 'https://instagram.com/').set('X-Forwarded-For', '203.0.113.7');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('https://example.com/menu');
    expect(res.headers['cache-control']).toBe('no-store');

    const [scan] = await waitForScans(code.id, 1);
    expect(scan).toMatchObject({ device: 'ios', country: 'EG', referrer: 'https://instagram.com/' });
    const rows = await ctx.sequelize.query('SELECT * FROM scans', { type: QueryTypes.SELECT });
    expect(Object.keys(rows[0] as object).sort()).toEqual(['country', 'device', 'id', 'qr_code_id', 'referrer', 'scanned_at']);
    expect(JSON.stringify(rows)).not.toContain('203.0.113.7');
  });

  it('counts one scan per IP per code within 30 seconds', async () => {
    const { owner, code } = await hosted('website_dynamic', { url: 'https://example.com' });
    const other = (await hosted('website_dynamic', { url: 'https://example.org' }, { owner })).code;
    const visit = (slug: string, ip: string) => ctx.http().get(`/s/${slug}`).set('X-Forwarded-For', ip);
    await visit(code.slug, '198.51.100.1');
    await visit(code.slug, '198.51.100.1');
    await visit(code.slug, '198.51.100.2');
    await visit(other.slug, '198.51.100.1');
    await waitForScans(code.id, 2);
    await waitForScans(other.id, 1);
    await settle();
    expect(await Scan.count({ where: { qrCodeId: code.id } })).toBe(2);
  });

  it('serves a pdf page with the cache, CSP and privacy headers', async () => {
    const owner = await account(ctx);
    const fileId = (await uploadFile(owner.agent, 'pdf', pdfBytes(), 'menu.pdf')).body.upload.id;
    const { code } = await hosted('pdf', { fileId, title: 'Dinner menu' }, { owner });
    const res = await ctx.http().get(`/s/${code.slug}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(res.headers['cache-control']).toBe('public, max-age=60');
    expect(res.headers['content-security-policy']).toBe(CSP);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.text).toContain('Dinner menu');
    expect(res.text).toContain(`href="/s-assets/u/${fileId}"`);
    expect(res.text).toContain('<script src="/s-assets/page.js" defer></script>');
    await waitForScans(code.id, 1);
  });

  it('picks the language from ?lang, then Accept-Language, then the owner', async () => {
    const { code } = await hosted('vcard', { name: 'Ana' }, { locale: 'ar' });
    const page = (q = '', lang?: string) => {
      const req = ctx.http().get(`/s/${code.slug}${q}`);
      return lang ? req.set('Accept-Language', lang) : req;
    };
    expect((await page()).text).toContain('dir="rtl"');
    expect((await page('', 'en-US,en;q=0.9')).text).toContain('<html lang="en" dir="ltr"');
    expect((await page('?lang=ar', 'en-US')).text).toContain('حفظ جهة الاتصال');
    expect((await page('?lang=en')).text).toContain('Save contact');
  });

  it('sends phones to their app store and shows everyone else the page', async () => {
    const { code } = await hosted('app_store', {
      appName: 'Scanvas', iosUrl: 'https://apps.apple.com/app/id1', androidUrl: 'https://play.google.com/store/apps/details?id=io.scanvas',
    });
    const ios = await ctx.http().get(`/s/${code.slug}`).set('User-Agent', IPHONE);
    expect(ios.status).toBe(302);
    expect(ios.headers.location).toBe('https://apps.apple.com/app/id1');
    const android = await ctx.http().get(`/s/${code.slug}`).set('User-Agent', ANDROID);
    expect(android.headers.location).toBe('https://play.google.com/store/apps/details?id=io.scanvas');
    const desktop = await ctx.http().get(`/s/${code.slug}`).set('User-Agent', DESKTOP);
    expect(desktop.status).toBe(200);
    expect(desktop.text).toContain('Download on the App Store');
    expect(desktop.text).toContain('Get it on Google Play');
    expect(desktop.headers.vary).toContain('User-Agent');

    const iosOnly = (await hosted('app_store', { appName: 'X', iosUrl: 'https://apps.apple.com/app/id2' })).code;
    expect((await ctx.http().get(`/s/${iosOnly.slug}`).set('User-Agent', ANDROID)).status).toBe(200);
  });

  it('serves the vCard download for business cards only', async () => {
    const { code } = await hosted('vcard', { name: 'Ana Ali', company: 'Studio', phones: ['+20 100 000 0000'] });
    const page = await ctx.http().get(`/s/${code.slug}`);
    expect(page.text).toContain(`href="/s/${code.slug}/contact.vcf"`);
    const card = await ctx.http().get(`/s/${code.slug}/contact.vcf`);
    expect(card.status).toBe(200);
    expect(card.headers['content-type']).toBe('text/vcard; charset=utf-8');
    expect(card.headers['content-disposition']).toBe('attachment; filename="contact.vcf"');
    expect(card.text.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n')).toBe(true);
    expect(card.text).toContain('FN:Ana Ali\r\n');
    expect(card.text).toContain('TEL;TYPE=CELL:+20 100 000 0000\r\n');

    const other = (await hosted('website_dynamic', { url: 'https://example.com' })).code;
    expect((await ctx.http().get(`/s/${other.slug}/contact.vcf`)).status).toBe(404);
    expect((await ctx.http().get('/s/zzzzzzz/contact.vcf')).status).toBe(404);
  });

  // Review Focus 4
  it('shows 404 and 410 pages in both languages; odd slugs are 404 and capitals still work', async () => {
    const missing = await ctx.http().get('/s/zzzzzzz');
    expect(missing.status).toBe(404);
    expect(missing.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(missing.text).toContain('Page not found');
    const missingAr = await ctx.http().get('/s/zzzzzzz').set('Accept-Language', 'ar-EG,ar;q=0.9');
    expect(missingAr.text).toContain('dir="rtl"');
    expect(missingAr.text).toContain('الصفحة غير موجودة');
    for (const bad of ['ABC', 'x'.repeat(300), "a'b%22c", '..%2F..%2Fetc', 'abc1234']) {
      const res = await ctx.http().get(`/s/${bad}`);
      expect(res.status).toBe(404);
      expect(res.text).toContain('Page not found');
    }

    const { owner, code } = await hosted('website_dynamic', { url: 'https://example.com' });
    expect((await ctx.http().get(`/s/${code.slug.toUpperCase()}`)).status).toBe(302);
    await waitForScans(code.id, 1);

    await owner.agent.post(`/api/codes/${code.id}/toggle`).send({ active: false });
    const off = await ctx.http().get(`/s/${code.slug}`).set('X-Forwarded-For', '198.51.100.9');
    expect(off.status).toBe(410);
    expect(off.text).toContain('This code is inactive');
    expect((await ctx.http().get(`/s/${code.slug}?lang=ar`)).text).toContain('هذا الرمز غير مفعّل');
    await settle();
    expect(await Scan.count({ where: { qrCodeId: code.id } })).toBe(1);
  });

  it("takes a disabled account's pages offline", async () => {
    const { owner, code } = await hosted('vcard', { name: 'Ana' });
    await owner.user.update({ disabledAt: new Date() });
    expect((await ctx.http().get(`/s/${code.slug}`)).status).toBe(410);
  });

  // Review Focus 3
  it('keeps pages live after the trial ends', async () => {
    const { owner, code } = await hosted('vcard', { name: 'Ana' });
    await owner.user.update({ plan: 'expired' });
    const res = await ctx.http().get(`/s/${code.slug}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain('Ana');
    expect((await ctx.http().get(`/s/${code.slug}/contact.vcf`)).status).toBe(200);
  });

  it('shows Made with Scanvas unless a paid owner hid it', async () => {
    const trial = (await hosted('vcard', { name: 'Ana' }, { hideFooter: true })).code;
    const paidHidden = (await hosted('vcard', { name: 'Ana' }, { plan: 'paid', hideFooter: true })).code;
    const paidShown = (await hosted('vcard', { name: 'Ana' }, { plan: 'paid' })).code;
    const text = async (slug: string) => (await ctx.http().get(`/s/${slug}`)).text;
    expect(await text(trial.slug)).toContain('Made with Scanvas');
    expect(await text(paidHidden.slug)).not.toContain('Made with Scanvas');
    expect(await text(paidShown.slug)).toContain('Made with Scanvas');
    expect(await text(paidHidden.slug)).toContain('Report this page');
  });

  // Review Focus 1
  it('renders hostile content as plain text', async () => {
    const evil = '<script>alert(1)</script>"><img src=x onerror=alert(1)>';
    const { code } = await hosted('vcard', { name: evil, company: evil, note: evil });
    const res = await ctx.http().get(`/s/${code.slug}`);
    expect(res.text).not.toContain('<script>alert');
    expect(res.text).not.toContain('<img src=x');
    expect(res.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('renders a payment page with copy buttons and a map', async () => {
    const { code } = await hosted('payment', {
      businessName: 'Taweena',
      methods: [{ kind: 'instapay', address: 'taweena@instapay', link: 'https://ipn.eg/S/taweena' }],
      branches: [{ name: 'Zamalek', mapsUrl: 'https://maps.app.goo.gl/x', embedUrl: 'https://www.google.com/maps/embed?pb=1' }],
    });
    const res = await ctx.http().get(`/s/${code.slug}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain('data-copy="taweena@instapay"');
    expect(res.text).toContain('href="https://ipn.eg/S/taweena"');
    expect(res.text).toContain('<iframe class="map" src="https://www.google.com/maps/embed?pb=1"');
  });

  it('takes an abuse report from the public form', async () => {
    const { code } = await hosted('vcard', { name: 'Ana' });
    const form = await ctx.http().get(`/s/${code.slug}/report`);
    expect(form.status).toBe(200);
    expect(form.headers['cache-control']).toBe('no-store');
    expect(form.text).toContain(`action="/s/${code.slug}/report?lang=en"`);

    const sent = await ctx.http().post(`/s/${code.slug}/report`).type('form').send({ reason: 'scam', details: 'Fake bank details' });
    expect(sent.status).toBe(201);
    expect(sent.text).toContain('Thank you');
    const reports = await AbuseReport.findAll();
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ qrCodeId: code.id, reason: 'scam', details: 'Fake bank details', status: 'open' });

    const bad = await ctx.http().post(`/s/${code.slug}/report`).type('form').send({ reason: 'spam' });
    expect(bad.status).toBe(400);
    expect(bad.text).toContain('Please choose a reason.');
    expect(await AbuseReport.count()).toBe(1);
    expect((await ctx.http().post('/s/zzzzzzz/report').type('form').send({ reason: 'scam' })).status).toBe(404);
    expect((await ctx.http().get('/s/zzzzzzz/report')).status).toBe(404);
    expect(await Scan.count({ where: { qrCodeId: code.id } })).toBe(0);
  });

  it('serves the copy script', async () => {
    const js = await ctx.http().get('/s-assets/page.js').buffer(true).parse(binary);
    expect(js.status).toBe(200);
    expect(js.headers['content-type']).toBe('application/javascript; charset=utf-8');
    expect(js.headers['x-content-type-options']).toBe('nosniff');
    expect(js.body.toString()).toContain('data-copy');
  });
});
```

`backend/test/throttle-public.int-spec.ts`:
```ts
import { account } from './utils/accounts';
import { pngBytes, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('upload and public page rate limits', () => {
  let ctx: TestContext;
  // A fresh app per test so in-memory rate-limit counters never leak between tests.
  beforeAll(() => { process.env.THROTTLE_DISABLED = 'false'; });
  beforeEach(async () => {
    ctx = await createTestApp();
    await resetDb(ctx.sequelize);
  });
  afterEach(() => ctx.close());
  afterAll(() => { process.env.THROTTLE_DISABLED = 'true'; });

  const createCode = async (type: string, data: Record<string, unknown>) => {
    const { agent } = await account(ctx);
    return (await agent.post('/api/codes').send({ type, name: 'x', page: { data } })).body.code as { slug: string };
  };

  it('allows 30 uploads an hour, then 429', async () => {
    const { agent } = await account(ctx);
    for (let i = 0; i < 30; i++) expect((await uploadFile(agent, 'image', pngBytes(), 'a.png')).status).toBe(201);
    const blocked = await uploadFile(agent, 'image', pngBytes(), 'a.png');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  // Review Focus 5
  it('never rate-limits hosted pages, even for one busy carrier NAT address', async () => {
    const code = await createCode('vcard', { name: 'Ana' });
    const statuses = new Set<number>();
    for (let i = 0; i < 130; i++) statuses.add((await ctx.http().get(`/s/${code.slug}`)).status);
    for (let i = 0; i < 130; i++) statuses.add((await ctx.http().get(`/s/${code.slug}/contact.vcf`)).status);
    for (let i = 0; i < 130; i++) statuses.add((await ctx.http().get('/s-assets/page.js')).status);
    expect([...statuses]).toEqual([200]);
  });

  it('allows 5 abuse reports an hour per IP, then 429', async () => {
    const code = await createCode('vcard', { name: 'Ana' });
    const report = () => ctx.http().post(`/s/${code.slug}/report`).type('form').send({ reason: 'scam' });
    for (let i = 0; i < 5; i++) expect((await report()).status).toBe(201);
    expect((await report()).status).toBe(429);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `cd backend && npm run test:int -- public-pages throttle-public`
Expected: FAIL; `/s/<slug>` returns 404 JSON (no route) and the Task 6 upload throttle test still passes.

- [ ] **Step 3: Scan recorder**

`backend/src/scans/scan-recorder.service.ts`:
```ts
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
```

`backend/src/scans/scans.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ScanRecorder } from './scan-recorder.service';
import { ScansService } from './scans.service';

@Module({ providers: [ScansService, ScanRecorder], exports: [ScansService, ScanRecorder] })
export class ScansModule {}
```

- [ ] **Step 4: Public pages module**

`backend/src/public/page-headers.ts`:
```ts
export const PAGE_CSP =
  "default-src 'self'; img-src 'self' data:; frame-src https://www.google.com; script-src 'self'; style-src 'self' 'unsafe-inline'";
export const PAGE_CACHE = 'public, max-age=60';
export const NO_STORE = 'no-store';

export function pageHeaders(cacheControl: string, vary = 'Accept-Language'): Record<string, string> {
  return {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': cacheControl,
    'Content-Security-Policy': PAGE_CSP,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    Vary: vary,
  };
}
```

`backend/src/public/public-pages.service.ts`:
```ts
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
```

`backend/src/public/public-pages.controller.ts`:
```ts
import { Body, Controller, Get, Logger, Param, Post, Req, Res } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { DEFAULT_THEME } from '../pages/page.types';
import type { HostedType } from '../qr-codes/qr-types';
import { QrCode } from '../qr-codes/qr-code.entity';
import { ScanRecorder } from '../scans/scan-recorder.service';
import { isSafeUrl, WEB_SCHEMES } from '../shared/content/checker';
import type { Locale } from '../users/user.types';
import { NO_STORE, PAGE_CACHE, pageHeaders } from './page-headers';
import { PublicPagesService } from './public-pages.service';
import { parseReport } from './report-input';
import { appStoreRedirect, countryFrom, deviceFromUa, pickLocale, referrerFrom } from './request-info';
import { renderHostedPage } from './templates/hosted-pages';
import { renderReportForm, renderReportThanks, renderStatusPage, StatusKind } from './templates/status-pages';
import { buildVcard, vcardFromPage } from './vcard';

/**
 * Hosted pages behind printed QR codes. Never rate-limited: many phones share one carrier NAT address,
 * and scan counts are protected by de-duplication instead.
 */
@Public()
@SkipThrottle({ default: true, ip: true })
@Controller('s')
export class PublicPagesController {
  private readonly logger = new Logger('PublicPages');

  constructor(
    private readonly pages: PublicPagesService,
    private readonly recorder: ScanRecorder,
  ) {}

  @Get(':slug')
  async show(@Param('slug') slug: string, @Req() req: Request, @Res() res: Response): Promise<void> {
    await this.guard(req, res, async () => {
      const code = await this.pages.findBySlug(slug);
      if (!code) return this.status(res, 404, 'notFound', this.locale(req));
      const locale = this.locale(req, code);
      if (!this.pages.isLive(code)) return this.status(res, 410, 'inactive', locale);

      const device = deviceFromUa(req.get('user-agent'));
      this.recorder.record({
        qrCodeId: code.id,
        slug: code.slug!,
        ip: req.ip,
        device,
        country: countryFrom(req.get('cf-ipcountry')),
        referrer: referrerFrom(req.get('referer')),
      });

      const data = code.page?.data ?? {};
      const target =
        code.type === 'website_dynamic' ? (isSafeUrl(data.url, WEB_SCHEMES) ? data.url : null)
        : code.type === 'app_store' ? appStoreRedirect(data, device)
        : null;
      if (target) {
        res.set({ 'Cache-Control': NO_STORE, 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Content-Type-Options': 'nosniff' });
        return res.redirect(302, target);
      }

      const page = renderHostedPage({
        type: code.type as HostedType,
        slug: code.slug!,
        data,
        theme: code.page?.theme ?? DEFAULT_THEME,
        locale,
        brand: this.pages.showBrand(code),
        baseUrl: this.pages.baseUrl,
      });
      const vary = code.type === 'app_store' ? 'Accept-Language, User-Agent' : 'Accept-Language';
      res.status(200).set(pageHeaders(PAGE_CACHE, vary)).send(page);
    });
  }

  @Get(':slug/contact.vcf')
  async contact(@Param('slug') slug: string, @Req() req: Request, @Res() res: Response): Promise<void> {
    await this.guard(req, res, async () => {
      const code = await this.pages.findBySlug(slug);
      if (!code || code.type !== 'vcard') return this.status(res, 404, 'notFound', this.locale(req, code));
      if (!this.pages.isLive(code)) return this.status(res, 410, 'inactive', this.locale(req, code));
      res
        .status(200)
        .set({
          'Content-Type': 'text/vcard; charset=utf-8',
          'Content-Disposition': 'attachment; filename="contact.vcf"',
          'Cache-Control': PAGE_CACHE,
          'X-Content-Type-Options': 'nosniff',
        })
        .send(buildVcard(vcardFromPage(code.page?.data ?? {})));
    });
  }

  @Get(':slug/report')
  async reportForm(@Param('slug') slug: string, @Req() req: Request, @Res() res: Response): Promise<void> {
    await this.guard(req, res, async () => {
      const code = await this.pages.findBySlug(slug);
      if (!code) return this.status(res, 404, 'notFound', this.locale(req));
      const html = renderReportForm({ slug: code.slug!, locale: this.locale(req, code), baseUrl: this.pages.baseUrl });
      res.status(200).set(pageHeaders(NO_STORE)).send(html);
    });
  }

  @SkipThrottle({ default: false, ip: false })
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  @Post(':slug/report')
  async report(@Param('slug') slug: string, @Body() body: Record<string, unknown>, @Req() req: Request, @Res() res: Response): Promise<void> {
    await this.guard(req, res, async () => {
      const code = await this.pages.findBySlug(slug);
      if (!code) return this.status(res, 404, 'notFound', this.locale(req));
      const locale = this.locale(req, code);
      const input = parseReport(body);
      if (!input) {
        const details = typeof body?.details === 'string' ? body.details.slice(0, 1000) : '';
        const html = renderReportForm({ slug: code.slug!, locale, baseUrl: this.pages.baseUrl, error: true, details });
        return void res.status(400).set(pageHeaders(NO_STORE)).send(html);
      }
      await this.pages.createReport(code, input);
      res.status(201).set(pageHeaders(NO_STORE)).send(renderReportThanks({ slug: code.slug!, locale, baseUrl: this.pages.baseUrl }));
    });
  }

  /** ?lang, then Accept-Language, then the owner's language (English when there is no code). */
  private locale(req: Request, code?: QrCode | null): Locale {
    return pickLocale(req.query.lang, req.get('accept-language'), code?.owner?.locale ?? 'en');
  }

  private status(res: Response, httpStatus: number, kind: StatusKind, locale: Locale): void {
    const cache = httpStatus >= 500 ? NO_STORE : PAGE_CACHE;
    res.status(httpStatus).set(pageHeaders(cache)).send(renderStatusPage(kind, locale, this.pages.baseUrl));
  }

  /** Visitors get the error page, never the JSON API error. */
  private async guard(req: Request, res: Response, work: () => Promise<unknown>): Promise<void> {
    try {
      await work();
    } catch (err) {
      this.logger.error(`Hosted page failed for ${req.path}`, (err as Error)?.stack);
      if (!res.headersSent) this.status(res, 500, 'error', this.locale(req));
    }
  }
}
```

`backend/src/public/assets.controller.ts`:
```ts
import { Controller, Get, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { PAGE_JS } from './assets/page-js';

@Public()
@SkipThrottle({ default: true, ip: true })
@Controller('s-assets')
export class AssetsController {
  @Get('page.js')
  pageJs(@Res() res: Response): void {
    res
      .status(200)
      .set({ 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' })
      .send(PAGE_JS);
  }
}
```

`backend/src/public/public.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { PlansModule } from '../plans/plans.module';
import { ScansModule } from '../scans/scans.module';
import { AssetsController } from './assets.controller';
import { PublicPagesController } from './public-pages.controller';
import { PublicPagesService } from './public-pages.service';

@Module({
  imports: [PlansModule, ScansModule],
  controllers: [PublicPagesController, AssetsController],
  providers: [PublicPagesService],
})
export class PublicModule {}
```

`backend/src/app.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { DatabaseModule } from './shared/database/database.module';
import { validateEnv } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { ActivityModule } from './activity/activity.module';
import { UsersModule } from './users/users.module';
import { PlansModule } from './plans/plans.module';
import { MailModule } from './mail/mail.module';
import { AuthModule } from './auth/auth.module';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlerGuard } from './auth/guards/app-throttler.guard';
import { ScheduleModule } from '@nestjs/schedule';
import { AdminModule } from './admin/admin.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { UploadsModule } from './uploads/uploads.module';
import { ScansModule } from './scans/scans.module';
import { QrCodesModule } from './qr-codes/qr-codes.module';
import { StylesModule } from './styles/styles.module';
import { PublicModule } from './public/public.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
      exclude: ['/api/{*path}', '/s/{*path}', '/s-assets/{*path}'],
      serveStaticOptions: { fallthrough: true },
    }),
    DatabaseModule,
    HealthModule,
    UsersModule,
    ActivityModule,
    PlansModule,
    MailModule,
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ttl: 60_000, limit: 120 },
        // Always keyed by IP, even on routes whose default bucket is keyed by email.
        { name: 'ip', ttl: 3_600_000, limit: 2_000, getTracker: (req: Record<string, any>) => req.ip },
      ],
      skipIf: () => process.env.THROTTLE_DISABLED === 'true',
    }),
    AuthModule,
    ScheduleModule.forRoot(),
    SchedulerModule,
    AdminModule,
    UploadsModule,
    ScansModule,
    QrCodesModule,
    StylesModule,
    PublicModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
})
export class AppModule {}
```

- [ ] **Step 5: Run every suite to verify they pass**

Run: `cd backend && npx jest && npm run test:int && npx tsc --noEmit -p tsconfig.build.json`
Expected: all unit and integration suites PASS; the build type-checks.

---

## Decisions recorded for later plans

- **Added in the final review:** each account may store at most 200 MB of uploads (`403 STORAGE_FULL`, `fields.file = 'storage_full'`), and `DELETE /api/uploads/:id` (owner only, `204`, removes the row and the file) frees space. Tests: `uploads.int-spec.ts` "caps each account at 200 MB…" and "cannot delete another user's upload".

- **hideFooter** is stored as the owner asked and honoured only while `canHideFooter(owner)` is true, so a paid owner moved back to trial gets the footer back without losing the setting.
- **Owner toggling vs admin disabling** (Plan 5): the owner's toggle can turn a code back on. When Plan 5 adds "Disable code" for admins it needs its own flag so an owner cannot undo it.
- **429 on the report form** is the JSON error body; a styled HTML 429 page can come with the design pass.
- **WiFi string encoding** (`WIFI:T:..;S:..;P:..;H:..;;`) belongs to the frontend generator (Plan 3), which turns saved static content into the QR payload; it gets its unit test there.
