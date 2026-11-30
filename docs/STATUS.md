# Scanvas status (updated 2026-11-30)

Scanvas is a public SaaS for QR codes and the pages behind them, competing with qr-code-generator.com. Plans 1-3 are committed (`69581cf`). The Plan 2 review fixes are **not committed yet**.

## Documents
| What | Where |
|---|---|
| Phase 1 design spec | `docs/superpowers/specs/2026-11-29-scanvas-phase1-design.md` |
| Product record (users, positioning, principles) | `PRODUCT.md` |
| Visual direction "Mashrabiya Lattice" (binding for UI work) | `.impeccable/surfaces/frontend-src-pages-home-tsx.md` |
| Plan 1: foundation, accounts, deployment | `docs/superpowers/plans/2026-11-29-scanvas-p1-01-foundation.md` |
| Plan 2: codes, pages, uploads, hosted pages, scans | `docs/superpowers/plans/2026-11-29-scanvas-p1-02-codes-pages.md` |
| Plan 3: generator, designer, auth screens, i18n | `docs/superpowers/plans/2026-11-29-scanvas-p1-03-generator-auth-i18n.md` |

## Progress
| Plan | State | Tests |
|---|---|---|
| 1. Foundation, accounts, Docker/EC2 deploy | Done, independently reviewed, 6 Important findings fixed | part of the backend totals below |
| 2. QR codes, uploads, saved styles, hosted `/s/:slug` pages, scans, abuse reports | Done, independently reviewed, 4 Important findings and 1 Minor (scheme-only URLs) fixed | backend: 141 unit, 87 integration, all green |
| 3. Home generator + designer, PNG/SVG/PDF downloads, sign-in screens, English/Arabic + RTL | Done | frontend: 69 Vitest, build clean |
| 4. Dashboard (`/app`), page builders with live phone preview, stats, settings | **Not started** | n/a |
| 5. Admin UI, Google sign-in, Playwright end-to-end test | **Not started** | n/a |

## Next steps, in order
1. Commit the Plan 2 review fixes.
2. Write and build Plan 4. Also fix: on mobile in Arabic, the header's "تسجيل الدخول" (Sign in) wraps onto two lines.
   - Uploads now return `409 UPLOAD_IN_USE`, `403 EMAIL_NOT_VERIFIED` and `403 PLAN_LOCKED`; the page builders need messages for them.
3. Plan 5.
4. Design finish review against the direction contract, then write `DESIGN.md`.

## Open decisions for the owner
- Use the real Taweena payment page as the home-page example? It needs the owner's agreement; a placeholder shop is shown until then.
- Final domain, upgrade price, `UPGRADE_CONTACT`, privacy policy and terms.
- Reverse-proxy layout on EC2, which sets `TRUST_PROXY` (1 = nginx, 2 = Cloudflare + nginx). Avoid exposing port 3000 directly.

## Known small issues (deferred)
- Login with an unknown email skips password hashing (a timing hint).
- A second click on a verify link says "invalid" instead of "already verified".
- Malformed JSON returns `BAD_REQUEST` rather than `VALIDATION_FAILED`.
- The trial-expiry job could overwrite an admin's "mark as paid" made at the same moment (Plan 5).
- CORS allows localhost origins in production.
- Owners can switch back on a code an admin disabled (Plan 5 needs a separate admin flag).
- Deleting a code leaves its files on disk until they are deleted.
- The codes list has no paging.
- HEAD requests count as scans.
- The `.vcf` file has no photo.
- Files of disabled accounts are still served.
- PDF downloads draw the frame label as an image, because jsPDF can't shape Arabic.

- From the Plan 2 review:
  - `PATCH /api/codes/:id` returns 500 for `{"name":null}`, `{"hideFooter":null}`, or a style containing `\u0000` or a lone surrogate.
  - `{"active":"false"}` switches a code on (implicit type conversion); `hideFooter` is likely affected too.
  - `/s/%`, `/s/` and `/s/<slug>/extra` return JSON errors instead of the HTML 404 page.
  - A dynamic code can point at its own short link and loop.
  - Link-preview bots (e.g. WhatsApp) count as scans.
  - A theme update with omitted fields resets them to the defaults.
  - The upload list stops at 200 files.
  - Photo EXIF data, including GPS, is published unchanged.
  - `PUBLIC_BASE_URL` is not validated at startup; a wrong value gets printed into QR codes.
  - Uploads are cached `immutable` for a year, so a cached copy can outlive a takedown or deletion (Plan 5).
  - Deleting a file while saving a page that uses it, at the same moment, can still leave the page without the file.
- Before calling Plan 5's abuse takedown done, fix the two items above about disabled accounts' files and admin-disabled codes.

## How to run
```bash
# test database (Docker in WSL; WSL shuts down between commands, so keep it alive)
wsl -e sh -c "docker start scanvas-test-pg && exec sleep 86400"   # first time: see README for docker run
cd backend && npm test && npm run test:int
cd frontend && npx vitest run && npm run build
```
Deploy: push to `production`; see `README.md` for the required secrets and `.env`.
