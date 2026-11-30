# Scanvas status (updated 2026-11-30)

Scanvas is a public SaaS for QR codes and the pages behind them, competing with qr-code-generator.com. Plans 1-3 and the Plan 2 review fixes are committed (`69581cf`, `ca25b8e`). Plan 4 is built on branch `plan-4-dashboard` and is **not committed yet**.

**When committing, include `backend/src/public/` and `.gitignore`.** The old ignore rule `public/` kept the whole hosted-page module out of every earlier commit, so a fresh clone or a deploy from those commits cannot build. The rule is now `/backend/public/`.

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
| 4. Dashboard (`/app`), page builders with live phone preview, stats, settings | Built and checked in a real browser (sign-up, all six page types, uploads, preview against the real page, downloads, a PNG with a logo decoded to the right link, en/ar at 360 and 1280 px, keyboard), independently reviewed; 2 Important findings and 3 more fixed | frontend: 135 Vitest, build clean; backend: 141 unit, 92 integration, all green |
| 5. Admin UI, Google sign-in, Playwright end-to-end test | **Not started** | n/a |

## Next steps, in order
1. Commit Plan 4, including `backend/src/public/` (see above).
2. Plan 5.
3. Design finish review against the direction contract, then write `DESIGN.md`.

## Open decisions for the owner
- Should an expired owner be able to restyle the QR of an editable code? Today the page lock includes the designer, while `PRODUCT.md` says design is free on every plan.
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

- From Plan 4:
  - Counts are not pluralised ("1 scans").
  - The preview frame logs a console error because its sandbox blocks the hosted page's script.
  - The light/dark choice is drawn like two checkboxes.
  - The unsaved-changes warning does not cover the browser's Back button, and Sign out does not ask.
  - A real session loss while editing goes to sign-in and drops the draft.
  - Failed requests are retried 3 times, so a missing code shows "Loading" for about 7 seconds before "Nothing here".
  - If the fresh request for a code fails and a cached copy exists, the editor opens the cached copy.
  - The sign-up tab keeps saying "Confirm your email" until reloaded.
  - Retrying a failed save from the home page or the pending link uploads the logo again.
  - The sample code on an unsaved page is marked only by its caption.
  - A failed background refresh replaces the loaded list with the error message.
  - The preview was checked in Chrome only; check Firefox and Safari.

## How to run
If another program holds port 3000 (a `leadsmith` container did on 2026-11-30), the dev proxy reaches that program instead. Stop it, or build the frontend, copy `frontend/dist` to `backend/public` and run the backend on another `PORT`.

```bash
# test database (Docker in WSL; WSL shuts down between commands, so keep it alive)
wsl -e sh -c "docker start scanvas-test-pg && exec sleep 86400"   # first time: see README for docker run
cd backend && npm test && npm run test:int
cd frontend && npx vitest run && npm run build
```
Deploy: push to `production`; see `README.md` for the required secrets and `.env`.
