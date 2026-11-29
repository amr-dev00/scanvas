# Scanvas — Phase 1 Design

**Date:** 2026-11-29
**Status:** Draft for review
**Product:** Scanvas, a public SaaS for designing QR codes and the mobile pages behind them.

## 1. Goal and positioning

Scanvas lets anyone design a good-looking QR code for free, and lets signed-up users put a hosted, editable, trackable page behind a QR code: a PDF, an app-store link, a digital business card, a personal portfolio, or a payment page (the Taweena payment page, generalised).

Reference competitor: qr-code-generator.com. Scanvas differs on:
- **Free design and formats.** Logo, colours, shapes, frames and PNG/SVG/PDF downloads are free on every plan. The competitor paywalls logos and gives free users JPG only.
- **Pages that keep working.** When a trial ends, hosted pages stay live; only editing locks. The competitor's dynamic codes depend on an active subscription.
- **Two page types the competitor lacks:** portfolio and payment page (InstaPay, mobile wallets, bank details, branches).
- **Arabic and English** throughout, aimed first at the Egyptian market.

### Roadmap (each phase gets its own spec)
- **Phase 1 (this spec):** generator, accounts, hosted codes and pages, basic scan counts, 14-day trial, admin page with activity log, manual upgrades.
- **Phase 2:** online billing (Paymob and/or Stripe), self-serve upgrade/downgrade, detailed customer analytics.
- **Phase 3:** teams, public API, custom domains, bulk creation from CSV, moving uploads to S3.

## 2. Users and plans

| Role | Description |
|---|---|
| Visitor | Not signed in. Can use the generator for static types and download. Nothing is saved. |
| User | Signed up. Starts on a 14-day trial. |
| Admin | Uses the admin page. Created from `ADMIN_EMAIL` when the app first sets up its database. |

Plan states: `trial`, `paid`, `expired`.

| Capability | Visitor | Trial | Paid | Expired |
|---|---|---|---|---|
| Static QR types, all styling, all downloads | yes | yes | yes | yes |
| Create hosted codes | no | yes, up to 10 total | unlimited | no |
| Edit hosted codes and pages | no | yes | yes | no (locked) |
| Hosted pages stay live for visitors | n/a | yes | yes | yes |
| View scan counts | n/a | yes | yes | yes |
| "Made with Scanvas" footer on hosted pages | n/a | shown | owner can hide it | shown |
| Save reusable styles | no | yes | yes | yes |

- The trial lasts 14 days from email verification, or from sign-up for Google accounts.
- A daily scheduled job moves `trial` users past `trial_ends_at` to `expired`.
- Expired users see a banner: "Your trial ended, contact us to upgrade", linking to `UPGRADE_CONTACT` (a WhatsApp link or email address from the server settings).
- In phase 1, upgrades are manual: an admin clicks "Mark as paid" after receiving payment offline. Paid accounts have no end date in phase 1.
- Only the owner or an admin can switch a code off. An expired plan never switches codes off.

## 3. QR code types

### Static (content goes into the QR; free; no account; not saved for visitors)
| Type | Fields | Encoded as |
|---|---|---|
| Website (static) | URL | the URL |
| Text | text (max 500 characters) | plain text |
| WiFi | network name, password, security (WPA/WEP/none), hidden network | `WIFI:T:..;S:..;P:..;H:..;;` with special characters escaped |
| Email | to, subject, body | `mailto:` |
| SMS | phone, message | `SMSTO:` |
| WhatsApp | phone (international format), message | `https://wa.me/<n>?text=` |
| Location | latitude/longitude or a Google Maps link | `geo:` or the maps URL |

Signed-in users can save static codes to their dashboard so they can download them again later. Saved static codes have no slug and no scan counting.

### Hosted (the QR holds `PUBLIC_BASE_URL/s/<slug>`; account required; editable; scans counted)
| Type | Page content | Behaviour |
|---|---|---|
| Website (dynamic) | destination URL | 302 redirect; destination can change after printing |
| PDF | uploaded PDF, title, description, cover image (optional) | page with title and "Open PDF" button |
| App store | App Store URL, Google Play URL, app name, icon | iPhones and Android phones are sent straight to their store; desktop sees both buttons |
| Business card (vCard) | photo, name, job title, company, phones[], emails[], website, address, note | page with contact details and "Save contact" (`.vcf` download at `/s/<slug>/contact.vcf`) |
| Portfolio | photo, name, headline, bio, links[] {label, url}, gallery (up to 12 images), social links | single mobile page |
| Payment page | business name, logo, methods[] (see below), branches[] {name, maps_url, embed_url?}, social links, footer note | the Taweena page, generalised |

Payment method kinds: `instapay` {address, link?}, `wallet` {provider: vodafone/orange/etisalat/we, number}, `bank` {bank name, account name, account number/IBAN}, `cash` {note}. Each has Copy and, where a link exists, Open buttons. Scanvas only shows payment details; it never processes payments.

In the generator, the website type has a "Make it editable and trackable" switch. Turning it on makes it a hosted code and asks the user to sign in.

## 4. Architecture

Copies the Salary-management setup: NestJS 11, Sequelize 6, Postgres 16; React 19, Vite, Tailwind 4, React Query, React Router; one Docker image; docker-compose; GitHub Actions deploy to EC2 when `production` is pushed.

```
scanvas/
  backend/      NestJS API, serves the built frontend app and the hosted pages
  frontend/     React app: generator, dashboard, page builders, admin
  Dockerfile    frontend build → backend build → production stage
  docker-compose.yml   app + postgres + uploads volume
  .github/workflows/deploy.yml
```

### Backend modules
| Module | Responsibility | Depends on |
|---|---|---|
| `auth` | sign up, email verification, login, Google sign-in, refresh, logout, password reset | users, activity, mail |
| `users` | profile, locale, plan fields | — |
| `plans` | the only place that decides what a user can do (`canCreateHosted`, `canEdit`, `canHideFooter`, `hostedQuota`) | users, qr-codes (count) |
| `qr-codes` | CRUD for saved codes, style, slug generation, switching codes on/off | plans, activity |
| `pages` | per-type page content, checked against the type's rules | qr-codes, uploads |
| `uploads` | accept, check and store files; serve them | — |
| `public` | `/s/:slug` handling: record the scan, redirect or show the page, the `.vcf` file, the abuse report form | qr-codes, pages, scans |
| `scans` | record scans; counts per code | — |
| `activity` | record and query user events | — |
| `admin` | overview numbers, user list and detail, admin actions, abuse report queue | users, qr-codes, scans, activity, plans |
| `mail` | SMTP sending (verification, password reset) | — |
| `scheduler` | daily trial-expiry job | users, activity |

Hosted pages are built on the server from simple HTML templates (no React on the page), with inline CSS and one small script file served from `/s-assets/page.js` (copy buttons only; the app-store device redirect happens on the server). Pages are small and load fast on mobile data.

### Frontend sections
- `/` generator: pick a type → enter content → design → download (no sign-in for static types)
- `/login`, `/signup`, `/verify`, `/reset`
- `/app` dashboard: my codes (filter by type), scan count per code, create, edit, download, switch on/off
- `/app/codes/:id` editor: content form or page builder with a live phone-sized preview, plus the QR designer
- `/app/settings`: profile, language, saved styles
- `/admin`, `/admin/users`, `/admin/users/:id`, `/admin/reports`

## 5. Data model

All tables have `created_at`/`updated_at` unless noted. Primary keys are UUIDs.

- **users**: id, email (unique, stored lowercase), password_hash (nullable), google_id (nullable, unique), name, locale (`ar`|`en`), role (`user`|`admin`), plan (`trial`|`paid`|`expired`), trial_ends_at (nullable), email_verified_at (nullable), disabled_at (nullable), last_active_at
- **refresh_tokens**: id, user_id, token_hash, expires_at, revoked_at
- **email_tokens**: id, user_id, purpose (`verify`|`reset`), token_hash, expires_at, used_at
- **qr_codes**: id, user_id, kind (`static`|`hosted`), type, name, slug (unique, nullable), content (JSONB), style (JSONB), is_active (default true), hide_footer (default false)
- **pages**: id, qr_code_id (unique), type, data (JSONB), theme (JSONB: accent colour, light/dark)
- **uploads**: id, user_id, kind (`pdf`|`image`|`logo`), path, mime, size_bytes (`created_at` only)
- **saved_styles**: id, user_id, name, style (JSONB)
- **scans**: id, qr_code_id, scanned_at, device (`ios`|`android`|`desktop`|`other`), country (nullable, from the `CF-IPCountry` header when present), referrer (nullable). Index on (qr_code_id, scanned_at). IP addresses are never stored.
- **activity_events**: id, user_id (nullable for system events), actor_id (an admin when an admin acted), action, target_type, target_id, meta (JSONB), created_at. Index on (user_id, created_at).
- **abuse_reports**: id, qr_code_id, reason, details, status (`open`|`dismissed`|`actioned`), created_at

Actions recorded: `signup`, `email.verify`, `login`, `logout`, `password.reset`, `qr.create`, `qr.update`, `qr.delete`, `qr.download`, `qr.toggle`, `page.update`, `upload.create`, `style.save`, `plan.trial_expired`, `admin.plan_change`, `admin.trial_extend`, `admin.qr_disable`, `admin.user_disable`, `admin.report_resolve`.

`qr.download` is sent by the frontend for saved codes only (visitor downloads are not recorded).

### Slugs
7 characters from an alphabet without lookalike characters (`23456789abcdefghjkmnpqrstuvwxyz`). Generated randomly; on a collision, try again (up to 5 times). Slugs never change once created.

## 6. Scan flow (`GET /s/:slug`)
1. Find an active `qr_codes` row by slug, plus its `pages` row.
   - Not found → 404 page. Switched off → "This code is inactive" page (410).
2. Insert the scan row without waiting for it; a failure is logged, never shown to the visitor.
3. Dynamic website → 302 to the destination. App store → redirect by user agent (iOS → App Store, Android → Play); otherwise show the page.
4. Otherwise build the page template in the language from `?lang=` or `Accept-Language`, falling back to the owner's locale.
5. Headers: `Cache-Control: public, max-age=60`, strict CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.

Scans are recorded at most once per (slug, IP, 30 seconds), using the IP only in memory and never saving it, so reloads don't inflate counts.

## 7. QR designer
- Library: `qr-code-styling`, drawing in the browser.
- Options: foreground colour or two-colour gradient, background colour (transparent allowed for PNG/SVG), dot shape (square, rounded, dots, classy, classy-rounded, extra-rounded), corner frame and centre shapes and colours, logo (upload or pick from saved; size limited to 25% of the width; error correction forced to H while a logo is present), quiet zone (margin), frame with a call-to-action label (presets in Arabic and English, or custom text up to 24 characters).
- Scannability check: a contrast ratio below 4:1 between foreground and background, or a light foreground on a dark background, shows a warning. A logo always uses error correction H.
- Downloads: PNG (512/1024/2048 px), SVG, PDF (vector, via the SVG). Free for everyone.
- Saved styles for signed-in users.

## 8. Admin page
- **Overview:** new sign-ups per day (30 days), active users over 7 and 30 days (`last_active_at`), trials ending in the next 7 days, total scans and scans per day, hosted codes by type, number of open abuse reports.
- **Users:** a server-paginated table: email, name, plan, trial end, sign-up date, last active, number of codes, number of scans. Search by email or name; filter by plan and by sign-up date range.
- **One user:** profile, codes (with scan counts, links to open them), activity timeline (paginated, filter by action), and actions: Mark as paid, Extend trial by N days, Back to trial, Disable/enable account, Disable/enable a code. Every action asks for confirmation and is recorded with `actor_id`.
- **Reports:** the abuse report queue, with Dismiss or "Disable code" buttons.
- Access is checked on the server for every `/api/admin/*` route.

## 9. Security
- Passwords: argon2id; minimum 8 characters.
- Sessions: a 15-minute access token (JWT) and a 30-day refresh token that changes on each use, both in `httpOnly; Secure; SameSite=Lax` cookies. A refresh token used twice ends all of that user's sessions.
- Unverified email accounts can sign in but can't create hosted codes until they verify.
- Google sign-in via OAuth 2.0 authorization code flow; a Google account whose verified email matches an existing account is linked to it.
- Rate limits (`@nestjs/throttler`): login 10 a minute per IP, sign-up 5 an hour per IP, password reset 5 an hour per email, uploads 30 an hour per user, scan recording deduplicated as in §6.
- Uploads: allowed types are PDF, PNG, JPEG and WebP, detected from the file's contents. Limits: 10 MB per PDF, 3 MB per image. Files are stored under `UPLOADS_DIR/<user_id>/<uuid>.<ext>` and served with `nosniff` and `Content-Disposition: inline`. SVG uploads are not allowed.
- Hosted pages: all text is escaped by the template engine. URL fields accept only `http:`, `https:`, `tel:` and `mailto:`. CSP: `default-src 'self'; img-src 'self' data:; frame-src https://www.google.com; script-src 'self'; style-src 'self' 'unsafe-inline'`.
- Ownership is checked in the service layer for every code, page and upload.
- Abuse: a "Report this page" link on every hosted page; admins can disable codes and accounts.

## 10. Internationalisation
- The app and hosted pages support `ar` (right-to-left) and `en`. The user's choice is stored on the user; visitors default from the browser.
- Text lives in JSON message files per language; hosted page templates use the same keys on the server.
- Users write page content in whatever language they want; Scanvas translates only its own labels.

## 11. Error handling
- API errors use one format: `{ error: { code, message, fields? } }` with the correct HTTP status. `code` is a fixed identifier the frontend translates (for example `PLAN_LOCKED`, `QUOTA_REACHED`, `EMAIL_TAKEN`).
- Frontend: field errors appear next to the field, other errors as a toast; `PLAN_LOCKED` shows the upgrade banner.
- Hosted pages have their own 404, inactive (410) and error (500) templates in both languages.
- Background failures (scan insert, email send) are logged with context and retried where it makes sense (email: 3 attempts).

## 12. Testing
- **Backend unit tests:** plan rules (every cell of the §2 table), page content checks per type, URL scheme checks, slug generation and retry, vCard building (escaping, line folding), WiFi string escaping.
- **Backend tests against a real Postgres (testcontainers or a test database):** auth (sign up → verify → login → refresh → logout, password reset, the refresh-token reuse check), code CRUD and ownership, quota and expired-plan locking, the scan endpoint (redirect, page, inactive, 404, deduplication), the vCard download, admin actions and their recorded activity, the trial-expiry job.
- **Frontend tests (Vitest and Testing Library):** turning designer options into `qr-code-styling` settings, the contrast warning, content forms for each type.
- **One automated browser test (Playwright):** sign up → verify (test mail catcher) → create a payment page → open `/s/:slug` → page shows → the dashboard scan count goes up by 1.

## 13. Deployment and configuration
- The Dockerfile has three stages like Salary-management. The entrypoint updates the database structure, makes sure the admin from `ADMIN_EMAIL` exists, then starts the app.
- docker-compose: `api`, `postgres:16-alpine`, named volumes `scanvas_postgres_data` and `scanvas_uploads_data` (mounted at `UPLOADS_DIR`).
- Health check: `GET /api/health` (checks the database connection).
- The GitHub Action deploys to EC2 when `production` is pushed, using the same secrets as Salary-management (`EC2_HOST`, `EC2_USER`, `EC2_PRIVATE_KEY`, `TARGET_DIR`).
- `.env.example`: `PORT`, `NODE_ENV`, `PUBLIC_BASE_URL`, `DB_*`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SMTP_*`, `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD`, `UPGRADE_CONTACT`, `UPLOADS_DIR`, `TRIAL_DAYS` (default 14), `TRIAL_HOSTED_QUOTA` (default 10), `CORS_ORIGIN` (development only).
- HTTPS and the domain are handled in front of the app (reverse proxy or Cloudflare), the same way as the other projects.

## 14. Out of scope for phase 1
Online payments and self-serve plan changes; detailed customer analytics (charts, location breakdowns, CSV export); teams and shared workspaces; public API; custom domains; bulk creation from CSV; S3 storage; customer-editable slugs; event, video, MP3, coupon and feedback page types; GS1 barcodes; EPS download.

## 15. Open items to confirm before launch (not blocking the build)
- Domain availability and trademark check for "Scanvas".
- The final `UPGRADE_CONTACT` value and manual upgrade price.
- Privacy policy and terms pages (static content; to be written before public launch).
