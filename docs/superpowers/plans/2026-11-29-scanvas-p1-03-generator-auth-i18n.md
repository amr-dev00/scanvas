# Scanvas Phase 1 · Plan 3 of 5 — Frontend: Generator, Designer, Auth Screens, i18n

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the placeholder frontend with the public Scanvas app: a free QR generator on `/` for the seven static types with a full `qr-code-styling` designer and PNG/SVG/PDF downloads, the account screens (signup, login, verify, forgot, reset) wired to the Plan 1 API, and complete English/Arabic support with RTL.

**Architecture:** React 19 SPA (Vite 8, Tailwind 4) with React Router 7 (declarative routes) and React Query 5. All network access goes through one `api()` function that sends cookies, parses `{error:{code,message,fields?}}` into `ApiError`, and performs single-flight refresh on 401. Encoders, designer-to-options mapping, contrast checks and frame composition are pure functions in `src/qr/` with unit tests; components only wire state to them. i18n is an in-house typed dictionary (`en` is the source of keys, `ar` must satisfy the same type).

**Tech Stack:** React 19, React Router 7, @tanstack/react-query 5, qr-code-styling 1.9, qrcode-generator (module matrix for the lattice reveal), jspdf 4 + svg2pdf.js 2 (vector PDF), @fontsource-variable/readex-pro, Vitest 5 + Testing Library + jsdom.

**Spec:** `docs/superpowers/specs/2026-11-29-scanvas-phase1-design.md` (§3 types, §7 designer, §10 i18n, §11 errors). **Direction contract:** `.impeccable/surfaces/frontend-src-pages-home-tsx.md` (Mashrabiya Lattice).

## Plan series (phase 1)

| # | Plan | Delivers |
|---|---|---|
| 1 | Foundation, accounts, deployment | API skeleton, auth, plans, activity, trial expiry, admin bootstrap, Docker/deploy |
| 2 | Codes, pages, uploads, hosted pages | `qr_codes`, `pages`, `uploads`, `scans`, `saved_styles`; CRUD; `/s/:slug` pages |
| **3** | **Frontend: generator, designer, auth screens, i18n (this plan)** | Public generator, designer, downloads, contrast warning, auth screens, ar/en + RTL |
| 4 | Frontend: dashboard and page builders | My codes, per-type editors with live phone preview, saved styles, plan banners |
| 5 | Admin, Google sign-in, end-to-end test | Admin API + UI, Google OAuth, Playwright E2E |

## Global Constraints

- Work only inside `frontend/`. Never edit `backend/` (Plan 2 is being built there in parallel).
- React 19, Vite 8, Tailwind 4, TypeScript 6 strict; no new UI framework or component library.
- Every request: `credentials: 'include'`, base path `/api`. Error body: `{ "error": { "code": string, "message": string, "fields"?: Record<string,string> } }`.
- Sessions are cookies `sv_at` (15 min) and `sv_rt` (path `/api/auth`, rotating). A reused refresh token ends every session, so at most one `POST /api/auth/refresh` may be in flight at a time; all 401s wait for it.
- `POST /api/auth/refresh`, `/login`, `/signup`, `/logout` never trigger a refresh themselves.
- English is the default locale; Arabic is a full peer (`dir="rtl"`, `lang="ar"` on `<html>`). Every user-visible string comes from the dictionaries. Locale persists via `PATCH /api/me {locale}` when signed in, else `localStorage['sv.locale']`.
- Palette (direction contract): walnut `#2b1d14`, honey `#c8873a`, bone `#f1e3c6`, one glaze per surface — cobalt `#1f4e8c` on the app/generator. No gradients in the UI chrome, no soft drop shadows, one-device-pixel rules, focus and state drawn as marks.
- Designer: logo forces error correction `H`; logo size ≤ 0.25 of width; frame label ≤ 24 characters; text type ≤ 500 characters.
- Scannability warning when contrast ratio < 4:1, or the foreground is lighter than the background.
- Downloads PNG 512/1024/2048, SVG, PDF (vector, from the SVG). Free, no sign-in.
- No invented prices, customers, counts or testimonials anywhere.
- No git commits in this plan run (the user commits).

## Review Focus

1. **Two requests get 401 at the same time** (the access cookie expired while the page fired `/api/me` and a PATCH): exactly one `POST /api/auth/refresh` is sent, both requests are retried once, and if the refresh fails both reject with the refresh error instead of looping. → `src/lib/api.test.ts` in Task 2.
2. **WiFi names and passwords containing `\ ; , : "`** (e.g. `Café;Guest`, `pa:ss"word\`) must be backslash-escaped so phones join the right network; an open network omits the password. → `src/qr/encode.test.ts` in Task 5.
3. **A logo plus a user-chosen error correction or oversized logo**: the options always carry `errorCorrectionLevel: 'H'` and `imageSize ≤ 0.25`, and removing the logo restores the user's level. A frame label longer than 24 characters is cut to 24. → `src/qr/design.test.ts` in Task 6.
4. **Switching to Arabic** flips `<html dir="rtl" lang="ar">` immediately, survives a reload for visitors (localStorage), and for signed-in users sends `PATCH /api/me {locale:'ar'}`. → `src/i18n/i18n.test.tsx` in Task 3.
5. **Validation errors from the server** (`VALIDATION_FAILED` with `fields.email`, `fields.password`) render next to the matching inputs and are announced (`aria-invalid`, `aria-describedby`), while a non-field error (`EMAIL_TAKEN`, `INVALID_CREDENTIALS`) shows as a toast. → `src/pages/auth/Signup.test.tsx` in Task 9.

---

## File structure (end state of this plan)

```
frontend/
  package.json  vite.config.ts  vitest.config.ts  tsconfig.app.json  index.html
  src/
    main.tsx                 providers + router mount
    App.tsx                  routes
    index.css                tokens, base, marks (focus, selection, scrollbars)
    test/setup.ts            jest-dom, cleanup, matchMedia stub
    lib/api.ts               api(), ApiError, single-flight refresh
    lib/api.test.ts
    lib/auth.tsx             AuthProvider, useAuth (GET /api/me via React Query)
    lib/toast.tsx            ToastProvider, useToast
    lib/handoff.ts           sessionStorage hand-off of generator content to /signup
    i18n/en.ts  i18n/ar.ts   dictionaries (ar typed against en)
    i18n/i18n.tsx            I18nProvider, useI18n, t(), locale persistence
    i18n/i18n.test.tsx
    qr/types.ts              QrType, per-type content shapes
    qr/encode.ts             encoders + encode(type, content)
    qr/encode.test.ts
    qr/design.ts             DesignState, defaultDesign, toQrOptions
    qr/design.test.ts
    qr/contrast.ts           contrastRatio, scannability
    qr/contrast.test.ts
    qr/frame.ts              composeFramedSvg, FRAME_PRESETS
    qr/frame.test.ts
    qr/export.ts             downloadSvg, downloadPng, downloadPdf
    components/              Header, LangSwitch, Field, Mark icons, VerifyBanner, Toaster
    generator/               Generator, TypeChips, ContentForm, LatticePanel, DesignPanel, Downloads, EditableSwitch
    generator/ContentForm.test.tsx
    pages/Home.tsx  pages/HostedSection.tsx  pages/PlansSection.tsx  pages/AppPlaceholder.tsx  pages/NotFound.tsx
    pages/auth/              AuthLayout, Signup, Login, Verify, Forgot, Reset
    pages/auth/Signup.test.tsx
```

Code blocks in this plan were expanded from the implemented files at the end of the run (see Ruling in the run report), so the plan and the code match; the code listed per task is the complete code for that task.

---

### Task 1: Test harness, tokens and fonts

**Files:**
- Create: `frontend/vitest.config.ts`, `frontend/src/test/setup.ts`
- Create: `frontend/src/layout.css`
- Modify: `frontend/package.json` (scripts `test`, `test:watch`), `frontend/index.html`, `frontend/src/index.css`, `frontend/vite.config.ts` (proxy key `^/s/`, not `/s`, which prefix-matched `/signup`), `frontend/tsconfig.app.json` (vitest globals types)

**Interfaces:**
- Produces: CSS tokens `--walnut --honey --bone --cobalt --ink-2 --rule`; utility classes `.mark-focus`, `.tile`, `.tile[aria-pressed=true]`; font family `Readex Pro Variable`.

- [ ] **Step 1:** Add vitest config and setup.

`frontend/vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    passWithNoTests: true,
  },
})
```
`frontend/src/test/setup.ts`:
```ts
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  document.documentElement.removeAttribute('dir')
  document.documentElement.setAttribute('lang', 'en')
})

if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList
}
```

- [ ] **Step 2:** Tokens and base styles.

`frontend/src/index.css`:
```css
@import "tailwindcss";

/*
 * Mashrabiya Lattice. Walnut lattice, honey light, bone wall, one cobalt glaze on the generator.
 * No gradients, no soft shadows, no grey: secondary tones are walnut thinned toward bone.
 * Rules are one device pixel. Focus and state are drawn as marks: an offset cobalt outline, a filled cell.
 */

@theme {
  --font-sans: 'Readex Pro Variable', 'Segoe UI', Tahoma, Arial, sans-serif;
  --color-walnut: #2b1d14;
  --color-walnut-2: #5a4232;
  --color-walnut-cell: #3d2a1d;
  --color-honey: #c8873a;
  --color-honey-pale: #e6c48f;
  --color-bone: #f1e3c6;
  --color-bone-2: #f7eedb;
  --color-cobalt: #1f4e8c;
  --color-cobalt-ink: #163a69;
  --color-turquoise: #2f8f83;
  --color-alarm: #8f2a1c;
}

:root {
  --walnut: var(--color-walnut);
  --ink-2: var(--color-walnut-2);
  --honey: var(--color-honey);
  --bone: var(--color-bone);
  --bone-2: var(--color-bone-2);
  --cobalt: var(--color-cobalt);
  --rule: 1px solid var(--color-walnut);
  --rule-soft: 1px solid color-mix(in srgb, var(--color-walnut) 28%, var(--color-bone));
  --gutter: clamp(16px, 4vw, 48px);
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  color-scheme: light;
  font-family: var(--font-sans);
  font-optical-sizing: auto;
  color: var(--walnut);
  background: var(--bone);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
  scrollbar-color: var(--walnut) var(--bone);
}

@media (min-resolution: 2dppx) {
  :root {
    --rule: 0.5px solid var(--color-walnut);
  }
}

html {
  -webkit-text-size-adjust: 100%;
}

body {
  margin: 0;
  min-height: 100dvh;
  background: var(--bone);
  font-size: 1rem;
  line-height: 1.55;
}

:lang(ar) body,
body:lang(ar) {
  line-height: 1.7;
}

/* Arabic is cursive: tracking breaks the joins. */
:lang(ar) * {
  letter-spacing: 0 !important;
}

::selection {
  background: var(--color-honey);
  color: var(--color-walnut);
}

input,
textarea,
select {
  caret-color: var(--color-cobalt);
}

a {
  color: inherit;
  text-underline-offset: 0.22em;
  text-decoration-thickness: 1px;
}

a:hover {
  text-decoration-thickness: 2px;
}

:focus-visible {
  outline: 2px solid var(--color-cobalt);
  outline-offset: 3px;
}

.on-dark :focus-visible,
.on-dark:focus-visible {
  outline-color: var(--color-honey);
}

h1,
h2,
h3 {
  text-wrap: balance;
  margin: 0;
}

p {
  text-wrap: pretty;
  margin: 0;
}

.display {
  font-size: clamp(2rem, 1.2rem + 1.6vw, 2.75rem);
  line-height: 1.06;
  font-weight: 620;
  letter-spacing: -0.025em;
}

.h2 {
  font-size: clamp(1.6rem, 1.1rem + 1.6vw, 2.5rem);
  line-height: 1.1;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.h3 {
  font-size: 1.125rem;
  line-height: 1.3;
  font-weight: 600;
}

.lede {
  font-size: clamp(1.05rem, 1rem + 0.3vw, 1.2rem);
  color: var(--ink-2);
  max-width: 44ch;
}

.muted {
  color: var(--ink-2);
}

.num {
  font-variant-numeric: tabular-nums;
}

.wrap {
  max-width: 1320px;
  margin-inline: auto;
  padding-inline: var(--gutter);
}

.skip {
  position: absolute;
  inset-inline-start: 12px;
  top: -60px;
  background: var(--walnut);
  color: var(--bone);
  padding: 8px 14px;
  z-index: 50;
}

.skip:focus {
  top: 12px;
}

/* ---------- controls ---------- */

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 48px;
  padding: 0 22px;
  font: inherit;
  font-weight: 560;
  border: var(--rule);
  border-radius: 0;
  background: transparent;
  color: var(--walnut);
  cursor: pointer;
  text-decoration: none;
  transition:
    background-color 140ms var(--ease-out),
    color 140ms var(--ease-out);
  -webkit-tap-highlight-color: transparent;
}

.btn:hover {
  background: var(--bone-2);
}

.btn:active {
  transform: translateY(1px);
}

.btn-primary {
  background: var(--cobalt);
  border-color: var(--cobalt);
  color: #fff;
}

.btn-primary:hover {
  background: var(--color-cobalt-ink);
  border-color: var(--color-cobalt-ink);
}

.btn[disabled],
.btn[aria-disabled='true'] {
  cursor: not-allowed;
  background: transparent;
  border-style: dashed;
  color: var(--ink-2);
  transform: none;
}

.btn-lg {
  min-height: 56px;
  font-size: 1.0625rem;
  padding: 0 28px;
}

.btn-quiet {
  border-color: transparent;
  padding-inline: 10px;
}

.btn-quiet:hover {
  background: transparent;
  text-decoration: underline;
  text-underline-offset: 0.22em;
}

.field {
  display: grid;
  gap: 6px;
}

.field-label {
  font-size: 0.9375rem;
  font-weight: 560;
}

.field-hint {
  font-size: 0.875rem;
  color: var(--ink-2);
}

.field-error {
  font-size: 0.875rem;
  color: var(--color-alarm);
  display: flex;
  gap: 8px;
  align-items: baseline;
}

.field-error::before {
  content: '';
  flex: none;
  width: 8px;
  height: 8px;
  background: var(--color-alarm);
  transform: translateY(-1px);
}

.input {
  width: 100%;
  min-height: 48px;
  padding: 10px 14px;
  font: inherit;
  color: var(--walnut);
  background: var(--bone-2);
  border: var(--rule);
  border-radius: 0;
}

.input::placeholder {
  color: var(--ink-2);
  opacity: 1;
}

.input:hover {
  background: #fbf5e9;
}

.input:focus-visible {
  outline-offset: 0;
  background: #fffaf0;
}

.input[aria-invalid='true'] {
  border-color: var(--color-alarm);
  box-shadow: inset 0 0 0 1px var(--color-alarm);
}

.input-xl {
  min-height: 64px;
  font-size: 1.25rem;
  padding-inline: 18px;
}

textarea.input {
  min-height: 110px;
  resize: vertical;
}

select.input {
  appearance: none;
  padding-inline-end: 40px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%232b1d14' stroke-width='1.5'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 14px center;
}

[dir='rtl'] select.input {
  background-position: left 14px center;
}

/* Tiles: unselected = bone with one rule; selected = glazed cobalt with a filled cell mark. */
.tiles {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tile {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  font: inherit;
  font-size: 0.9375rem;
  font-weight: 520;
  color: var(--walnut);
  background: var(--bone-2);
  border: var(--rule);
  border-radius: 0;
  cursor: pointer;
  transition:
    background-color 140ms var(--ease-out),
    color 140ms var(--ease-out);
}

.tile::before {
  content: '';
  width: 8px;
  height: 8px;
  border: var(--rule);
  flex: none;
}

.tile:hover {
  background: #fbf5e9;
}

.tile[aria-pressed='true'],
.tile[aria-checked='true'] {
  background: var(--cobalt);
  border-color: var(--cobalt);
  color: #fff;
}

.tile[aria-pressed='true']::before,
.tile[aria-checked='true']::before {
  background: #fff;
  border-color: #fff;
}

.tile-sm {
  min-height: 38px;
  padding: 0 10px;
  font-size: 0.875rem;
}

/* Switch: a track with one cell that moves and fills. */
.switch {
  appearance: none;
  position: relative;
  flex: none;
  width: 44px;
  height: 24px;
  margin: 0;
  border: var(--rule);
  background: var(--bone-2);
  cursor: pointer;
}

.switch::after {
  content: '';
  position: absolute;
  top: 4px;
  inset-inline-start: 4px;
  width: 14px;
  height: 14px;
  border: var(--rule);
  background: var(--bone);
  transition: inset-inline-start 160ms var(--ease-out);
}

.switch:checked {
  background: var(--cobalt);
  border-color: var(--cobalt);
}

.switch:checked::after {
  inset-inline-start: 24px;
  background: #fff;
  border-color: #fff;
}

.check {
  appearance: none;
  flex: none;
  width: 20px;
  height: 20px;
  margin: 0;
  border: var(--rule);
  background: var(--bone-2);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.check:checked::after {
  content: '';
  width: 10px;
  height: 10px;
  background: var(--cobalt);
}

.range {
  width: 100%;
  accent-color: var(--cobalt);
}

.swatch {
  appearance: none;
  flex: none;
  width: 44px;
  height: 44px;
  padding: 3px;
  border: var(--rule);
  border-radius: 0;
  background: var(--bone-2);
  cursor: pointer;
}

.swatch::-webkit-color-swatch-wrapper {
  padding: 0;
}

.swatch::-webkit-color-swatch {
  border: none;
  border-radius: 0;
}

.swatch::-moz-color-swatch {
  border: none;
  border-radius: 0;
}

.lang-switch {
  display: inline-flex;
  border: var(--rule);
}

.lang-switch button {
  font: inherit;
  font-size: 0.875rem;
  min-height: 36px;
  padding: 0 12px;
  border: 0;
  background: transparent;
  color: var(--walnut);
  cursor: pointer;
}

.lang-switch button + button {
  border-inline-start: var(--rule);
}

.lang-switch button[aria-pressed='true'] {
  background: var(--walnut);
  color: var(--bone);
}

/* ---------- lattice panel ---------- */

.panel-stage {
  position: relative;
  /* honey light thrown through the screen onto the bone wall */
  padding-block-end: 28px;
  padding-inline-end: 28px;
}

[dir='rtl'] .panel-stage {
  padding-inline-end: 0;
  padding-inline-start: 28px;
}

.panel-light {
  position: absolute;
  inset-block-start: 28px;
  inset-inline-start: 28px;
  width: calc(100% - 28px);
  height: calc(100% - 28px);
  color: var(--color-honey);
  opacity: 0.55;
  pointer-events: none;
}

[dir='rtl'] .panel-light {
  inset-inline-start: 0;
  transform: scaleX(-1);
}

.panel {
  position: relative;
  aspect-ratio: 1;
  background: var(--walnut);
  padding: clamp(12px, 2.4%, 22px);
}

.panel-face {
  position: relative;
  width: 100%;
  height: 100%;
}

.frame-box {
  position: relative;
  height: 100%;
  max-width: 100%;
  margin-inline: auto;
}

.frame-art,
.frame-art > svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.qr-slot {
  position: absolute;
}

.qr-mount,
.qr-mount > svg,
.qr-mount > canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.panel-cells {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transition: opacity 420ms var(--ease-out);
}

.panel-cells rect {
  transition: fill 220ms var(--ease-out);
}

@media (prefers-reduced-motion: reduce) {
  .panel-cells,
  .panel-cells rect {
    transition: none !important;
  }
}

.status {
  display: flex;
  gap: 10px;
  align-items: baseline;
  font-size: 0.9375rem;
}

.status::before {
  content: '';
  flex: none;
  width: 10px;
  height: 10px;
  border: var(--rule);
  transform: translateY(1px);
}

.status[data-tone='ok']::before {
  background: var(--cobalt);
  border-color: var(--cobalt);
}

.status[data-tone='warn'] {
  color: var(--color-alarm);
}

.status[data-tone='warn']::before {
  background: var(--color-alarm);
  border-color: var(--color-alarm);
}

/* ---------- design panel ---------- */

.design-group {
  display: grid;
  gap: 12px;
  padding-block: 18px;
  border-block-start: var(--rule-soft);
}

.design-group:first-child {
  border-block-start: 0;
  padding-block-start: 4px;
}

.design-group > legend,
.design-legend {
  font-weight: 600;
  font-size: 0.9375rem;
  padding: 0;
  margin-bottom: 2px;
}

fieldset {
  border: 0;
  margin: 0;
  min-width: 0;
  padding: 0;
}

/* ---------- toasts and banners ---------- */

.toasts {
  position: fixed;
  inset-block-end: 16px;
  inset-inline-start: 16px;
  display: grid;
  gap: 8px;
  z-index: 40;
  max-width: min(420px, calc(100vw - 32px));
}

.toast {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 14px 16px;
  background: var(--walnut);
  color: var(--bone);
  animation: toast-in 260ms var(--ease-out);
}

.toast[data-tone='error'] {
  border-inline-start: 1px solid var(--color-honey);
}

.toast::before {
  content: '';
  flex: none;
  width: 10px;
  height: 10px;
  margin-top: 7px;
  background: var(--color-honey);
}

.toast button {
  margin-inline-start: auto;
  font: inherit;
  font-size: 0.875rem;
  color: var(--bone);
  background: transparent;
  border: 1px solid var(--bone);
  padding: 2px 10px;
  cursor: pointer;
}

@keyframes toast-in {
  from {
    transform: translateY(8px);
  }
  to {
    transform: none;
  }
}

.band {
  background: var(--color-honey-pale);
  border-block-end: var(--rule);
}

.phone {
  border: var(--rule);
  background: #fffaf0;
  width: min(100%, 320px);
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 1ms !important;
    transition-duration: 1ms !important;
  }
}
```
`frontend/src/layout.css`:
```css
/* Page layouts. Tokens and controls live in index.css. */

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

[dir='rtl'] .flip-rtl {
  transform: scaleX(-1);
}

.page-pad {
  padding-block: clamp(40px, 8vw, 96px);
}

.narrow {
  max-width: 720px;
}

.form-stack {
  display: grid;
  gap: 18px;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.check-row,
.switch-row {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}

/* ---------- header and footer ---------- */

.site-header {
  border-block-end: var(--rule);
}

.site-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 68px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 640;
  font-size: 1.1875rem;
  letter-spacing: -0.01em;
  text-decoration: none;
}

.site-nav {
  display: flex;
  align-items: center;
  gap: 10px;
}

.nav-link {
  font-size: 0.9375rem;
  font-weight: 520;
  text-decoration: none;
  padding: 8px 6px;
  min-height: 0;
}

.nav-link:hover {
  text-decoration: underline;
}

.nav-signup {
  min-height: 40px;
  padding: 0 16px;
  font-size: 0.9375rem;
}

.site-footer {
  border-block-start: var(--rule);
  margin-block-start: clamp(48px, 8vw, 96px);
}

.site-footer-row {
  padding-block: 28px;
  font-size: 0.9375rem;
}

.band-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 20px;
  padding-block: 10px;
  font-size: 0.9375rem;
}

.band-btn {
  min-height: 38px;
  font-size: 0.9375rem;
}

.band-done {
  font-weight: 560;
}

/* ---------- generator ---------- */

.generator {
  display: grid;
  gap: 24px;
  padding-block: clamp(24px, 3.4vw, 48px) clamp(40px, 6vw, 72px);
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas:
    "intro"
    "form"
    "panel"
    "download"
    "edit";
}

.gen-intro {
  grid-area: intro;
  display: grid;
  gap: 12px;
}

.gen-form {
  grid-area: form;
  display: grid;
  gap: 20px;
}

.gen-download {
  grid-area: download;
}

.gen-edit {
  grid-area: edit;
}

.gen-panel {
  grid-area: panel;
  display: grid;
  gap: 14px;
  align-content: start;
}

.gen-design {
  display: grid;
  gap: 8px;
  align-content: start;
}

.type-chips {
  display: grid;
  gap: 10px;
}

.editable {
  display: grid;
  gap: 8px;
  padding-block-start: 18px;
  border-block-start: var(--rule-soft);
}

.downloads {
  display: grid;
  gap: 10px;
}

.downloads-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  align-items: end;
}

@media (min-width: 420px) {
  .downloads-row {
    grid-template-columns: minmax(150px, 2fr) 3fr;
  }

  .downloads-row select.input {
    min-height: 56px;
  }
}

.download-btn {
  width: 100%;
}

.gen-panel .panel-stage {
  width: 100%;
}

.design-toggle {
  justify-self: start;
}

.design-panel {
  padding-block-start: 10px;
}

.colour-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  align-items: center;
}

.colour {
  display: grid;
  grid-template-columns: 44px auto;
  grid-template-rows: auto auto;
  column-gap: 10px;
  align-items: center;
}

.colour .swatch {
  grid-row: 1 / 3;
}

.colour-label {
  font-size: 0.8125rem;
  color: var(--ink-2);
}

.colour-hex {
  min-height: 30px;
  width: 9ch;
  padding: 2px 8px;
  font-size: 0.875rem;
}

.tile-icon {
  gap: 8px;
}

.tile-icon::before {
  display: none;
}

.logo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.logo-thumb {
  width: 48px;
  height: 48px;
  object-fit: contain;
  border: var(--rule);
  background: #fff;
}

@media (max-width: 559px) {
  .type-chips .tile {
    min-height: 40px;
    padding: 0 11px;
    font-size: 0.875rem;
    gap: 7px;
  }

  .type-chips .tiles {
    gap: 5px;
  }
}

@media (min-width: 960px) {
  .generator {
    column-gap: clamp(40px, 5vw, 88px);
    row-gap: 26px;
    grid-template-columns: minmax(0, 4fr) minmax(0, 6fr);
    grid-template-rows: auto auto auto auto 1fr;
    grid-template-areas:
      "intro panel"
      "form panel"
      "download panel"
      "edit panel"
      ". panel";
  }

  .gen-panel {
    justify-self: end;
    width: 100%;
    max-width: max(420px, min(100%, calc(100dvh - 200px)));
  }
}

@media (min-width: 960px) and (max-height: 760px) {
  .display {
    font-size: 2.25rem;
  }
}

/* ---------- hosted pages section ---------- */

.hosted {
  border-block-start: var(--rule);
  padding-block: clamp(48px, 8vw, 104px);
}

.hosted-grid {
  display: grid;
  gap: 48px;
}

.hosted-copy {
  display: grid;
  gap: 18px;
  align-content: start;
  justify-items: start;
}

.kinds {
  margin: 10px 0 14px;
  width: 100%;
  border-block-start: var(--rule);
}

.kind {
  display: grid;
  gap: 4px;
  padding-block: 16px;
  border-block-end: var(--rule-soft);
}

.kind dd {
  margin: 0;
  max-width: 60ch;
}

@media (min-width: 720px) {
  .kind {
    grid-template-columns: minmax(150px, 2fr) 5fr;
    gap: 24px;
    align-items: baseline;
  }
}

@media (min-width: 1100px) {
  .hosted-grid {
    grid-template-columns: minmax(0, 7fr) minmax(0, 4fr);
    gap: clamp(48px, 6vw, 112px);
  }
}

.sample {
  margin: 0;
  display: grid;
  gap: 12px;
  justify-items: center;
  align-content: start;
}

.sample-tag {
  font-size: 0.8125rem;
  font-weight: 600;
  padding: 2px 10px;
  background: var(--walnut);
  color: var(--bone);
}

.sample-caption {
  max-width: 320px;
  text-align: center;
}

.hp-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px;
  background: var(--color-turquoise);
  color: #fff;
}

.hp-logo {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
  width: 40px;
  height: 40px;
  padding: 5px;
  border: 1px solid #fff;
}

.hp-logo i {
  background: #fff;
}

.hp-shop {
  font-weight: 600;
  font-size: 1.0625rem;
}

.hp-body {
  padding: 6px 18px 18px;
}

.hp-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #1f6b62;
  padding-block: 14px 6px;
}

.hp-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-block: 10px;
  border-block-end: 1px solid #d9ccb0;
}

.hp-name {
  font-weight: 560;
  font-size: 0.9375rem;
}

.hp-value {
  font-size: 0.875rem;
  color: var(--ink-2);
}

.hp-btn {
  font-size: 0.8125rem;
  font-weight: 560;
  padding: 6px 12px;
  background: #1f6b62;
  color: #fff;
}

.hp-btn-quiet {
  background: transparent;
  color: #1f6b62;
  border: 1px solid #1f6b62;
}

/* ---------- plans ---------- */

.plans {
  border-block-start: var(--rule);
  padding-block: clamp(48px, 8vw, 104px) 0;
}

.plans .wrap {
  display: grid;
  gap: 28px;
  justify-items: start;
}

.plans-row {
  display: grid;
  width: 100%;
  border-block-start: var(--rule);
}

.plan {
  display: grid;
  gap: 8px;
  align-content: start;
  padding-block: 20px;
  border-block-end: var(--rule-soft);
}

.plan p {
  max-width: 48ch;
}

@media (min-width: 860px) {
  .plans-row {
    grid-template-columns: repeat(3, 1fr);
    border-block-end: var(--rule);
  }

  .plan {
    padding: 24px 28px 28px;
    border-block-end: 0;
  }

  .plan:first-child {
    padding-inline-start: 0;
  }

  .plan + .plan {
    border-inline-start: var(--rule);
  }
}

/* ---------- account screens ---------- */

.auth {
  padding-block: clamp(40px, 7vw, 88px);
}

.auth-col {
  max-width: 440px;
  display: grid;
  gap: 14px;
}

.auth-lede {
  margin-block-end: 10px;
}

.auth-body {
  display: grid;
  gap: 20px;
  padding-block-start: 22px;
  border-block-start: var(--rule);
}

.auth-body > .btn {
  justify-self: start;
}

.auth-foot {
  padding-block-start: 18px;
  border-block-start: var(--rule-soft);
  font-size: 0.9375rem;
}

.auth-aside {
  font-size: 0.9375rem;
  justify-self: start;
}

@media (max-width: 520px) {
  .nav-signup {
    display: none;
  }
}
```
`frontend/vite.config.ts`:
```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  server: {
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
      '^/s/': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
})
```
`frontend/index.html`:
```html
<!doctype html>
<html lang="en" dir="ltr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#2b1d14" />
    <meta name="description" content="Design a QR code for free: colours, logo, frame, PNG, SVG and PDF. Sign up to put an editable page behind it." />
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Crect width=%2732%27 height=%2732%27 fill=%27%232b1d14%27/%3E%3Cg fill=%27%23f1e3c6%27%3E%3Crect x=%275%27 y=%275%27 width=%276%27 height=%276%27/%3E%3Crect x=%2713%27 y=%275%27 width=%276%27 height=%276%27/%3E%3Crect x=%2721%27 y=%275%27 width=%276%27 height=%276%27/%3E%3Crect x=%275%27 y=%2713%27 width=%276%27 height=%276%27/%3E%3Crect x=%275%27 y=%2721%27 width=%276%27 height=%276%27/%3E%3Crect x=%2713%27 y=%2721%27 width=%276%27 height=%276%27/%3E%3C/g%3E%3Crect x=%2721%27 y=%2713%27 width=%276%27 height=%276%27 fill=%27%23c8873a%27/%3E%3Crect x=%2721%27 y=%2721%27 width=%276%27 height=%276%27 fill=%27%23c8873a%27/%3E%3C/svg%3E" />
    <title>Scanvas · QR codes and the pages behind them</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 3:** Run `npx vitest run` → "No test files found" exits cleanly with `--passWithNoTests`.

### Task 2: API client with typed errors and single-flight refresh

**Files:**
- Create: `frontend/src/lib/api.ts`
- Test: `frontend/src/lib/api.test.ts`

**Interfaces:**
- Produces: `class ApiError extends Error { status: number; code: string; fields?: Record<string,string> }`; `api<T>(path: string, init?: { method?: string; body?: unknown; signal?: AbortSignal }): Promise<T>` (path relative to `/api`, JSON body, returns `undefined` for 204); `setOnSessionLost(fn: () => void)`; `__resetApiForTests()`.

- [ ] **Step 1: Write the failing tests** (Review Focus 1: two parallel 401s → one refresh; failed refresh rejects both without a loop; auth endpoints never refresh; error parsing incl. non-JSON 502 → `ApiError('NETWORK'|'HTTP_502')`).

`frontend/src/lib/api.test.ts`:
```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, setOnSessionLost, __resetApiForTests } from './api'

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
  })
}

const fail = (p: Promise<unknown>): Promise<ApiError> =>
  p.then(
    () => {
      throw new Error('expected a rejection')
    },
    (e: ApiError) => e,
  )

const unauth = () => json(401, { error: { code: 'UNAUTHENTICATED', message: 'Please sign in' } })

describe('api', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  beforeEach(() => {
    __resetApiForTests()
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  const calls = (path: string) =>
    fetchMock.mock.calls.filter(([url]) => String(url) === `/api${path}`).length

  it('sends cookies and JSON, and parses the response', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { user: { id: '1' } }))
    const out = await api<{ user: { id: string } }>('/me', { method: 'PATCH', body: { locale: 'ar' } })
    expect(out.user.id).toBe('1')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/me')
    expect(init.credentials).toBe('include')
    expect(init.method).toBe('PATCH')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(init.body).toBe('{"locale":"ar"}')
  })

  it('returns undefined for 204', async () => {
    fetchMock.mockResolvedValueOnce(json(204))
    await expect(api('/auth/forgot-password', { method: 'POST', body: {} })).resolves.toBeUndefined()
  })

  it('parses the error body into ApiError with code and fields', async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, { error: { code: 'VALIDATION_FAILED', message: 'Invalid input', fields: { email: 'Enter a valid email address' } } }),
    )
    const err = await fail(api('/auth/signup', { method: 'POST', body: {} }))
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(400)
    expect(err.code).toBe('VALIDATION_FAILED')
    expect(err.fields).toEqual({ email: 'Enter a valid email address' })
  })

  it('maps a non-JSON error to HTTP_<status> and a thrown fetch to NETWORK', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>bad gateway</html>', { status: 502 }))
    expect((await fail(api('/me'))).code).toBe('HTTP_502')
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const err = await fail(api('/me'))
    expect(err.code).toBe('NETWORK')
    expect(err.status).toBe(0)
  })

  it('two parallel 401s trigger exactly one refresh and both retry once', async () => {
    let refreshed = false
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/auth/refresh') {
        await new Promise((r) => setTimeout(r, 10))
        refreshed = true
        return json(200, { user: { id: '1' } })
      }
      return refreshed ? json(200, { ok: url }) : unauth()
    })
    const [a, b] = await Promise.all([api<{ ok: string }>('/me'), api<{ ok: string }>('/codes')])
    expect(a.ok).toBe('/api/me')
    expect(b.ok).toBe('/api/codes')
    expect(calls('/auth/refresh')).toBe(1)
    expect(calls('/me')).toBe(2)
    expect(calls('/codes')).toBe(2)
  })

  it('a failed refresh rejects every waiting request once, without looping, and reports the lost session', async () => {
    const lost = vi.fn()
    setOnSessionLost(lost)
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/auth/refresh') {
        await new Promise((r) => setTimeout(r, 5))
        return json(401, { error: { code: 'REFRESH_REUSED', message: 'Your session ended' } })
      }
      return unauth()
    })
    const results = await Promise.allSettled([api('/me'), api('/codes'), api('/styles')])
    for (const r of results) {
      expect(r.status).toBe('rejected')
      expect((r as PromiseRejectedResult).reason.code).toBe('REFRESH_REUSED')
    }
    expect(calls('/auth/refresh')).toBe(1)
    expect(calls('/me')).toBe(1)
    expect(lost).toHaveBeenCalledTimes(1)
  })

  it('a later 401 after a finished refresh starts a new refresh', async () => {
    fetchMock
      .mockResolvedValueOnce(unauth())
      .mockResolvedValueOnce(json(200, {}))
      .mockResolvedValueOnce(json(200, { n: 1 }))
      .mockResolvedValueOnce(unauth())
      .mockResolvedValueOnce(json(200, {}))
      .mockResolvedValueOnce(json(200, { n: 2 }))
    expect(await api('/me')).toEqual({ n: 1 })
    expect(await api('/me')).toEqual({ n: 2 })
    expect(calls('/auth/refresh')).toBe(2)
  })

  it.each(['/auth/login', '/auth/signup', '/auth/refresh', '/auth/logout'])('%s never triggers a refresh', async (path) => {
    fetchMock.mockResolvedValue(json(401, { error: { code: 'INVALID_CREDENTIALS', message: 'no' } }))
    const err = await fail(api(path, { method: 'POST', body: {} }))
    expect(err.code).toBe('INVALID_CREDENTIALS')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
```

- [ ] **Step 2:** Run `npx vitest run src/lib/api.test.ts` → FAIL (module not found).
- [ ] **Step 3: Implement.**

`frontend/src/lib/api.ts`:
```ts
/**
 * One way to talk to the Scanvas API.
 * - Cookies always travel (`credentials: 'include'`).
 * - Errors become ApiError with the server's fixed `code` (translated by the UI) and optional `fields`.
 * - A 401 triggers a refresh. Only one POST /api/auth/refresh is ever in flight: the server rotates the
 *   refresh token on every use and treats a reused token as theft (ending every session), so parallel
 *   requests that got 401 must share the same refresh and retry once after it.
 */

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: Record<string, string>

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export interface ApiInit {
  method?: string
  body?: unknown
  signal?: AbortSignal
}

const BASE = '/api'
const NO_REFRESH = new Set(['/auth/refresh', '/auth/login', '/auth/signup', '/auth/logout'])

let refreshing: Promise<void> | null = null
let onSessionLost: (() => void) | null = null

export function setOnSessionLost(fn: (() => void) | null): void {
  onSessionLost = fn
}

export function __resetApiForTests(): void {
  refreshing = null
  onSessionLost = null
}

async function send(path: string, init: ApiInit): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  let body: string | undefined
  if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(init.body)
  }
  try {
    return await fetch(`${BASE}${path}`, {
      method: init.method ?? 'GET',
      credentials: 'include',
      headers,
      body,
      signal: init.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError(0, 'NETWORK', 'Network error')
  }
}

async function toError(res: Response): Promise<ApiError> {
  try {
    const data = (await res.json()) as { error?: { code?: string; message?: string; fields?: Record<string, string> } }
    if (data?.error?.code) {
      return new ApiError(res.status, data.error.code, data.error.message ?? '', data.error.fields)
    }
  } catch {
    // not JSON (proxy error page, empty body)
  }
  return new ApiError(res.status, `HTTP_${res.status}`, res.statusText || 'Request failed')
}

function refreshOnce(): Promise<void> {
  if (!refreshing) {
    refreshing = (async () => {
      const res = await send('/auth/refresh', { method: 'POST' })
      if (!res.ok) {
        const err = await toError(res)
        onSessionLost?.()
        throw err
      }
    })().finally(() => {
      refreshing = null
    })
  }
  return refreshing
}

async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) throw await toError(res)
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export async function api<T = unknown>(path: string, init: ApiInit = {}): Promise<T> {
  let res = await send(path, init)
  if (res.status === 401 && !NO_REFRESH.has(path)) {
    await refreshOnce()
    res = await send(path, init)
  }
  return parse<T>(res)
}
```

- [ ] **Step 4:** Run the test → PASS.

### Task 3: i18n dictionaries, provider and persisted language switch

**Files:**
- Create: `frontend/src/i18n/en.ts`, `frontend/src/i18n/ar.ts`, `frontend/src/i18n/i18n.tsx`
- Test: `frontend/src/i18n/i18n.test.tsx`

**Interfaces:**
- Consumes: `api` (Task 2).
- Produces: `type MessageKey = keyof typeof en`; `type Locale = 'en'|'ar'`; `I18nProvider({ children, signedIn?: boolean })`; `useI18n(): { locale, dir, t(key, vars?), setLocale(l) }`; `initialLocale(): Locale` (localStorage → `navigator.language` starting with `ar` → `en`). `ar` is declared `Record<MessageKey,string>` so a missing Arabic string fails `tsc`.

- [ ] **Step 1: Write the failing tests** (Review Focus 4: switch flips `dir`/`lang`; persists in localStorage when signed out; PATCHes `/api/me` when signed in; `t()` interpolates `{n}`; every `en` key has a non-empty `ar` value).

`frontend/src/i18n/i18n.test.tsx`:
```tsx
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nProvider, initialLocale, interpolate, useI18n } from './i18n'
import en from './en'
import ar from './ar'
import { LangSwitch } from '../components/LangSwitch'
import { __resetApiForTests } from '../lib/api'

function Probe() {
  const { t } = useI18n()
  return <p>{t('home.title')}</p>
}

afterEach(() => {
  vi.unstubAllGlobals()
  __resetApiForTests()
  window.history.replaceState(null, '', '/')
})

describe('i18n', () => {
  it('every English key has a non-empty Arabic message with the same placeholders', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(ar[key], key).toBeTruthy()
      const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
      expect(vars(ar[key]), key).toBe(vars(en[key]))
    }
  })

  it('interpolates variables', () => {
    expect(interpolate('{n} of {max}', { n: 3, max: 500 })).toBe('3 of 500')
  })

  it('defaults to English, then a stored choice, then ?lang=, then an Arabic browser', () => {
    expect(initialLocale()).toBe('en')
    vi.stubGlobal('navigator', { language: 'ar-EG' })
    expect(initialLocale()).toBe('ar')
    localStorage.setItem('sv.locale', 'en')
    expect(initialLocale()).toBe('en')
    window.history.replaceState(null, '', '/?lang=ar')
    expect(initialLocale()).toBe('ar')
  })

  it('switching to Arabic flips dir and lang on <html> and persists for visitors', async () => {
    render(
      <I18nProvider>
        <LangSwitch />
        <Probe />
      </I18nProvider>,
    )
    expect(document.documentElement.getAttribute('dir')).toBe('ltr')
    expect(document.documentElement.lang).toBe('en')
    await userEvent.click(screen.getByRole('button', { name: 'العربية' }))
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')
    expect(screen.getByText(ar['home.title'])).toBeInTheDocument()
    expect(localStorage.getItem('sv.locale')).toBe('ar')
  })

  it('a stored Arabic choice survives a reload', () => {
    localStorage.setItem('sv.locale', 'ar')
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    )
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    expect(screen.getByText(ar['home.title'])).toBeInTheDocument()
  })

  it('signed in, the switch sends PATCH /api/me {locale} and reports the updated user', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ user: { id: 'u1', locale: 'ar' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const updated = vi.fn()
    render(
      <I18nProvider signedIn userLocale="en" onUserUpdated={updated}>
        <LangSwitch />
      </I18nProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'العربية' }))
    await act(async () => {})
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/me')
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(String(init.body))).toEqual({ locale: 'ar' })
    expect(updated).toHaveBeenCalledWith({ id: 'u1', locale: 'ar' })
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
  })

  it("adopts the signed-in user's stored locale", () => {
    render(
      <I18nProvider signedIn userLocale="ar">
        <Probe />
      </I18nProvider>,
    )
    expect(document.documentElement.lang).toBe('ar')
  })
})
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Implement.** Arabic is written natively (Egyptian-market Modern Standard Arabic, short imperative verbs, Western digits kept for sizes and phone numbers).

`frontend/src/i18n/i18n.tsx`:
```tsx
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import en from './en'
import type { MessageKey } from './en'
import ar from './ar'
import { api } from '../lib/api'

export type Locale = 'en' | 'ar'
export type { MessageKey }
export type Vars = Record<string, string | number>

const DICTS: Record<Locale, Record<MessageKey, string>> = { en, ar }
const STORAGE_KEY = 'sv.locale'

export function isLocale(v: unknown): v is Locale {
  return v === 'en' || v === 'ar'
}

export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
}

function readStored(): Locale | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return isLocale(v) ? v : null
  } catch {
    return null
  }
}

function store(l: Locale) {
  try {
    localStorage.setItem(STORAGE_KEY, l)
  } catch {
    // private mode: the choice lasts for this page only
  }
}

/** ?lang= (shared links) → stored choice → an Arabic browser → English. */
export function initialLocale(): Locale {
  const fromUrl = new URLSearchParams(window.location.search).get('lang')
  if (isLocale(fromUrl)) return fromUrl
  const stored = readStored()
  if (stored) return stored
  const nav = typeof navigator !== 'undefined' ? navigator.language : ''
  return nav?.toLowerCase().startsWith('ar') ? 'ar' : 'en'
}

export interface I18nValue {
  locale: Locale
  dir: 'ltr' | 'rtl'
  t: (key: MessageKey, vars?: Vars) => string
  has: (key: string) => key is MessageKey
  setLocale: (l: Locale) => void
}

const I18nContext = createContext<I18nValue | null>(null)

interface Props {
  children: ReactNode
  signedIn?: boolean
  userLocale?: Locale | null
  onUserUpdated?: (user: unknown) => void
}

export function I18nProvider({ children, signedIn = false, userLocale = null, onUserUpdated }: Props) {
  const [locale, setLocaleState] = useState<Locale>(() => userLocale ?? initialLocale())
  const updatedRef = useRef(onUserUpdated)
  updatedRef.current = onUserUpdated

  // A signed-in user's stored choice wins when it arrives.
  useEffect(() => {
    if (userLocale) setLocaleState(userLocale)
  }, [userLocale])

  useLayoutEffect(() => {
    const html = document.documentElement
    html.lang = locale
    html.dir = locale === 'ar' ? 'rtl' : 'ltr'
  }, [locale])

  const setLocale = useCallback(
    (l: Locale) => {
      setLocaleState(l)
      store(l)
      if (signedIn) {
        api<{ user: unknown }>('/me', { method: 'PATCH', body: { locale: l } })
          .then((res) => updatedRef.current?.(res.user))
          .catch(() => {
            // the choice still applies on this device; the server copy updates next time
          })
      }
    },
    [signedIn],
  )

  const value = useMemo<I18nValue>(() => {
    const dict = DICTS[locale]
    return {
      locale,
      dir: locale === 'ar' ? 'rtl' : 'ltr',
      t: (key, vars) => interpolate(dict[key] ?? en[key] ?? key, vars),
      has: (key: string): key is MessageKey => key in dict,
      setLocale,
    }
  }, [locale, setLocale])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
```
`frontend/src/i18n/en.ts`:
```ts
// English is the source of every message key. ar.ts must provide the same keys (checked by tsc).
const en = {
  'app.name': 'Scanvas',
  'common.close': 'Close',
  'common.loading': 'Loading…',
  'common.skip': 'Skip to the generator',

  'nav.main': 'Main',
  'nav.signIn': 'Sign in',
  'nav.signUp': 'Sign up',
  'nav.dashboard': 'Dashboard',
  'nav.signOut': 'Sign out',
  'nav.language': 'Language',
  'lang.en': 'English',
  'lang.ar': 'العربية',

  'home.title': 'Your link, as a code you can print.',
  'home.lede': 'Type it, style it, download it. Free, with no account.',

  'gen.typesLabel': 'What should the code open?',
  'type.website': 'Website',
  'type.text': 'Text',
  'type.wifi': 'Wi‑Fi',
  'type.email': 'Email',
  'type.sms': 'SMS',
  'type.whatsapp': 'WhatsApp',
  'type.location': 'Location',

  'f.url': 'Website address',
  'f.urlPlaceholder': 'yourshop.com',
  'f.text': 'Text',
  'f.textPlaceholder': 'Anything up to 500 characters',
  'f.count': '{n} of {max}',
  'f.ssid': 'Network name',
  'f.password': 'Password',
  'f.security': 'Security',
  'sec.WPA': 'WPA / WPA2',
  'sec.WEP': 'WEP',
  'sec.nopass': 'None (open network)',
  'f.hidden': 'Hidden network',
  'f.to': 'Send to',
  'f.subject': 'Subject',
  'f.body': 'Message',
  'f.phone': 'Phone number',
  'f.phoneHint': 'Include the country code, for example +20 100 123 4567',
  'f.message': 'Message',
  'f.locMode': 'Location from',
  'f.locCoords': 'Coordinates',
  'f.locLink': 'Google Maps link',
  'f.lat': 'Latitude',
  'f.lng': 'Longitude',
  'f.mapsLink': 'Google Maps link',
  'f.mapsPlaceholder': 'https://maps.app.goo.gl/…',
  'f.locInvalid': 'Latitude runs from −90 to 90 and longitude from −180 to 180.',
  'f.mapsInvalid': 'Paste a link from Google Maps (google.com/maps or maps.app.goo.gl).',

  'panel.label': 'QR code preview',
  'panel.empty': 'Start typing and your code appears here.',
  'panel.ready': 'Your code is ready to download.',

  'design.open': 'Style the code',
  'design.close': 'Hide styling',
  'design.colour': 'Code colour',
  'design.solid': 'One colour',
  'design.gradient': 'Two colours',
  'design.fg': 'Colour',
  'design.fg2': 'Second colour',
  'design.bg': 'Background',
  'design.transparent': 'Transparent',
  'design.dots': 'Dot shape',
  'dot.square': 'Square',
  'dot.rounded': 'Rounded',
  'dot.dots': 'Dots',
  'dot.classy': 'Classy',
  'dot.classy-rounded': 'Classy rounded',
  'dot.extra-rounded': 'Soft',
  'design.corners': 'Corners',
  'design.cornerSquare': 'Corner frame',
  'design.cornerDot': 'Corner centre',
  'design.cornerColour': 'Corner colour',
  'corner.square': 'Square',
  'corner.dot': 'Circle',
  'corner.extra-rounded': 'Rounded',
  'design.logo': 'Logo',
  'design.logoUpload': 'Upload a logo',
  'design.logoReplace': 'Replace logo',
  'design.logoRemove': 'Remove logo',
  'design.logoSize': 'Logo size',
  'design.logoHint': 'PNG, JPEG or WebP, up to 3 MB. A code with a logo uses the strongest error correction so it still scans.',
  'design.logoTooBig': 'That file is over 3 MB. Choose a smaller image.',
  'design.logoType': 'Use a PNG, JPEG or WebP image.',
  'design.margin': 'Space around the code',
  'design.frame': 'Frame',
  'frame.none': 'None',
  'frame.box': 'Box',
  'frame.banner': 'Label below',
  'design.label': 'Frame text',
  'design.labelPresets': 'Suggestions',
  'design.frameColour': 'Frame colour',
  'design.reset': 'Reset style',

  'scan.ok': 'Contrast {ratio}:1. Easy to scan.',
  'scan.lowContrast': 'Low contrast ({ratio}:1). Some phones may not read it; aim for 4:1 or more.',
  'scan.inverted': 'Light code on a dark background. Many scanner apps expect a dark code on a light background.',

  'dl.free': 'Download free',
  'dl.format': 'Format',
  'dl.size': 'PNG size',
  'dl.px': '{n} px',
  'dl.needContent': 'Type the content first',
  'dl.failed': 'The download failed. Try again.',
  'dl.note': 'PNG, SVG and PDF are free on every plan.',

  'edit.switch': 'Make it editable and trackable',
  'edit.explain': 'Print once, change where it points later, and see how many people scan it. Needs a free account.',
  'edit.soon': 'Available in your dashboard soon.',
  'edit.saved': 'Your code is saved for after you sign up.',

  'hosted.title': 'A code can open a page, not just a link.',
  'hosted.lede': 'Sign up and Scanvas hosts a small mobile page behind your code. Change the page any time; the printed code stays the same.',
  'hosted.payment': 'Payment page',
  'hosted.paymentBody': 'InstaPay, wallet numbers, bank details and your branches on one page. Customers copy the details and pay in their own app.',
  'hosted.card': 'Business card',
  'hosted.cardBody': 'Name, phones, email and address. One tap saves you to their contacts.',
  'hosted.portfolio': 'Portfolio',
  'hosted.portfolioBody': 'A photo, a short bio, your links and up to 12 pictures of your work.',
  'hosted.pdf': 'PDF',
  'hosted.pdfBody': 'A menu, catalogue or price list that opens in one tap.',
  'hosted.app': 'App store',
  'hosted.appBody': 'iPhones go to the App Store, Android phones to Google Play.',
  'hosted.website': 'Editable link',
  'hosted.websiteBody': 'Change where the code points after it is printed.',
  'hosted.cta': 'Create a hosted page',

  'sample.label': 'Sample page',
  'sample.caption': 'An illustration of a payment page. The shop and details are placeholders, not a real business.',
  'sample.shop': 'Your shop name',
  'sample.payWith': 'Pay with',
  'sample.instapay': 'InstaPay',
  'sample.wallet': 'Vodafone Cash',
  'sample.copy': 'Copy',
  'sample.branches': 'Branches',
  'sample.branch1': 'Main branch',
  'sample.branch2': 'Second branch',
  'sample.map': 'Map',

  'plans.title': 'Plans, in plain words',
  'plans.free': 'Free, always',
  'plans.freeBody': 'Every static code, every style, your logo, frames, and PNG, SVG and PDF downloads. No account needed.',
  'plans.trial': '14-day trial',
  'plans.trialBody': 'Sign up to make up to 10 hosted codes and pages, with scan counts. No card needed.',
  'plans.after': 'After the trial',
  'plans.afterBody': 'Your pages keep working and printed codes keep scanning. Only editing pauses until you upgrade by contacting us. Nothing is charged automatically.',
  'plans.cta': 'Start the free trial',

  'footer.line': 'Scanvas makes QR codes and the pages behind them.',

  'auth.name': 'Your name',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.passwordHint': 'At least 8 characters',
  'auth.signupTitle': 'Create your account',
  'auth.signupLede': '14 days to try hosted pages. No card needed.',
  'auth.signupSubmit': 'Create account',
  'auth.haveAccount': 'Already have an account?',
  'auth.toLogin': 'Sign in',
  'auth.loginTitle': 'Sign in',
  'auth.loginLede': 'Welcome back.',
  'auth.loginSubmit': 'Sign in',
  'auth.noAccount': 'New to Scanvas?',
  'auth.toSignup': 'Create an account',
  'auth.forgotLink': 'Forgot your password?',
  'auth.forgotTitle': 'Reset your password',
  'auth.forgotLede': 'We will email you a link to choose a new one.',
  'auth.forgotSubmit': 'Send the link',
  'auth.forgotSent': 'If an account uses {email}, a link is on its way. It works for one hour.',
  'auth.resetTitle': 'Choose a new password',
  'auth.newPassword': 'New password',
  'auth.resetSubmit': 'Save password',
  'auth.resetDone': 'Password changed. Sign in with the new one.',
  'auth.linkMissing': 'This link is incomplete. Ask for a new one.',
  'auth.verifyTitle': 'Confirming your email',
  'auth.verifyOk': 'Email confirmed. Your 14-day trial has started.',
  'auth.verifyInvalid': 'This link is invalid or has expired. Sign in and send yourself a new one.',
  'auth.continue': 'Continue',
  'auth.backHome': 'Back to the generator',
  'auth.working': 'One moment…',

  'banner.verify': 'Confirm your email to start your trial. We sent a link to {email}.',
  'banner.resend': 'Send it again',
  'banner.sent': 'Sent. Check your inbox.',

  'appPh.title': 'Your dashboard is on its way',
  'appPh.body': 'Hosted codes, page builders and scan counts arrive here soon. The generator is free to use in the meantime.',
  'notFound.title': 'Nothing here',
  'notFound.body': 'This address does not match any page.',

  'fieldErr.email': 'Enter a valid email address.',
  'fieldErr.password': 'Use 8 to 128 characters.',
  'fieldErr.name': 'Enter your name.',
  'fieldErr.token': 'This link is incomplete. Ask for a new one.',

  'errors.generic': 'Something went wrong. Try again.',
  'errors.NETWORK': 'Cannot reach Scanvas. Check your connection and try again.',
  'errors.EMAIL_TAKEN': 'This email is already registered. Sign in instead.',
  'errors.INVALID_CREDENTIALS': 'Email or password is incorrect.',
  'errors.INVALID_TOKEN': 'This link is invalid or has expired.',
  'errors.ACCOUNT_DISABLED': 'This account is disabled. Contact us for help.',
  'errors.REFRESH_REUSED': 'Your session ended for security. Sign in again.',
  'errors.UNAUTHENTICATED': 'Please sign in.',
  'errors.TOO_MANY_REQUESTS': 'Too many attempts. Wait a few minutes and try again.',
  'errors.VALIDATION_FAILED': 'Check the highlighted fields.',
}

export type MessageKey = keyof typeof en
export default en as Record<MessageKey, string>
```
`frontend/src/i18n/ar.ts`:
```ts
import type { MessageKey } from './en'

// Written for Egyptian and regional small-business owners: Modern Standard Arabic with everyday
// shop words (منيو، كاش), short imperatives, Western digits for sizes and phone numbers.
const ar: Record<MessageKey, string> = {
  'app.name': 'Scanvas',
  'common.close': 'إغلاق',
  'common.loading': 'جارٍ التحميل…',
  'common.skip': 'انتقل إلى صانع الكود',

  'nav.main': 'القائمة الرئيسية',
  'nav.signIn': 'تسجيل الدخول',
  'nav.signUp': 'حساب جديد',
  'nav.dashboard': 'لوحة التحكم',
  'nav.signOut': 'تسجيل الخروج',
  'nav.language': 'اللغة',
  'lang.en': 'English',
  'lang.ar': 'العربية',

  'home.title': 'رابطك، كودًا جاهزًا للطباعة.',
  'home.lede': 'اكتب، نسّق، نزّل. مجانًا ومن غير حساب.',

  'gen.typesLabel': 'ماذا يفتح الكود؟',
  'type.website': 'موقع',
  'type.text': 'نص',
  'type.wifi': 'واي فاي',
  'type.email': 'بريد',
  'type.sms': 'رسالة SMS',
  'type.whatsapp': 'واتساب',
  'type.location': 'موقع جغرافي',

  'f.url': 'عنوان الموقع',
  'f.urlPlaceholder': 'yourshop.com',
  'f.text': 'النص',
  'f.textPlaceholder': 'أي نص حتى 500 حرف',
  'f.count': '{n} من {max}',
  'f.ssid': 'اسم الشبكة',
  'f.password': 'كلمة المرور',
  'f.security': 'نوع الحماية',
  'sec.WPA': 'WPA / WPA2',
  'sec.WEP': 'WEP',
  'sec.nopass': 'بدون (شبكة مفتوحة)',
  'f.hidden': 'شبكة مخفية',
  'f.to': 'إلى',
  'f.subject': 'الموضوع',
  'f.body': 'نص الرسالة',
  'f.phone': 'رقم الهاتف',
  'f.phoneHint': 'اكتب الرقم بكود الدولة، مثل ‎+20 100 123 4567',
  'f.message': 'الرسالة',
  'f.locMode': 'حدّد المكان عن طريق',
  'f.locCoords': 'الإحداثيات',
  'f.locLink': 'رابط خرائط جوجل',
  'f.lat': 'خط العرض',
  'f.lng': 'خط الطول',
  'f.mapsLink': 'رابط خرائط جوجل',
  'f.mapsPlaceholder': 'https://maps.app.goo.gl/…',
  'f.locInvalid': 'خط العرض بين ‎-90 و90، وخط الطول بين ‎-180 و180.',
  'f.mapsInvalid': 'الصق رابطًا من خرائط جوجل (google.com/maps أو maps.app.goo.gl).',

  'panel.label': 'معاينة الكود',
  'panel.empty': 'ابدأ الكتابة وسيظهر كودك هنا.',
  'panel.ready': 'كودك جاهز للتنزيل.',

  'design.open': 'نسّق الكود',
  'design.close': 'إخفاء التنسيق',
  'design.colour': 'لون الكود',
  'design.solid': 'لون واحد',
  'design.gradient': 'لونان',
  'design.fg': 'اللون',
  'design.fg2': 'اللون الثاني',
  'design.bg': 'الخلفية',
  'design.transparent': 'شفافة',
  'design.dots': 'شكل النقاط',
  'dot.square': 'مربعة',
  'dot.rounded': 'مستديرة',
  'dot.dots': 'دوائر',
  'dot.classy': 'أنيقة',
  'dot.classy-rounded': 'أنيقة مستديرة',
  'dot.extra-rounded': 'ناعمة',
  'design.corners': 'الزوايا',
  'design.cornerSquare': 'إطار الزاوية',
  'design.cornerDot': 'مركز الزاوية',
  'design.cornerColour': 'لون الزوايا',
  'corner.square': 'مربع',
  'corner.dot': 'دائرة',
  'corner.extra-rounded': 'مستدير',
  'design.logo': 'الشعار',
  'design.logoUpload': 'ارفع شعارك',
  'design.logoReplace': 'غيّر الشعار',
  'design.logoRemove': 'احذف الشعار',
  'design.logoSize': 'حجم الشعار',
  'design.logoHint': 'PNG أو JPEG أو WebP حتى 3 ميجابايت. الكود الذي يحمل شعارًا يستخدم أعلى درجة لتصحيح الأخطاء حتى يظل قابلًا للمسح.',
  'design.logoTooBig': 'حجم الملف أكبر من 3 ميجابايت. اختر صورة أصغر.',
  'design.logoType': 'استخدم صورة PNG أو JPEG أو WebP.',
  'design.margin': 'المسافة حول الكود',
  'design.frame': 'الإطار',
  'frame.none': 'بدون',
  'frame.box': 'مربع',
  'frame.banner': 'عنوان أسفل الكود',
  'design.label': 'نص الإطار',
  'design.labelPresets': 'اقتراحات',
  'design.frameColour': 'لون الإطار',
  'design.reset': 'ارجع للتنسيق الأصلي',

  'scan.ok': 'التباين {ratio}:1. سهل المسح.',
  'scan.lowContrast': 'التباين منخفض ({ratio}:1). قد لا تقرؤه بعض الهواتف؛ الأفضل 4:1 أو أكثر.',
  'scan.inverted': 'كود فاتح على خلفية داكنة. أغلب تطبيقات المسح تتوقع كودًا داكنًا على خلفية فاتحة.',

  'dl.free': 'نزّله مجانًا',
  'dl.format': 'الصيغة',
  'dl.size': 'مقاس PNG',
  'dl.px': '{n} بكسل',
  'dl.needContent': 'اكتب المحتوى أولًا',
  'dl.failed': 'تعذّر التنزيل. حاول مرة أخرى.',
  'dl.note': 'صيغ PNG وSVG وPDF مجانية في كل الخطط.',

  'edit.switch': 'اجعله قابلًا للتعديل والتتبع',
  'edit.explain': 'اطبعه مرة واحدة، وغيّر وجهته متى شئت، واعرف كم شخصًا مسحه. يحتاج إلى حساب مجاني.',
  'edit.soon': 'متاح قريبًا في لوحة التحكم.',
  'edit.saved': 'حفظنا كودك، وستجده بعد التسجيل.',

  'hosted.title': 'الكود يفتح صفحة كاملة، لا رابطًا فقط.',
  'hosted.lede': 'سجّل حسابًا ويستضيف Scanvas صفحة صغيرة للموبايل خلف كودك. عدّل الصفحة متى شئت، والكود المطبوع لا يتغير.',
  'hosted.payment': 'صفحة الدفع',
  'hosted.paymentBody': 'إنستاباي وأرقام المحافظ وبيانات الحساب البنكي وفروعك في صفحة واحدة. ينسخ العميل البيانات ويدفع من تطبيقه.',
  'hosted.card': 'كارت شخصي',
  'hosted.cardBody': 'الاسم والأرقام والبريد والعنوان. بلمسة واحدة تُحفظ في جهات اتصاله.',
  'hosted.portfolio': 'معرض أعمال',
  'hosted.portfolioBody': 'صورتك ونبذة قصيرة وروابطك وحتى 12 صورة من أعمالك.',
  'hosted.pdf': 'ملف PDF',
  'hosted.pdfBody': 'منيو أو كتالوج أو قائمة أسعار تفتح بلمسة.',
  'hosted.app': 'متجر التطبيقات',
  'hosted.appBody': 'الآيفون يذهب إلى App Store، والأندرويد إلى Google Play.',
  'hosted.website': 'رابط قابل للتعديل',
  'hosted.websiteBody': 'غيّر وجهة الكود حتى بعد طباعته.',
  'hosted.cta': 'أنشئ صفحة مستضافة',

  'sample.label': 'صفحة توضيحية',
  'sample.caption': 'مثال توضيحي لصفحة دفع. اسم المتجر والبيانات للعرض فقط، وليست لنشاط حقيقي.',
  'sample.shop': 'اسم متجرك',
  'sample.payWith': 'ادفع عن طريق',
  'sample.instapay': 'إنستاباي',
  'sample.wallet': 'فودافون كاش',
  'sample.copy': 'نسخ',
  'sample.branches': 'الفروع',
  'sample.branch1': 'الفرع الرئيسي',
  'sample.branch2': 'الفرع الثاني',
  'sample.map': 'الخريطة',

  'plans.title': 'الخطط بكلام بسيط',
  'plans.free': 'مجاني دائمًا',
  'plans.freeBody': 'كل الأكواد الثابتة، وكل خيارات التنسيق، وشعارك، والإطارات، والتنزيل بصيغ PNG وSVG وPDF. بدون حساب.',
  'plans.trial': 'تجربة 14 يومًا',
  'plans.trialBody': 'سجّل لتنشئ حتى 10 أكواد وصفحات مستضافة، مع عدد مرات المسح. بدون بطاقة دفع.',
  'plans.after': 'بعد انتهاء التجربة',
  'plans.afterBody': 'صفحاتك تظل تعمل والأكواد المطبوعة تظل تُمسح. يتوقف التعديل فقط حتى ترقّي حسابك بالتواصل معنا. لا يُخصم أي مبلغ تلقائيًا.',
  'plans.cta': 'ابدأ التجربة المجانية',

  'footer.line': 'Scanvas يصنع أكواد QR والصفحات التي تفتحها.',

  'auth.name': 'اسمك',
  'auth.email': 'البريد الإلكتروني',
  'auth.password': 'كلمة المرور',
  'auth.passwordHint': '8 أحرف على الأقل',
  'auth.signupTitle': 'أنشئ حسابك',
  'auth.signupLede': '14 يومًا لتجربة الصفحات المستضافة. بدون بطاقة دفع.',
  'auth.signupSubmit': 'أنشئ الحساب',
  'auth.haveAccount': 'لديك حساب بالفعل؟',
  'auth.toLogin': 'سجّل الدخول',
  'auth.loginTitle': 'تسجيل الدخول',
  'auth.loginLede': 'أهلًا بعودتك.',
  'auth.loginSubmit': 'دخول',
  'auth.noAccount': 'جديد على Scanvas؟',
  'auth.toSignup': 'أنشئ حسابًا',
  'auth.forgotLink': 'نسيت كلمة المرور؟',
  'auth.forgotTitle': 'استعادة كلمة المرور',
  'auth.forgotLede': 'سنرسل إلى بريدك رابطًا لاختيار كلمة مرور جديدة.',
  'auth.forgotSubmit': 'أرسل الرابط',
  'auth.forgotSent': 'إن كان هناك حساب مسجل بالبريد {email}، فالرابط في طريقه إليك. يعمل لمدة ساعة.',
  'auth.resetTitle': 'اختر كلمة مرور جديدة',
  'auth.newPassword': 'كلمة المرور الجديدة',
  'auth.resetSubmit': 'احفظ كلمة المرور',
  'auth.resetDone': 'تم تغيير كلمة المرور. سجّل الدخول بالكلمة الجديدة.',
  'auth.linkMissing': 'هذا الرابط ناقص. اطلب رابطًا جديدًا.',
  'auth.verifyTitle': 'جارٍ تأكيد بريدك',
  'auth.verifyOk': 'تم تأكيد بريدك، وبدأت تجربتك لمدة 14 يومًا.',
  'auth.verifyInvalid': 'هذا الرابط غير صالح أو انتهت مدته. سجّل الدخول وأرسل لنفسك رابطًا جديدًا.',
  'auth.continue': 'متابعة',
  'auth.backHome': 'العودة إلى صانع الكود',
  'auth.working': 'لحظة من فضلك…',

  'banner.verify': 'أكّد بريدك لتبدأ تجربتك. أرسلنا رابطًا إلى {email}.',
  'banner.resend': 'أرسله مرة أخرى',
  'banner.sent': 'تم الإرسال. راجع بريدك.',

  'appPh.title': 'لوحة التحكم في الطريق',
  'appPh.body': 'الأكواد المستضافة وأدوات بناء الصفحات وعدد مرات المسح ستكون هنا قريبًا. وحتى ذلك الحين، صانع الكود مجاني.',
  'notFound.title': 'لا شيء هنا',
  'notFound.body': 'هذا العنوان لا يطابق أي صفحة.',

  'fieldErr.email': 'اكتب بريدًا إلكترونيًا صحيحًا.',
  'fieldErr.password': 'استخدم من 8 إلى 128 حرفًا.',
  'fieldErr.name': 'اكتب اسمك.',
  'fieldErr.token': 'هذا الرابط ناقص. اطلب رابطًا جديدًا.',

  'errors.generic': 'حدث خطأ ما. حاول مرة أخرى.',
  'errors.NETWORK': 'تعذّر الوصول إلى Scanvas. تحقّق من اتصالك وحاول مرة أخرى.',
  'errors.EMAIL_TAKEN': 'هذا البريد مسجّل بالفعل. سجّل الدخول بدلًا من ذلك.',
  'errors.INVALID_CREDENTIALS': 'البريد أو كلمة المرور غير صحيحة.',
  'errors.INVALID_TOKEN': 'هذا الرابط غير صالح أو انتهت مدته.',
  'errors.ACCOUNT_DISABLED': 'هذا الحساب موقوف. تواصل معنا للمساعدة.',
  'errors.REFRESH_REUSED': 'انتهت جلستك لحماية حسابك. سجّل الدخول مرة أخرى.',
  'errors.UNAUTHENTICATED': 'سجّل الدخول أولًا.',
  'errors.TOO_MANY_REQUESTS': 'محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى.',
  'errors.VALIDATION_FAILED': 'راجع الحقول المحددة.',
}

export default ar
```

- [ ] **Step 4:** Run → PASS.

### Task 4: Auth context, toasts, router and app shell

**Files:**
- Create: `frontend/src/lib/auth.tsx`, `frontend/src/lib/toast.tsx`, `frontend/src/lib/handoff.ts`, `frontend/src/lib/errors.ts`, `frontend/src/components/Header.tsx`, `frontend/src/components/LangSwitch.tsx`, `frontend/src/components/VerifyBanner.tsx`, `frontend/src/components/Field.tsx`, `frontend/src/components/Marks.tsx`, `frontend/src/pages/AppPlaceholder.tsx`, `frontend/src/pages/NotFound.tsx`
- Modify: `frontend/src/main.tsx`, `frontend/src/App.tsx`

**Interfaces:**
- Consumes: `api`, `ApiError`, `setOnSessionLost` (Task 2); `I18nProvider`, `useI18n` (Task 3).
- Produces: `type PublicUser = { id; email; name; locale: Locale; role: 'user'|'admin'; plan: 'trial'|'paid'|'expired'; trialEndsAt: string|null; emailVerified: boolean }`; `useAuth(): { user: PublicUser|null; loading: boolean; setUser(u: PublicUser|null): void; logout(): Promise<void> }`; `useToast(): { show(message: string, tone?: 'error'|'info'): void }`; `saveHandoff(h: Handoff)`, `takeHandoff(): Handoff|null` where `Handoff = { type: 'website'; content: WebsiteContent; design: DesignState }`; `<Field label name error hint ...inputProps>`; routes `/ /login /signup /verify /forgot /reset /app *`.
- `GET /api/me` 401 after refresh failure resolves to `user = null` (visitor), never an error screen.

- [ ] **Step 1:** Implement (covered by Task 3 and Task 9 tests; the shell itself is verified by build and screenshots).

`frontend/src/lib/auth.tsx`:
```tsx
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, setOnSessionLost } from './api'
import type { Locale } from '../i18n/i18n'

export interface PublicUser {
  id: string
  email: string
  name: string
  locale: Locale
  role: 'user' | 'admin'
  plan: 'trial' | 'paid' | 'expired'
  trialEndsAt: string | null
  emailVerified: boolean
}

export const ME_KEY = ['me'] as const

interface AuthValue {
  user: PublicUser | null
  loading: boolean
  setUser: (u: PublicUser | null) => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

async function fetchMe(): Promise<PublicUser | null> {
  try {
    return (await api<{ user: PublicUser }>('/me')).user
  } catch {
    // 401 after a failed refresh, or the API is unreachable: treat as a visitor; the generator still works.
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ME_KEY, queryFn: fetchMe, retry: false, staleTime: 5 * 60_000 })

  useEffect(() => {
    setOnSessionLost(() => qc.setQueryData(ME_KEY, null))
    return () => setOnSessionLost(null)
  }, [qc])

  const setUser = useCallback((u: PublicUser | null) => qc.setQueryData(ME_KEY, u), [qc])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } finally {
      qc.setQueryData(ME_KEY, null)
    }
  }, [qc])

  const value = useMemo<AuthValue>(
    () => ({ user: q.data ?? null, loading: q.isPending, setUser, logout }),
    [q.data, q.isPending, setUser, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
```
`frontend/src/lib/toast.tsx`:
```tsx
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from '../i18n/i18n'

type Tone = 'error' | 'info'
interface Toast {
  id: number
  message: string
  tone: Tone
}

const ToastContext = createContext<{ show: (message: string, tone?: Tone) => void } | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const [toasts, setToasts] = useState<Toast[]>([])
  const next = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((x) => x.id !== id)), [])

  const show = useCallback(
    (message: string, tone: Tone = 'info') => {
      const id = next.current++
      setToasts((all) => [...all.filter((x) => x.message !== message), { id, message, tone }].slice(-3))
      window.setTimeout(() => dismiss(id), tone === 'error' ? 8000 : 5000)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((x) => (
          <div key={x.id} className="toast on-dark" data-tone={x.tone} role={x.tone === 'error' ? 'alert' : 'status'}>
            <span>{x.message}</span>
            <button type="button" onClick={() => dismiss(x.id)}>
              {t('common.close')}
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
```
`frontend/src/lib/handoff.ts`:
```ts
import type { DesignState } from '../qr/design'
import type { WebsiteContent } from '../qr/types'

/**
 * "Make it editable and trackable" while signed out: the generator's content and style wait in
 * sessionStorage (this tab only) until the person has signed up. Plan 4 turns it into a hosted code.
 */
export interface Handoff {
  type: 'website'
  content: WebsiteContent
  design: DesignState
}

const KEY = 'sv.handoff'

export function saveHandoff(h: Handoff): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(h))
  } catch {
    // a large logo can exceed the quota: keep the rest
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ ...h, design: { ...h.design, logo: null } }))
    } catch {
      // storage unavailable; the person retypes the link
    }
  }
}

export function peekHandoff(): Handoff | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const h = JSON.parse(raw) as Handoff
    return h?.type === 'website' && typeof h.content?.url === 'string' ? h : null
  } catch {
    return null
  }
}

export function takeHandoff(): Handoff | null {
  const h = peekHandoff()
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // ignore
  }
  return h
}
```
`frontend/src/components/Marks.tsx`:
```tsx
/** Authored marks. One stroke weight (1.5 at 20px), square caps: the lattice's own geometry. */

interface IconProps {
  size?: number
  className?: string
}

/** Brand mark: a 3×3 lattice with two lit cells, the code's corner finder abstracted. */
export function LatticeMark({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" fill="#2b1d14" />
      <g fill="#f1e3c6">
        <rect x="3" y="3" width="5" height="5" />
        <rect x="9.5" y="3" width="5" height="5" />
        <rect x="16" y="3" width="5" height="5" />
        <rect x="3" y="9.5" width="5" height="5" />
        <rect x="3" y="16" width="5" height="5" />
        <rect x="9.5" y="16" width="5" height="5" />
      </g>
      <rect x="16" y="9.5" width="5" height="5" fill="#c8873a" />
      <rect x="16" y="16" width="5" height="5" fill="#c8873a" />
    </svg>
  )
}

export function DownloadIcon({ size = 20, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true" className={className}>
      <path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M4 16.5h12" />
    </svg>
  )
}

export function ChevronIcon({ size = 16, open = false, className }: IconProps & { open?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      aria-hidden="true"
      className={className}
      style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 180ms cubic-bezier(0.16,1,0.3,1)' }}
    >
      <path d="M3.5 6 8 10.5 12.5 6" />
    </svg>
  )
}

export function ArrowIcon({ size = 18, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true" className={`flip-rtl ${className ?? ''}`}>
      <path d="M3 9h11M10 5l4 4-4 4" />
    </svg>
  )
}

/** Small previews of the dot shapes, drawn as 3×3 cells. */
export function DotShapeIcon({ shape }: { shape: string }) {
  const cells = [
    [0, 0], [1, 0], [0, 1], [2, 1], [1, 2], [2, 2],
  ]
  const s = 5
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      {cells.map(([x, y]) => {
        const px = 1 + x * s
        const py = 1 + y * s
        if (shape === 'dots') return <circle key={`${x}${y}`} cx={px + 2} cy={py + 2} r={2} />
        const rx = shape === 'rounded' ? 1.2 : shape === 'extra-rounded' ? 2 : 0
        if (shape === 'classy' || shape === 'classy-rounded') {
          const r = shape === 'classy-rounded' ? 1.6 : 0
          return <path key={`${x}${y}`} d={`M${px} ${py}h${4 - r}${r ? `a${r} ${r} 0 0 1 ${r} ${r}` : ''}v${4 - r}h-4z`} />
        }
        return <rect key={`${x}${y}`} x={px} y={py} width={4} height={4} rx={rx} />
      })}
    </svg>
  )
}
```
`frontend/src/components/Field.tsx`:
```tsx
import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'

interface Common {
  label: ReactNode
  error?: string | null
  hint?: ReactNode
  xl?: boolean
}

/** Label, input, hint and error wired together; the error is announced and linked to the input. */
export function TextField({ label, error, hint, xl, id, className, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId()
  const inputId = id ?? auto
  const hintId = hint ? `${inputId}-hint` : undefined
  const errId = error ? `${inputId}-err` : undefined
  return (
    <div className={`field ${className ?? ''}`}>
      <label className="field-label" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        className={`input ${xl ? 'input-xl' : ''}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={[errId, hintId].filter(Boolean).join(' ') || undefined}
        {...rest}
      />
      {error ? (
        <p id={errId} className="field-error">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function TextAreaField({ label, error, hint, id, className, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId()
  const inputId = id ?? auto
  const hintId = hint ? `${inputId}-hint` : undefined
  const errId = error ? `${inputId}-err` : undefined
  return (
    <div className={`field ${className ?? ''}`}>
      <label className="field-label" htmlFor={inputId}>
        {label}
      </label>
      <textarea
        id={inputId}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={[errId, hintId].filter(Boolean).join(' ') || undefined}
        {...rest}
      />
      {error ? (
        <p id={errId} className="field-error">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
```
`frontend/src/components/LangSwitch.tsx`:
```tsx
import { useI18n } from '../i18n/i18n'
import type { Locale } from '../i18n/i18n'

const OPTIONS: { locale: Locale; key: 'lang.en' | 'lang.ar' }[] = [
  { locale: 'en', key: 'lang.en' },
  { locale: 'ar', key: 'lang.ar' },
]

/** Two buttons, the active one drawn as a filled cell. Each label is in its own language. */
export function LangSwitch() {
  const { locale, t, setLocale } = useI18n()
  return (
    <div role="group" aria-label={t('nav.language')} className="lang-switch">
      {OPTIONS.map((o) => (
        <button
          key={o.locale}
          type="button"
          lang={o.locale}
          aria-pressed={locale === o.locale}
          onClick={() => locale !== o.locale && setLocale(o.locale)}
        >
          {t(o.key)}
        </button>
      ))}
    </div>
  )
}
```
`frontend/src/components/Header.tsx`:
```tsx
import { Link, useNavigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { LangSwitch } from './LangSwitch'
import { LatticeMark } from './Marks'

export function Header() {
  const { t } = useI18n()
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <header className="site-header">
      <div className="wrap site-header-row">
        <Link to="/" className="brand" aria-label={t('app.name')}>
          <LatticeMark size={26} />
          <span lang="en">Scanvas</span>
        </Link>
        <nav aria-label={t('nav.main')} className="site-nav">
          <LangSwitch />
          {user ? (
            <>
              <Link to="/app" className="nav-link">
                {t('nav.dashboard')}
              </Link>
              <button
                type="button"
                className="btn btn-quiet nav-link"
                onClick={async () => {
                  await logout()
                  navigate('/')
                }}
              >
                {t('nav.signOut')}
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="nav-link">
                {t('nav.signIn')}
              </Link>
              <Link to="/signup" className="btn nav-signup">
                {t('nav.signUp')}
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
```
`frontend/src/components/VerifyBanner.tsx`:
```tsx
import { useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { api, ApiError } from '../lib/api'
import { useToast } from '../lib/toast'
import { errorMessage } from '../lib/errors'

/** Shown to signed-in people who have not confirmed their email yet. */
export function VerifyBanner() {
  const { t, has } = useI18n()
  const { user } = useAuth()
  const toast = useToast()
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')

  if (!user || user.emailVerified) return null

  async function resend() {
    setState('sending')
    try {
      await api('/auth/resend-verification', { method: 'POST' })
      setState('sent')
    } catch (err) {
      setState('idle')
      toast.show(errorMessage(err instanceof ApiError ? err : null, t, has), 'error')
    }
  }

  return (
    <div className="band" role="region" aria-label={t('banner.resend')}>
      <div className="wrap band-row">
        <p>{t('banner.verify', { email: user.email })}</p>
        {state === 'sent' ? (
          <p role="status" className="band-done">
            {t('banner.sent')}
          </p>
        ) : (
          <button type="button" className="btn band-btn" onClick={resend} disabled={state === 'sending'}>
            {state === 'sending' ? t('auth.working') : t('banner.resend')}
          </button>
        )}
      </div>
    </div>
  )
}
```
`frontend/src/lib/errors.ts`:
```ts
import type { ApiError } from './api'
import type { MessageKey, Vars } from '../i18n/i18n'

type T = (key: MessageKey, vars?: Vars) => string
type Has = (key: string) => key is MessageKey

/** The translated sentence for an API error code, falling back to a generic one. */
export function errorMessage(err: ApiError | null, t: T, has: Has): string {
  const key = err ? `errors.${err.code}` : ''
  return err && has(key) ? t(key) : t('errors.generic')
}

/** Field errors in the current language: our own sentence per field, else the server's text. */
export function fieldMessages(err: ApiError, t: T, has: Has): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [name, serverText] of Object.entries(err.fields ?? {})) {
    const key = `fieldErr.${name}`
    out[name] = has(key) ? t(key) : serverText
  }
  return out
}
```
`frontend/src/pages/AppPlaceholder.tsx`:
```tsx
import { Link, Navigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { peekHandoff } from '../lib/handoff'

/** Plan 4 replaces this with the dashboard. */
export default function AppPlaceholder() {
  const { t } = useI18n()
  const { user, loading } = useAuth()
  if (loading) return <p className="wrap page-pad muted">{t('common.loading')}</p>
  if (!user) return <Navigate to="/login" replace />
  const handoff = peekHandoff()
  return (
    <section className="wrap page-pad narrow">
      <h1 className="h2">{t('appPh.title')}</h1>
      <p className="lede" style={{ marginTop: 14 }}>
        {t('appPh.body')}
      </p>
      {handoff ? (
        <p className="status" data-tone="ok" style={{ marginTop: 22 }}>
          <span>
            {t('edit.saved')} <bdi className="num">{handoff.content.url}</bdi>
          </span>
        </p>
      ) : null}
      <Link to="/" className="btn" style={{ marginTop: 28 }}>
        {t('auth.backHome')}
      </Link>
    </section>
  )
}
```
`frontend/src/pages/NotFound.tsx`:
```tsx
import { Link } from 'react-router'
import { useI18n } from '../i18n/i18n'

export default function NotFound() {
  const { t } = useI18n()
  return (
    <section className="wrap page-pad narrow">
      <h1 className="h2">{t('notFound.title')}</h1>
      <p className="lede" style={{ marginTop: 14 }}>
        {t('notFound.body')}
      </p>
      <Link to="/" className="btn" style={{ marginTop: 28 }}>
        {t('auth.backHome')}
      </Link>
    </section>
  )
}
```
`frontend/src/App.tsx`:
```tsx
import { lazy, Suspense } from 'react'
import { Outlet, Route, Routes } from 'react-router'
import { Header } from './components/Header'
import { VerifyBanner } from './components/VerifyBanner'
import { useI18n } from './i18n/i18n'
import Home from './pages/Home'
import Login from './pages/auth/Login'
import Signup from './pages/auth/Signup'
import Verify from './pages/auth/Verify'
import Forgot from './pages/auth/Forgot'
import Reset from './pages/auth/Reset'
import NotFound from './pages/NotFound'

const AppPlaceholder = lazy(() => import('./pages/AppPlaceholder'))

function Layout() {
  const { t } = useI18n()
  return (
    <>
      <a href="#main" className="skip">
        {t('common.skip')}
      </a>
      <Header />
      <VerifyBanner />
      <main id="main">
        <Suspense fallback={<p className="wrap page-pad muted">{t('common.loading')}</p>}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="site-footer">
        <div className="wrap site-footer-row">
          <p className="muted">{t('footer.line')}</p>
        </div>
      </footer>
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="verify" element={<Verify />} />
        <Route path="forgot" element={<Forgot />} />
        <Route path="reset" element={<Reset />} />
        <Route path="app/*" element={<AppPlaceholder />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
```
`frontend/src/main.tsx`:
```tsx
import { StrictMode } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import '@fontsource-variable/readex-pro'
import './index.css'
import './layout.css'
import App from './App'
import { AuthProvider, ME_KEY, useAuth } from './lib/auth'
import type { PublicUser } from './lib/auth'
import { I18nProvider } from './i18n/i18n'
import { ToastProvider } from './lib/toast'

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } })

/** Feeds the signed-in user's locale into i18n and stores the server's answer after a switch. */
function I18nFromAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  return (
    <I18nProvider
      signedIn={Boolean(user)}
      userLocale={user?.locale ?? null}
      onUserUpdated={(u) => qc.setQueryData(ME_KEY, u as PublicUser)}
    >
      {children}
    </I18nProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <I18nFromAuth>
          <ToastProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </ToastProvider>
        </I18nFromAuth>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
```

- [ ] **Step 2:** `npm run build` → succeeds.

### Task 5: Content encoders

**Files:**
- Create: `frontend/src/qr/types.ts`, `frontend/src/qr/encode.ts`
- Test: `frontend/src/qr/encode.test.ts`

**Interfaces:**
- Produces: `type QrType = 'website'|'text'|'wifi'|'email'|'sms'|'whatsapp'|'location'`; `QR_TYPES: QrType[]`; content types `WebsiteContent {url}`, `TextContent {text}`, `WifiContent {ssid,password,security:'WPA'|'WEP'|'nopass',hidden}`, `EmailContent {to,subject,body}`, `SmsContent {phone,message}`, `WhatsappContent {phone,message}`, `LocationContent {mode:'coords'|'link',lat,lng,link}`; `ContentByType`; `emptyContent(type)`; `encode(type, content): string` (`''` when the required field is empty); `normaliseUrl`, `escapeWifi`, `encodeWifi`, `encodeEmail`, `encodeSms`, `normalisePhone`, `encodeWhatsapp`, `encodeLocation`.

- [ ] **Step 1: Write the failing tests** (Review Focus 2 plus mailto with `&`/spaces/Arabic, SMSTO, wa.me from `+20 100-123 4567` and `0020…`, geo from coords with range checks, maps links passed through only for https Google Maps hosts).

`frontend/src/qr/encode.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import {
  emptyContent,
  encode,
  encodeEmail,
  encodeLocation,
  encodeSms,
  encodeWhatsapp,
  encodeWifi,
  escapeWifi,
  locationProblem,
  normalisePhone,
  normaliseUrl,
} from './encode'
import { QR_TYPES } from './types'

describe('website', () => {
  it('adds https:// when no scheme is typed and trims', () => {
    expect(normaliseUrl('  yourshop.com/menu ')).toBe('https://yourshop.com/menu')
    expect(normaliseUrl('http://a.eg')).toBe('http://a.eg')
    expect(normaliseUrl('HTTPS://A.EG')).toBe('HTTPS://A.EG')
    expect(normaliseUrl('   ')).toBe('')
  })
})

describe('text', () => {
  it('passes text through and caps it at 500 characters', () => {
    expect(encode('text', { text: 'مرحبا' })).toBe('مرحبا')
    expect(encode('text', { text: 'x'.repeat(600) })).toHaveLength(500)
  })
})

describe('wifi', () => {
  it('escapes backslash, semicolon, comma, colon and double quote', () => {
    expect(escapeWifi('a\\b;c,d:e"f')).toBe('a\\\\b\\;c\\,d\\:e\\"f')
  })

  it('builds a WPA payload with escaped name and password', () => {
    expect(encodeWifi({ ssid: 'Café;Guest', password: 'pa:ss"word\\', security: 'WPA', hidden: false })).toBe(
      'WIFI:T:WPA;S:Café\\;Guest;P:pa\\:ss\\"word\\\\;;',
    )
  })

  it('marks hidden networks and leaves the password out of open networks', () => {
    expect(encodeWifi({ ssid: 'Shop', password: 'ignored', security: 'nopass', hidden: true })).toBe(
      'WIFI:T:nopass;S:Shop;H:true;;',
    )
  })

  it('returns empty when there is no network name', () => {
    expect(encodeWifi({ ssid: '  ', password: 'x', security: 'WPA', hidden: false })).toBe('')
  })
})

describe('email', () => {
  it('builds mailto with percent-encoded subject and body', () => {
    expect(encodeEmail({ to: ' orders@shop.eg ', subject: 'Order & delivery', body: 'Hi there\nLine 2' })).toBe(
      'mailto:orders@shop.eg?subject=Order%20%26%20delivery&body=Hi%20there%0ALine%202',
    )
  })

  it('encodes Arabic and omits empty parts', () => {
    expect(encodeEmail({ to: 'a@b.eg', subject: '', body: 'شكرا' })).toBe('mailto:a@b.eg?body=%D8%B4%D9%83%D8%B1%D8%A7')
    expect(encodeEmail({ to: 'a@b.eg', subject: '', body: '' })).toBe('mailto:a@b.eg')
    expect(encodeEmail({ to: '', subject: 'x', body: 'y' })).toBe('')
  })
})

describe('phones', () => {
  it('normalises international numbers to digits', () => {
    expect(normalisePhone('+20 100-123 4567')).toBe('201001234567')
    expect(normalisePhone('0020 (100) 1234567')).toBe('201001234567')
    expect(normalisePhone('٠١٠٠')).toBe('0100')
    expect(normalisePhone('abc')).toBe('')
  })

  it('builds SMSTO with the number and message', () => {
    expect(encodeSms({ phone: '+20 100 123 4567', message: 'Table 4: ready' })).toBe('SMSTO:+201001234567:Table 4: ready')
    expect(encodeSms({ phone: '0100 123', message: '' })).toBe('SMSTO:0100123:')
    expect(encodeSms({ phone: '', message: 'x' })).toBe('')
  })

  it('builds wa.me links with an encoded message', () => {
    expect(encodeWhatsapp({ phone: '+20 100 123 4567', message: 'عايز أطلب' })).toBe(
      'https://wa.me/201001234567?text=%D8%B9%D8%A7%D9%8A%D8%B2%20%D8%A3%D8%B7%D9%84%D8%A8',
    )
    expect(encodeWhatsapp({ phone: '00201001234567', message: '' })).toBe('https://wa.me/201001234567')
    expect(encodeWhatsapp({ phone: '+', message: 'x' })).toBe('')
  })
})

describe('location', () => {
  it('encodes coordinates as geo:', () => {
    expect(encodeLocation({ mode: 'coords', lat: ' 30.0444 ', lng: '31.2357', link: '' })).toBe('geo:30.0444,31.2357')
  })

  it('rejects out-of-range or non-numeric coordinates', () => {
    const bad = { mode: 'coords' as const, lat: '91', lng: '31', link: '' }
    expect(encodeLocation(bad)).toBe('')
    expect(locationProblem(bad)).toBe('f.locInvalid')
    expect(encodeLocation({ mode: 'coords', lat: 'abc', lng: '31', link: '' })).toBe('')
    expect(locationProblem({ mode: 'coords', lat: '', lng: '', link: '' })).toBeNull()
  })

  it('passes through Google Maps links only', () => {
    expect(encodeLocation({ mode: 'link', lat: '', lng: '', link: ' https://maps.app.goo.gl/abc123 ' })).toBe(
      'https://maps.app.goo.gl/abc123',
    )
    expect(encodeLocation({ mode: 'link', lat: '', lng: '', link: 'https://www.google.com/maps/place/x' })).toBe(
      'https://www.google.com/maps/place/x',
    )
    const evil = { mode: 'link' as const, lat: '', lng: '', link: 'https://evil.example/maps' }
    expect(encodeLocation(evil)).toBe('')
    expect(locationProblem(evil)).toBe('f.mapsInvalid')
  })
})

describe('encode', () => {
  it('every type starts empty and encodes to an empty string', () => {
    for (const type of QR_TYPES) expect(encode(type, emptyContent(type))).toBe('')
  })
})
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Implement.**

`frontend/src/qr/types.ts`:
```ts
export const QR_TYPES = ['website', 'text', 'wifi', 'email', 'sms', 'whatsapp', 'location'] as const
export type QrType = (typeof QR_TYPES)[number]

export interface WebsiteContent {
  url: string
}
export interface TextContent {
  text: string
}
export type WifiSecurity = 'WPA' | 'WEP' | 'nopass'
export interface WifiContent {
  ssid: string
  password: string
  security: WifiSecurity
  hidden: boolean
}
export interface EmailContent {
  to: string
  subject: string
  body: string
}
export interface SmsContent {
  phone: string
  message: string
}
export interface WhatsappContent {
  phone: string
  message: string
}
export interface LocationContent {
  mode: 'coords' | 'link'
  lat: string
  lng: string
  link: string
}

export interface ContentByType {
  website: WebsiteContent
  text: TextContent
  wifi: WifiContent
  email: EmailContent
  sms: SmsContent
  whatsapp: WhatsappContent
  location: LocationContent
}

export type AnyContent = ContentByType[QrType]

export const TEXT_MAX = 500
```
`frontend/src/qr/encode.ts`:
```ts
import { TEXT_MAX } from './types'
import type {
  ContentByType,
  EmailContent,
  LocationContent,
  QrType,
  SmsContent,
  WhatsappContent,
  WifiContent,
} from './types'

/** Pure encoders: content form values → the string stored in the QR code. Empty string = nothing to encode yet. */

export function emptyContent<T extends QrType>(type: T): ContentByType[T] {
  const empty: ContentByType = {
    website: { url: '' },
    text: { text: '' },
    wifi: { ssid: '', password: '', security: 'WPA', hidden: false },
    email: { to: '', subject: '', body: '' },
    sms: { phone: '', message: '' },
    whatsapp: { phone: '', message: '' },
    location: { mode: 'coords', lat: '', lng: '', link: '' },
  }
  return empty[type]
}

export function normaliseUrl(raw: string): string {
  const url = raw.trim()
  if (!url) return ''
  return /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`
}

export function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1')
}

export function encodeWifi(c: WifiContent): string {
  if (!c.ssid.trim()) return ''
  const password = c.security === 'nopass' ? '' : `P:${escapeWifi(c.password)};`
  const hidden = c.hidden ? 'H:true;' : ''
  return `WIFI:T:${c.security};S:${escapeWifi(c.ssid)};${password}${hidden};`
}

export function encodeEmail(c: EmailContent): string {
  const to = c.to.trim()
  if (!to) return ''
  const params: string[] = []
  if (c.subject) params.push(`subject=${encodeURIComponent(c.subject)}`)
  if (c.body) params.push(`body=${encodeURIComponent(c.body)}`)
  const address = encodeURIComponent(to).replace(/%40/g, '@')
  return `mailto:${address}${params.length ? `?${params.join('&')}` : ''}`
}

const ARABIC_INDIC = /[٠-٩۰-۹]/g

function westernDigits(s: string): string {
  return s.replace(ARABIC_INDIC, (d) => String((d.charCodeAt(0) & 0xf) % 10))
}

/** Digits only; a leading 00 or + (international prefix) is dropped. Arabic-Indic digits are converted. */
export function normalisePhone(raw: string): string {
  const s = westernDigits(raw.trim())
  const digits = s.replace(/\D/g, '')
  return digits.startsWith('00') ? digits.slice(2) : digits
}

export function encodeSms(c: SmsContent): string {
  const s = westernDigits(c.phone.trim())
  const digits = normalisePhone(c.phone)
  if (!digits) return ''
  const plus = s.startsWith('+') || s.replace(/\D/g, '').startsWith('00') ? '+' : ''
  return `SMSTO:${plus}${digits}:${c.message}`
}

export function encodeWhatsapp(c: WhatsappContent): string {
  const n = normalisePhone(c.phone)
  if (!n) return ''
  return `https://wa.me/${n}${c.message ? `?text=${encodeURIComponent(c.message)}` : ''}`
}

const MAPS_HOSTS = new Set(['maps.app.goo.gl', 'maps.google.com', 'www.google.com', 'google.com', 'goo.gl'])

function mapsLink(raw: string): string | null {
  try {
    const u = new URL(raw.trim())
    if (u.protocol !== 'https:' || !MAPS_HOSTS.has(u.hostname)) return null
    if ((u.hostname === 'www.google.com' || u.hostname === 'google.com') && !u.pathname.startsWith('/maps')) return null
    if (u.hostname === 'goo.gl' && !u.pathname.startsWith('/maps')) return null
    return u.href === raw.trim() ? u.href : raw.trim()
  } catch {
    return null
  }
}

function coords(c: LocationContent): [number, number] | null {
  const lat = c.lat.trim()
  const lng = c.lng.trim()
  if (!/^-?\d+(\.\d+)?$/.test(lat) || !/^-?\d+(\.\d+)?$/.test(lng)) return null
  const a = Number(lat)
  const b = Number(lng)
  if (a < -90 || a > 90 || b < -180 || b > 180) return null
  return [a, b]
}

/** The message key to show under the location fields, or null when there is nothing wrong (or nothing typed). */
export function locationProblem(c: LocationContent): 'f.locInvalid' | 'f.mapsInvalid' | null {
  if (c.mode === 'link') return c.link.trim() && !mapsLink(c.link) ? 'f.mapsInvalid' : null
  if (!c.lat.trim() && !c.lng.trim()) return null
  if (!c.lat.trim() || !c.lng.trim()) return null
  return coords(c) ? null : 'f.locInvalid'
}

export function encodeLocation(c: LocationContent): string {
  if (c.mode === 'link') return mapsLink(c.link) ?? ''
  const p = coords(c)
  return p ? `geo:${p[0]},${p[1]}` : ''
}

export function encode<T extends QrType>(type: T, content: ContentByType[T]): string {
  switch (type) {
    case 'website':
      return normaliseUrl((content as ContentByType['website']).url)
    case 'text':
      return (content as ContentByType['text']).text.slice(0, TEXT_MAX)
    case 'wifi':
      return encodeWifi(content as WifiContent)
    case 'email':
      return encodeEmail(content as EmailContent)
    case 'sms':
      return encodeSms(content as SmsContent)
    case 'whatsapp':
      return encodeWhatsapp(content as WhatsappContent)
    case 'location':
      return encodeLocation(content as LocationContent)
    default:
      return ''
  }
}
```

- [ ] **Step 4:** Run → PASS.

### Task 6: Designer state → qr-code-styling options; scannability

**Files:**
- Create: `frontend/src/qr/design.ts`, `frontend/src/qr/contrast.ts`
- Test: `frontend/src/qr/design.test.ts`, `frontend/src/qr/contrast.test.ts`

**Interfaces:**
- Produces: `DesignState` (fg mode solid|gradient, colours, gradient rotation, background colour + transparent, dot type, corner square/dot type + colour, logo data URL + size, margin, errorCorrection, frame {style:'none'|'box'|'banner', label, colour}); `defaultDesign`; `toQrOptions(design, data, size): Options`; `MAX_LOGO = 0.25`; `MAX_LABEL = 24`; `clampLabel(s)`; `parseHex`, `relativeLuminance`, `toByteString(text)` (UTF-8 bytes, one char per byte; `toQrOptions` always passes `data` through it because qr-code-styling's bundled encoder keeps only the low 8 bits of each character); `contrastRatio(a,b)`, `scannability(design): { ok: boolean; ratio: number; reasons: ('low-contrast'|'inverted')[] }`.

- [ ] **Step 1: Write the failing tests** (Review Focus 3; gradients map to linear `colorStops`; transparent background → `'transparent'`; contrast of black on white = 21; light-on-dark flagged as `inverted` even at high contrast; gradient uses the worst stop).

`frontend/src/qr/design.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { clampLabel, defaultDesign, MAX_LABEL, MAX_LOGO, toByteString, toQrOptions } from './design'
import type { DesignState } from './design'

const LOGO = 'data:image/png;base64,iVBORw0KGgo='

function d(patch: Partial<DesignState>): DesignState {
  return { ...defaultDesign, ...patch, frame: { ...defaultDesign.frame, ...(patch.frame ?? {}) } }
}

describe('toQrOptions', () => {
  it('maps the defaults to an SVG with solid colours and the chosen error correction', () => {
    const o = toQrOptions(defaultDesign, 'https://a.eg', 1024)
    expect(o.type).toBe('svg')
    expect(o.width).toBe(1024)
    expect(o.height).toBe(1024)
    expect(o.data).toBe('https://a.eg')
    expect(o.qrOptions?.errorCorrectionLevel).toBe(defaultDesign.errorCorrection)
    expect(o.dotsOptions).toEqual({ type: defaultDesign.dotType, color: defaultDesign.fg, gradient: undefined })
    expect(o.backgroundOptions?.color).toBe(defaultDesign.bg)
    expect(o.image).toBeUndefined()
  })

  it('a logo forces error correction H, whatever the user chose', () => {
    for (const level of ['L', 'M', 'Q', 'H'] as const) {
      const o = toQrOptions(d({ errorCorrection: level, logo: LOGO }), 'x', 512)
      expect(o.qrOptions?.errorCorrectionLevel).toBe('H')
      expect(o.image).toBe(LOGO)
    }
  })

  it('caps the logo at a quarter of the width, even when the state asks for more', () => {
    expect(MAX_LOGO).toBe(0.25)
    expect(toQrOptions(d({ logo: LOGO, logoSize: 0.6 }), 'x', 512).imageOptions?.imageSize).toBe(0.25)
    expect(toQrOptions(d({ logo: LOGO, logoSize: 0.18 }), 'x', 512).imageOptions?.imageSize).toBe(0.18)
    expect(toQrOptions(d({ logo: LOGO, logoSize: -1 }), 'x', 512).imageOptions?.imageSize).toBeGreaterThan(0)
  })

  it('removing the logo restores the user level', () => {
    expect(toQrOptions(d({ errorCorrection: 'M', logo: null }), 'x', 512).qrOptions?.errorCorrectionLevel).toBe('M')
  })

  it('maps two colours to a linear gradient on the dots', () => {
    const o = toQrOptions(d({ fgMode: 'gradient', fg: '#1f4e8c', fg2: '#2b1d14' }), 'x', 512)
    expect(o.dotsOptions?.gradient).toEqual({
      type: 'linear',
      rotation: Math.PI / 4,
      colorStops: [
        { offset: 0, color: '#1f4e8c' },
        { offset: 1, color: '#2b1d14' },
      ],
    })
  })

  it('transparent background becomes "transparent"', () => {
    expect(toQrOptions(d({ transparent: true }), 'x', 512).backgroundOptions?.color).toBe('transparent')
  })

  it('maps corner shapes and colour, and margin as a share of the size', () => {
    const o = toQrOptions(d({ cornerSquareType: 'extra-rounded', cornerDotType: 'dot', cornerColour: '#1f4e8c', margin: 0.05 }), 'x', 2048)
    expect(o.cornersSquareOptions).toEqual({ type: 'extra-rounded', color: '#1f4e8c' })
    expect(o.cornersDotOptions).toEqual({ type: 'dot', color: '#1f4e8c' })
    expect(o.margin).toBe(102)
  })
})

describe('UTF-8 payloads', () => {
  // qr-code-styling's bundled encoder keeps only the low 8 bits of each character, so non-ASCII text
  // (Café, Arabic) must be handed over as UTF-8 bytes, one character per byte.
  it('turns text into a UTF-8 byte string and leaves ASCII alone', () => {
    expect(toByteString('https://a.eg/x?y=1')).toBe('https://a.eg/x?y=1')
    expect(toByteString('Café')).toBe('CafÃ©')
    expect(toByteString('مرحبا')).toHaveLength(10)
    for (const ch of toByteString('شكرا 😀')) expect(ch.charCodeAt(0)).toBeLessThan(256)
  })

  it('toQrOptions passes the byte string as data', () => {
    expect(toQrOptions(defaultDesign, 'WIFI:T:WPA;S:Café;;', 512).data).toBe('WIFI:T:WPA;S:CafÃ©;;')
  })
})

describe('clampLabel', () => {
  it('keeps at most 24 characters, counting Arabic letters and emoji as one each', () => {
    expect(MAX_LABEL).toBe(24)
    expect(clampLabel('Scan to see today’s menu and order')).toHaveLength(24)
    expect(Array.from(clampLabel('امسح الكود لعرض المنيو الخاص بنا اليوم'))).toHaveLength(24)
    expect(clampLabel('  Scan me ')).toBe('Scan me')
  })
})
```
`frontend/src/qr/contrast.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { contrastRatio, parseHex, relativeLuminance, scannability } from './contrast'
import { defaultDesign } from './design'
import type { DesignState } from './design'

const d = (p: Partial<DesignState>): DesignState => ({ ...defaultDesign, ...p })

describe('colour maths', () => {
  it('parses #rgb and #rrggbb, rejects junk', () => {
    expect(parseHex('#fff')).toEqual([255, 255, 255])
    expect(parseHex('#1F4E8C')).toEqual([31, 78, 140])
    expect(parseHex('blue')).toBeNull()
  })

  it('computes WCAG luminance and contrast', () => {
    expect(relativeLuminance('#000000')).toBe(0)
    expect(relativeLuminance('#ffffff')).toBe(1)
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })
})

describe('scannability', () => {
  it('the default design is fine', () => {
    const s = scannability(defaultDesign)
    expect(s.ok).toBe(true)
    expect(s.reasons).toEqual([])
  })

  it('warns below 4:1', () => {
    const s = scannability(d({ fg: '#999999', cornerColour: '#999999', bg: '#ffffff' }))
    expect(s.ok).toBe(false)
    expect(s.reasons).toContain('low-contrast')
    expect(s.ratio).toBeLessThan(4)
  })

  it('flags a light code on a dark background even at high contrast', () => {
    const s = scannability(d({ fg: '#ffffff', cornerColour: '#ffffff', bg: '#000000' }))
    expect(s.ratio).toBeCloseTo(21, 0)
    expect(s.reasons).toEqual(['inverted'])
  })

  it('uses the weakest colour: second gradient stop and corner colour count', () => {
    expect(scannability(d({ fgMode: 'gradient', fg: '#000000', fg2: '#cccccc' })).reasons).toContain('low-contrast')
    expect(scannability(d({ fgMode: 'solid', fg: '#000000', fg2: '#cccccc' })).ok).toBe(true)
    expect(scannability(d({ cornerColour: '#eeeeee' })).ok).toBe(false)
  })

  it('treats a transparent background as white paper', () => {
    expect(scannability(d({ transparent: true, bg: '#000000', fg: '#2b1d14', cornerColour: '#2b1d14' })).ok).toBe(true)
  })
})
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Implement.**

`frontend/src/qr/design.ts`:
```ts
import type { Options } from 'qr-code-styling'

/** Everything the designer lets a person change. Stored as-is in saved styles (Plan 4). */

export const DOT_TYPES = ['square', 'rounded', 'dots', 'classy', 'classy-rounded', 'extra-rounded'] as const
export type DotShape = (typeof DOT_TYPES)[number]
export const CORNER_SQUARE_TYPES = ['square', 'extra-rounded', 'dot'] as const
export type CornerSquareShape = (typeof CORNER_SQUARE_TYPES)[number]
export const CORNER_DOT_TYPES = ['square', 'dot'] as const
export type CornerDotShape = (typeof CORNER_DOT_TYPES)[number]
export type FrameStyle = 'none' | 'box' | 'banner'
export type EcLevel = 'L' | 'M' | 'Q' | 'H'

export interface DesignState {
  fgMode: 'solid' | 'gradient'
  fg: string
  fg2: string
  bg: string
  transparent: boolean
  dotType: DotShape
  cornerSquareType: CornerSquareShape
  cornerDotType: CornerDotShape
  cornerColour: string
  logo: string | null
  logoSize: number
  /** Quiet zone as a share of the width (0 – 0.1). */
  margin: number
  errorCorrection: EcLevel
  frame: { style: FrameStyle; label: string; colour: string }
}

export const MAX_LOGO = 0.25
export const MIN_LOGO = 0.1
export const MAX_LABEL = 24
export const MAX_MARGIN = 0.1

export const defaultDesign: DesignState = {
  fgMode: 'solid',
  fg: '#2b1d14',
  fg2: '#1f4e8c',
  bg: '#ffffff',
  transparent: false,
  dotType: 'square',
  cornerSquareType: 'square',
  cornerDotType: 'square',
  cornerColour: '#2b1d14',
  logo: null,
  logoSize: 0.22,
  margin: 0.04,
  errorCorrection: 'Q',
  frame: { style: 'none', label: '', colour: '#2b1d14' },
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo))

export function clampLabel(label: string): string {
  return Array.from(label.trim()).slice(0, MAX_LABEL).join('').trim()
}

export function effectiveEc(design: DesignState): EcLevel {
  return design.logo ? 'H' : design.errorCorrection
}

/**
 * qr-code-styling's bundled encoder keeps only the low 8 bits of each character in byte mode, which
 * garbles anything outside Latin-1 (Arabic, emoji) and mis-encodes Latin-1 letters such as é as non-UTF-8.
 * Handing it the UTF-8 bytes, one character per byte, produces a standard UTF-8 byte-mode code.
 */
export function toByteString(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let out = ''
  for (const b of bytes) out += String.fromCharCode(b)
  return out
}

export function toQrOptions(design: DesignState, data: string, size: number): Options {
  const gradient =
    design.fgMode === 'gradient'
      ? {
          type: 'linear' as const,
          rotation: Math.PI / 4,
          colorStops: [
            { offset: 0, color: design.fg },
            { offset: 1, color: design.fg2 },
          ],
        }
      : undefined

  return {
    type: 'svg',
    width: size,
    height: size,
    data: toByteString(data),
    margin: Math.round(size * clamp(design.margin, 0, MAX_MARGIN)),
    qrOptions: { errorCorrectionLevel: effectiveEc(design) },
    image: design.logo ?? undefined,
    imageOptions: {
      imageSize: clamp(design.logoSize, MIN_LOGO, MAX_LOGO),
      margin: Math.round(size / 128),
      hideBackgroundDots: true,
      saveAsBlob: true,
      crossOrigin: 'anonymous',
    },
    dotsOptions: { type: design.dotType, color: design.fg, gradient },
    cornersSquareOptions: { type: design.cornerSquareType, color: design.cornerColour },
    cornersDotOptions: { type: design.cornerDotType, color: design.cornerColour },
    backgroundOptions: { color: design.transparent ? 'transparent' : design.bg },
  }
}
```
`frontend/src/qr/contrast.ts`:
```ts
import type { DesignState } from './design'

export type Rgb = [number, number, number]

export function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1]
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHex(hex)
  if (!rgb) return 0
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

export type ScanReason = 'low-contrast' | 'inverted'

export interface Scannability {
  ok: boolean
  /** The weakest contrast among the code's colours, rounded to one decimal. */
  ratio: number
  reasons: ScanReason[]
}

export const MIN_CONTRAST = 4

export function scannability(design: DesignState): Scannability {
  // A transparent code is printed or placed on something we can't see; assume white paper.
  const bg = design.transparent ? '#ffffff' : design.bg
  const colours = [design.fg, design.cornerColour]
  if (design.fgMode === 'gradient') colours.push(design.fg2)
  const ratio = Math.min(...colours.map((c) => contrastRatio(c, bg)))
  const bgLum = relativeLuminance(bg)
  const reasons: ScanReason[] = []
  if (ratio < MIN_CONTRAST) reasons.push('low-contrast')
  if (colours.some((c) => relativeLuminance(c) > bgLum)) reasons.push('inverted')
  return { ok: reasons.length === 0, ratio: Math.round(ratio * 10) / 10, reasons }
}
```

- [ ] **Step 4:** Run → PASS.

### Task 7: Frame composition and downloads

**Files:**
- Create: `frontend/src/qr/frame.ts`, `frontend/src/qr/export.ts`
- Note: `jsPDF` must be created with `compress: true` (uncompressed, one framed code is ~10 MB; compressed ~60 KB).
- Test: `frontend/src/qr/frame.test.ts`

**Interfaces:**
- Consumes: `DesignState`, `toQrOptions`, `clampLabel` (Task 6).
- Produces: `FRAME_PRESETS: Record<Locale, string[]>`; `composeFramedSvg(qrSvg: string, design: DesignState, size: number): string` (returns `qrSvg` unchanged for `style:'none'`; otherwise wraps the inner `<svg>` in an outer `<svg>` with the frame rule and XML-escaped label, `direction="rtl"` when the label contains Arabic); `downloadSvg(data, design, name)`, `downloadPng(data, design, px, name)`, `downloadPdf(data, design, name)`.

- [ ] **Step 1: Write the failing tests** (label escaping of `<&">`; label clamped; rtl detection; `none` passthrough; output viewBox grows for the banner).

`frontend/src/qr/frame.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { composeFramedSvg, FRAME_PRESETS, frameLayout, isRtlText, svgBody } from './frame'
import { defaultDesign } from './design'
import type { DesignState } from './design'

const QR = '<?xml version="1.0" standalone="no"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><defs><clipPath id="c"/></defs><rect width="100" height="100" fill="#fff"/></svg>'

const d = (frame: Partial<DesignState['frame']>, p: Partial<DesignState> = {}): DesignState => ({
  ...defaultDesign,
  ...p,
  frame: { ...defaultDesign.frame, ...frame },
})

describe('frame', () => {
  it('has English and Arabic presets that fit the label limit', () => {
    for (const list of Object.values(FRAME_PRESETS)) {
      expect(list.length).toBeGreaterThan(2)
      for (const s of list) expect(Array.from(s).length).toBeLessThanOrEqual(24)
    }
  })

  it('returns the code unchanged without a frame', () => {
    expect(composeFramedSvg(QR, d({ style: 'none', label: 'Scan me' }), 100)).toBe(QR)
  })

  it('extracts the inner body of the code SVG', () => {
    expect(svgBody(QR)).toBe('<defs><clipPath id="c"/></defs><rect width="100" height="100" fill="#fff"/>')
  })

  it('a box frame grows the canvas, keeps the code at its size and puts the label in a band', () => {
    const l = frameLayout(d({ style: 'box', label: 'Scan me' }), 100)
    expect(l.width).toBe(112)
    expect(l.height).toBe(112 + 18)
    expect(l.band).toEqual({ x: 0, y: 112, w: 112, h: 18 })
    const svg = composeFramedSvg(QR, d({ style: 'box', label: 'Scan me' }), 100)
    expect(svg).toContain('viewBox="0 0 112 130"')
    expect(svg).toContain('<g transform="translate(6 6)">')
    expect(svg).toContain('>Scan me</text>')
    expect(svg).not.toContain('<?xml version="1.0" standalone="no"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="100"')
  })

  it('escapes the label and clamps it to 24 characters', () => {
    const svg = composeFramedSvg(QR, d({ style: 'banner', label: '<b>&"Fish" & chips for everyone' }), 100)
    expect(svg).toContain('&lt;b&gt;&amp;&quot;Fish&quot; &amp; chips for e</text>')
    expect(svg).not.toContain('<b>')
  })

  it('sets right-to-left direction for Arabic labels', () => {
    expect(isRtlText('امسح للدفع')).toBe(true)
    expect(isRtlText('Scan me')).toBe(false)
    expect(composeFramedSvg(QR, d({ style: 'banner', label: 'امسح للدفع' }), 100)).toContain('direction="rtl"')
  })

  it('picks a readable label colour for the band', () => {
    expect(frameLayout(d({ style: 'box', label: 'x', colour: '#2b1d14' }), 100).textColour).toBe('#ffffff')
    expect(frameLayout(d({ style: 'box', label: 'x', colour: '#f1e3c6' }), 100).textColour).toBe('#2b1d14')
  })

  it('a banner without a label adds nothing; a box without a label is just the border', () => {
    expect(composeFramedSvg(QR, d({ style: 'banner', label: '  ' }), 100)).toBe(QR)
    const l = frameLayout(d({ style: 'box', label: '' }), 100)
    expect(l.band).toBeNull()
    expect(l.height).toBe(112)
  })

  it('can leave the label out for canvas or image drawing', () => {
    const svg = composeFramedSvg(QR, d({ style: 'box', label: 'Scan me' }), 100, { label: 'omit' })
    expect(svg).not.toContain('<text')
    const img = composeFramedSvg(QR, d({ style: 'box', label: 'Scan me' }), 100, { label: { image: 'data:image/png;base64,AA' } })
    expect(img).toContain('<image')
    expect(img).toContain('data:image/png;base64,AA')
  })
})
```

- [ ] **Step 2:** Run → FAIL. **Step 3: Implement.**

`frontend/src/qr/frame.ts`:
```ts
import { clampLabel } from './design'
import type { DesignState } from './design'
import { contrastRatio } from './contrast'
import type { Locale } from '../i18n/i18n'

/** Call-to-action suggestions. Each fits the 24-character limit. */
export const FRAME_PRESETS: Record<Locale, string[]> = {
  en: ['Scan me', 'Scan to pay', 'Scan for the menu', 'Save my contact', 'Join our Wi‑Fi'],
  ar: ['امسح الكود', 'امسح للدفع', 'امسح لعرض المنيو', 'احفظ رقمي', 'اتصل بالواي فاي'],
}

export const FRAME_FONT = "'Readex Pro Variable', 'Readex Pro', 'Segoe UI', Tahoma, Arial, sans-serif"

export interface FrameLayout {
  width: number
  height: number
  /** Where the code sits inside the framed canvas. */
  offset: number
  border: number
  band: { x: number; y: number; w: number; h: number } | null
  label: string
  fontSize: number
  textColour: string
  rtl: boolean
}

export function isRtlText(s: string): boolean {
  return /[֐-ࣿיִ-﷿ﹰ-﻿]/.test(s)
}

export function frameLayout(design: DesignState, size: number): FrameLayout {
  const { style, colour } = design.frame
  const label = clampLabel(design.frame.label)
  const bandH = label ? Math.round(size * 0.18) : 0
  const textColour = contrastRatio('#ffffff', colour) >= contrastRatio('#2b1d14', colour) ? '#ffffff' : '#2b1d14'
  const base = { label, fontSize: Math.round(bandH * 0.42), textColour, rtl: isRtlText(label) }

  if (style === 'box') {
    const pad = Math.round(size * 0.06)
    const width = size + pad * 2
    return {
      ...base,
      width,
      height: width + bandH,
      offset: pad,
      border: Math.max(1, Math.round(size * 0.016)),
      band: label ? { x: 0, y: width, w: width, h: bandH } : null,
    }
  }
  if (style === 'banner' && label) {
    const gap = Math.round(size * 0.03)
    return {
      ...base,
      width: size,
      height: size + gap + bandH,
      offset: 0,
      border: 0,
      band: { x: 0, y: size + gap, w: size, h: bandH },
    }
  }
  return { ...base, width: size, height: size, offset: 0, border: 0, band: null }
}

const XML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escapeXml = (s: string) => s.replace(/[&<>"']/g, (c) => XML_ESCAPES[c])

/** The children of the root <svg>, without the XML declaration or the root element itself. */
export function svgBody(svg: string): string {
  const open = svg.indexOf('<svg')
  const start = svg.indexOf('>', open) + 1
  const end = svg.lastIndexOf('</svg>')
  return svg.slice(start, end)
}

export type LabelMode = 'text' | 'omit' | { image: string }

/**
 * Wraps the code SVG from qr-code-styling in a frame with a call-to-action band.
 * label: 'text' writes an SVG <text> (SVG download); 'omit' leaves the band empty so a canvas can draw the
 * label with the page's own font (PNG); { image } places a pre-rendered label (PDF, where jsPDF's built-in
 * fonts cannot shape Arabic).
 */
export function composeFramedSvg(qrSvg: string, design: DesignState, size: number, opts: { label?: LabelMode } = {}): string {
  const l = frameLayout(design, size)
  if (design.frame.style === 'none' || (l.band === null && l.border === 0)) return qrSvg
  const mode = opts.label ?? 'text'
  const parts: string[] = []
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${l.width}" height="${l.height}" viewBox="0 0 ${l.width} ${l.height}">`)
  if (!design.transparent) parts.push(`<rect x="0" y="0" width="${l.width}" height="${l.height}" fill="${escapeXml(design.bg)}"/>`)
  parts.push(`<g transform="translate(${l.offset} ${l.offset})">${svgBody(qrSvg)}</g>`)
  if (l.border) {
    const h = l.border / 2
    parts.push(
      `<rect x="${h}" y="${h}" width="${l.width - l.border}" height="${l.height - l.border}" fill="none" stroke="${escapeXml(design.frame.colour)}" stroke-width="${l.border}"/>`,
    )
  }
  if (l.band) {
    const { x, y, w, h } = l.band
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${escapeXml(design.frame.colour)}"/>`)
    if (mode === 'text') {
      parts.push(
        `<text x="${x + w / 2}" y="${y + h / 2}" fill="${l.textColour}" font-family="${escapeXml(FRAME_FONT)}" font-size="${l.fontSize}" font-weight="600" text-anchor="middle" dominant-baseline="central"${l.rtl ? ' direction="rtl"' : ''}>${escapeXml(l.label)}</text>`,
      )
    } else if (typeof mode === 'object') {
      parts.push(`<image x="${x}" y="${y}" width="${w}" height="${h}" href="${mode.image}" xlink:href="${mode.image}"/>`)
    }
  }
  parts.push('</svg>')
  return parts.join('')
}
```
`frontend/src/qr/export.ts`:
```ts
import QRCodeStyling from 'qr-code-styling'
import { toQrOptions } from './design'
import type { DesignState } from './design'
import { composeFramedSvg, FRAME_FONT, frameLayout } from './frame'
import type { FrameLayout, LabelMode } from './frame'

/** The code is always built as SVG at this size; PNG and PDF are produced from it. */
const BASE = 1024

async function codeSvg(data: string, design: DesignState): Promise<string> {
  const qr = new QRCodeStyling(toQrOptions(design, data, BASE))
  const raw = await qr.getRawData('svg')
  if (!raw) throw new Error('empty svg')
  return typeof (raw as Blob).text === 'function' ? (raw as Blob).text() : String(raw)
}

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function loadSvgImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('svg image failed'))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

/** Draws the frame label with the page's own font, so Arabic is shaped and the face matches the screen. */
async function drawLabel(ctx: CanvasRenderingContext2D, l: FrameLayout, scale: number) {
  if (!l.band || !l.label) return
  const font = `600 ${l.fontSize * scale}px ${FRAME_FONT}`
  try {
    await document.fonts.load(font, l.label)
  } catch {
    // fall back to whatever face the browser picks
  }
  ctx.save()
  ctx.font = font
  ctx.fillStyle = l.textColour
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.direction = l.rtl ? 'rtl' : 'ltr'
  ctx.fillText(l.label, (l.band.x + l.band.w / 2) * scale, (l.band.y + l.band.h / 2) * scale)
  ctx.restore()
}

async function rasterise(svg: string, l: FrameLayout, width: number): Promise<HTMLCanvasElement> {
  const scale = width / l.width
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(l.width * scale)
  canvas.height = Math.round(l.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  const img = await loadSvgImage(svg)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  await drawLabel(ctx, l, scale)
  return canvas
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png failed'))), 'image/png'))
}

export async function framedSvg(data: string, design: DesignState, label: LabelMode = 'text'): Promise<string> {
  return composeFramedSvg(await codeSvg(data, design), design, BASE, { label })
}

export async function downloadSvg(data: string, design: DesignState, name = 'scanvas-qr') {
  save(new Blob([await framedSvg(data, design)], { type: 'image/svg+xml' }), `${name}.svg`)
}

export async function downloadPng(data: string, design: DesignState, px: number, name = 'scanvas-qr') {
  const l = frameLayout(design, BASE)
  const canvas = await rasterise(await framedSvg(data, design, 'omit'), design.frame.style === 'none' ? { ...l, band: null } : l, px)
  save(await toBlob(canvas), `${name}-${px}.png`)
}

/** A label rendered once at high resolution, for the PDF (vector code, raster label). */
async function labelImage(l: FrameLayout, bandColour: string): Promise<string | null> {
  if (!l.band || !l.label) return null
  const scale = 4
  const canvas = document.createElement('canvas')
  canvas.width = l.band.w * scale
  canvas.height = l.band.h * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = bandColour
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await drawLabel(ctx, { ...l, band: { x: 0, y: 0, w: l.band.w, h: l.band.h } }, scale)
  return canvas.toDataURL('image/png')
}

export async function downloadPdf(data: string, design: DesignState, name = 'scanvas-qr') {
  const [{ jsPDF }] = await Promise.all([import('jspdf'), import('svg2pdf.js')])
  const l = frameLayout(design, BASE)
  const image = design.frame.style === 'none' ? null : await labelImage(l, design.frame.colour)
  const svg = await framedSvg(data, design, image ? { image } : 'omit')
  const el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement as unknown as SVGElement
  const doc = new jsPDF({ compress: true, unit: 'pt', format: [l.width, l.height], orientation: l.height > l.width ? 'portrait' : 'landscape' })
  await doc.svg(el, { x: 0, y: 0, width: l.width, height: l.height })
  doc.save(`${name}.pdf`)
}
```

- [ ] **Step 4:** Run → PASS.

### Task 8: Generator UI

**Files:**
- Create: `frontend/src/generator/Generator.tsx`, `TypeChips.tsx`, `ContentForm.tsx`, `LatticePanel.tsx`, `DesignPanel.tsx`, `Downloads.tsx`, `EditableSwitch.tsx`
- Test: `frontend/src/generator/ContentForm.test.tsx`

**Interfaces:**
- Consumes: Tasks 3–7.
- Produces: `<Generator/>`; `<ContentForm type value onChange/>`; `<LatticePanel data design/>` (unlit lattice of empty cells until `data` is non-empty, then the real module matrix fills cell by cell along a diagonal sweep and hands over to the styled `qr-code-styling` render; instant under `prefers-reduced-motion`).

- [ ] **Step 1: Write the failing tests** (filling the WiFi form produces the escaped WIFI payload; the WhatsApp form produces wa.me; switching type keeps each type's own content; text counter stops at 500).

`frontend/src/generator/ContentForm.test.tsx`:
```tsx
import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nProvider } from '../i18n/i18n'
import { ContentForm } from './ContentForm'
import { TypeChips } from './TypeChips'
import { emptyContent, encode } from '../qr/encode'
import { QR_TYPES } from '../qr/types'
import type { ContentByType, QrType } from '../qr/types'

function Harness({ start = 'website' as QrType }) {
  const [type, setType] = useState<QrType>(start)
  const [all, setAll] = useState<ContentByType>(
    () => Object.fromEntries(QR_TYPES.map((t) => [t, emptyContent(t)])) as unknown as ContentByType,
  )
  return (
    <I18nProvider>
      <TypeChips value={type} onChange={setType} />
      <ContentForm type={type} value={all[type]} onChange={(v) => setAll((a) => ({ ...a, [type]: v }))} />
      <output data-testid="payload">{encode(type, all[type])}</output>
    </I18nProvider>
  )
}

const payload = () => screen.getByTestId('payload').textContent

describe('ContentForm', () => {
  it('website: typing a bare domain encodes an https URL', async () => {
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Website address'), 'yourshop.com')
    expect(payload()).toBe('https://yourshop.com')
  })

  it('wifi: fields produce an escaped WIFI payload; open network hides the password', async () => {
    render(<Harness start="wifi" />)
    await userEvent.type(screen.getByLabelText('Network name'), 'Café;Guest')
    await userEvent.type(screen.getByLabelText('Password'), 'a:b')
    expect(payload()).toBe('WIFI:T:WPA;S:Café\\;Guest;P:a\\:b;;')
    await userEvent.click(screen.getByLabelText('Hidden network'))
    expect(payload()).toBe('WIFI:T:WPA;S:Café\\;Guest;P:a\\:b;H:true;;')
    await userEvent.selectOptions(screen.getByLabelText('Security'), 'nopass')
    expect(screen.queryByLabelText('Password')).toBeNull()
    expect(payload()).toBe('WIFI:T:nopass;S:Café\\;Guest;H:true;;')
  })

  it('whatsapp: number and message become a wa.me link', async () => {
    render(<Harness start="whatsapp" />)
    await userEvent.type(screen.getByLabelText('Phone number'), '+20 100 123 4567')
    await userEvent.type(screen.getByLabelText('Message'), 'Hi')
    expect(payload()).toBe('https://wa.me/201001234567?text=Hi')
  })

  it('email and sms encode mailto and SMSTO', async () => {
    render(<Harness start="email" />)
    await userEvent.type(screen.getByLabelText('Send to'), 'a@b.eg')
    await userEvent.type(screen.getByLabelText('Subject'), 'Hi there')
    expect(payload()).toBe('mailto:a@b.eg?subject=Hi%20there')
    await userEvent.click(screen.getByRole('button', { name: 'SMS' }))
    await userEvent.type(screen.getByLabelText('Phone number'), '0100')
    expect(payload()).toBe('SMSTO:0100:')
  })

  it('location: coordinates encode geo:, an out-of-range value shows the problem', async () => {
    render(<Harness start="location" />)
    await userEvent.type(screen.getByLabelText('Latitude'), '30.0444')
    await userEvent.type(screen.getByLabelText('Longitude'), '31.2357')
    expect(payload()).toBe('geo:30.0444,31.2357')
    await userEvent.clear(screen.getByLabelText('Latitude'))
    await userEvent.type(screen.getByLabelText('Latitude'), '120')
    expect(payload()).toBe('')
    expect(screen.getByText(/Latitude runs from/)).toBeInTheDocument()
  })

  it('switching type keeps what was typed for each type', async () => {
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Website address'), 'a.eg')
    await userEvent.click(screen.getByRole('button', { name: 'Text' }))
    await userEvent.type(screen.getByLabelText('Text'), 'hello')
    await userEvent.click(screen.getByRole('button', { name: 'Website' }))
    expect(screen.getByLabelText('Website address')).toHaveValue('a.eg')
    expect(payload()).toBe('https://a.eg')
  })

  it('text: the counter shows the length and input stops at 500', async () => {
    render(<Harness start="text" />)
    const box = screen.getByLabelText('Text') as HTMLTextAreaElement
    expect(box.maxLength).toBe(500)
    await userEvent.type(box, 'abc')
    expect(screen.getByText('3 of 500')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2:** Run → FAIL. **Step 3: Implement.**

`frontend/src/generator/TypeChips.tsx`:
```tsx
import { useI18n } from '../i18n/i18n'
import { QR_TYPES } from '../qr/types'
import type { QrType } from '../qr/types'

export function TypeChips({ value, onChange }: { value: QrType; onChange: (t: QrType) => void }) {
  const { t } = useI18n()
  return (
    <div className="type-chips">
      <p className="field-label" id="type-chips-label">
        {t('gen.typesLabel')}
      </p>
      <div className="tiles" role="group" aria-labelledby="type-chips-label">
        {QR_TYPES.map((type) => (
          <button key={type} type="button" className="tile" aria-pressed={value === type} onClick={() => onChange(type)}>
            {t(`type.${type}`)}
          </button>
        ))}
      </div>
    </div>
  )
}
```
`frontend/src/generator/ContentForm.tsx`:
```tsx
import { useId } from 'react'
import { TextAreaField, TextField } from '../components/Field'
import { useI18n } from '../i18n/i18n'
import { locationProblem } from '../qr/encode'
import { TEXT_MAX } from '../qr/types'
import type { ContentByType, QrType, WifiSecurity } from '../qr/types'

interface Props<T extends QrType> {
  type: T
  value: ContentByType[T]
  onChange: (value: ContentByType[T]) => void
}

/** One form per static type. Values stay raw; encode() turns them into the QR payload. */
export function ContentForm<T extends QrType>({ type, value, onChange }: Props<T>) {
  const { t } = useI18n()
  const secId = useId()
  const set = (patch: object) => onChange({ ...value, ...patch } as ContentByType[T])

  switch (type) {
    case 'website': {
      const v = value as ContentByType['website']
      return (
        <TextField
          xl
          label={t('f.url')}
          dir="ltr"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={t('f.urlPlaceholder')}
          value={v.url}
          onChange={(e) => set({ url: e.target.value })}
        />
      )
    }
    case 'text': {
      const v = value as ContentByType['text']
      return (
        <TextAreaField
          label={t('f.text')}
          maxLength={TEXT_MAX}
          rows={4}
          placeholder={t('f.textPlaceholder')}
          value={v.text}
          hint={<span className="num">{t('f.count', { n: v.text.length, max: TEXT_MAX })}</span>}
          onChange={(e) => set({ text: e.target.value.slice(0, TEXT_MAX) })}
        />
      )
    }
    case 'wifi': {
      const v = value as ContentByType['wifi']
      return (
        <div className="form-stack">
          <TextField
            xl
            label={t('f.ssid')}
            autoComplete="off"
            spellCheck={false}
            value={v.ssid}
            onChange={(e) => set({ ssid: e.target.value })}
          />
          <div className="field">
            <label className="field-label" htmlFor={secId}>
              {t('f.security')}
            </label>
            <select
              id={secId}
              className="input"
              value={v.security}
              onChange={(e) => set({ security: e.target.value as WifiSecurity })}
            >
              <option value="WPA">{t('sec.WPA')}</option>
              <option value="WEP">{t('sec.WEP')}</option>
              <option value="nopass">{t('sec.nopass')}</option>
            </select>
          </div>
          {v.security !== 'nopass' ? (
            <TextField
              label={t('f.password')}
              autoComplete="off"
              spellCheck={false}
              dir="ltr"
              value={v.password}
              onChange={(e) => set({ password: e.target.value })}
            />
          ) : null}
          <label className="check-row">
            <input
              type="checkbox"
              className="check"
              checked={v.hidden}
              onChange={(e) => set({ hidden: e.target.checked })}
            />
            <span>{t('f.hidden')}</span>
          </label>
        </div>
      )
    }
    case 'email': {
      const v = value as ContentByType['email']
      return (
        <div className="form-stack">
          <TextField
            xl
            label={t('f.to')}
            type="email"
            dir="ltr"
            inputMode="email"
            autoComplete="email"
            value={v.to}
            onChange={(e) => set({ to: e.target.value })}
          />
          <TextField label={t('f.subject')} value={v.subject} onChange={(e) => set({ subject: e.target.value })} />
          <TextAreaField label={t('f.body')} rows={3} value={v.body} onChange={(e) => set({ body: e.target.value })} />
        </div>
      )
    }
    case 'sms':
    case 'whatsapp': {
      const v = value as ContentByType['sms']
      return (
        <div className="form-stack">
          <TextField
            xl
            label={t('f.phone')}
            type="tel"
            dir="ltr"
            inputMode="tel"
            autoComplete="tel"
            hint={t('f.phoneHint')}
            value={v.phone}
            onChange={(e) => set({ phone: e.target.value })}
          />
          <TextAreaField label={t('f.message')} rows={3} value={v.message} onChange={(e) => set({ message: e.target.value })} />
        </div>
      )
    }
    case 'location': {
      const v = value as ContentByType['location']
      const problem = locationProblem(v)
      return (
        <div className="form-stack">
          <div className="field">
            <p className="field-label" id={`${secId}-mode`}>
              {t('f.locMode')}
            </p>
            <div className="tiles" role="radiogroup" aria-labelledby={`${secId}-mode`}>
              {(['coords', 'link'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  className="tile tile-sm"
                  aria-checked={v.mode === mode}
                  onClick={() => set({ mode })}
                >
                  {t(mode === 'coords' ? 'f.locCoords' : 'f.locLink')}
                </button>
              ))}
            </div>
          </div>
          {v.mode === 'coords' ? (
            <div className="form-row">
              <TextField
                label={t('f.lat')}
                dir="ltr"
                inputMode="decimal"
                placeholder="30.0444"
                value={v.lat}
                aria-invalid={problem ? true : undefined}
                onChange={(e) => set({ lat: e.target.value })}
              />
              <TextField
                label={t('f.lng')}
                dir="ltr"
                inputMode="decimal"
                placeholder="31.2357"
                value={v.lng}
                aria-invalid={problem ? true : undefined}
                onChange={(e) => set({ lng: e.target.value })}
              />
            </div>
          ) : (
            <TextField
              xl
              label={t('f.mapsLink')}
              dir="ltr"
              inputMode="url"
              placeholder={t('f.mapsPlaceholder')}
              value={v.link}
              onChange={(e) => set({ link: e.target.value })}
            />
          )}
          {problem ? (
            <p className="field-error" role="alert">
              {t(problem)}
            </p>
          ) : null}
        </div>
      )
    }
    default:
      return null
  }
}
```
`frontend/src/generator/LatticePanel.tsx`:
```tsx
import { useEffect, useMemo, useRef, useState } from 'react'
import QRCodeStyling from 'qr-code-styling'
import qrcode from 'qrcode-generator'
import { useI18n } from '../i18n/i18n'
import { effectiveEc, toByteString, toQrOptions } from '../qr/design'
import type { DesignState } from '../qr/design'
import { composeFramedSvg, frameLayout } from '../qr/frame'

const RENDER = 960
const PLACEHOLDER_N = 25
const SWEEP_MS = 760
const CELL = 0.84

interface Matrix {
  n: number
  dark: (r: number, c: number) => boolean
}

type InternalQr = { getModuleCount(): number; isDark(r: number, c: number): boolean }

/** The real module matrix: read from qr-code-styling's own encoder so the lattice matches the code exactly. */
function readMatrix(instance: QRCodeStyling | null, data: string, design: DesignState): Matrix | null {
  if (!data) return null
  const internal = (instance as unknown as { _qr?: InternalQr } | null)?._qr
  if (internal) {
    return { n: internal.getModuleCount(), dark: (r, c) => internal.isDark(r, c) }
  }
  try {
    const q = qrcode(0, effectiveEc(design))
    q.addData(toByteString(data), 'Byte')
    q.make()
    return { n: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) }
  } catch {
    return null
  }
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const inFinder = (r: number, c: number, n: number) => {
  const box = (r0: number, c0: number) => r >= r0 && r < r0 + 7 && c >= c0 && c < c0 + 7
  return box(0, 0) || box(0, n - 7) || box(n - 7, 0)
}

/**
 * The preview. Before anything is typed it is an unlit walnut lattice. On the first keystroke the cells
 * light along a diagonal sweep into the actual module pattern, then the lattice lifts away and leaves the
 * styled code underneath. Later edits update the code directly.
 */
export function LatticePanel({ data, design }: { data: string; design: DesignState }) {
  const { t } = useI18n()
  const mountRef = useRef<HTMLDivElement>(null)
  const qrRef = useRef<QRCodeStyling | null>(null)
  const shapeKey = useRef('')
  const [matrix, setMatrix] = useState<Matrix | null>(null)
  const [phase, setPhase] = useState<'unlit' | 'lighting' | 'live'>('unlit')
  const [lit, setLit] = useState(false)

  // Draw or update the styled code.
  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    if (!data) {
      setMatrix(null)
      return
    }
    const opts = toQrOptions(design, data, RENDER)
    const key = `${design.fgMode}|${design.logo ? 1 : 0}|${design.transparent ? 1 : 0}`
    if (!qrRef.current || shapeKey.current !== key) {
      mount.replaceChildren()
      qrRef.current = new QRCodeStyling(opts)
      qrRef.current.append(mount)
      shapeKey.current = key
    } else {
      qrRef.current.update(opts)
    }
    setMatrix(readMatrix(qrRef.current, data, design))
  }, [data, design])

  // Phase changes: empty → unlit; first content → lighting sweep → live.
  useEffect(() => {
    if (!data) {
      setPhase('unlit')
      setLit(false)
      return
    }
    if (phase === 'unlit') setPhase(reducedMotion() ? 'live' : 'lighting')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  useEffect(() => {
    if (phase !== 'lighting') return
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setLit(true)))
    const done = window.setTimeout(() => setPhase('live'), SWEEP_MS + 420)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(done)
    }
  }, [phase])

  const n = matrix?.n ?? PLACEHOLDER_N
  const marginFrac = data ? Math.min(design.margin, 0.1) : 0.04
  const total = n / (1 - 2 * marginFrac)
  const off = marginFrac * total
  const lightColour = design.transparent ? '#ffffff' : design.bg

  const cells = useMemo(() => {
    const out: { r: number; c: number; dark: boolean; finder: boolean }[] = []
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        out.push({ r, c, dark: matrix ? matrix.dark(r, c) : false, finder: inFinder(r, c, n) })
      }
    }
    return out
  }, [n, matrix])

  const overlayVisible = phase !== 'live'

  // The frame and its label, drawn by the same function the downloads use; the code sits in its slot.
  const layout = frameLayout(design, 100)
  const framed = Boolean(data) && design.frame.style !== 'none' && (layout.band !== null || layout.border > 0)
  const frameArt = useMemo(
    () => (framed ? composeFramedSvg('<svg></svg>', design, 100).replace('<svg ', '<svg preserveAspectRatio="none" ') : ''),
    [framed, design],
  )
  const slot = framed
    ? {
        left: `${(layout.offset / layout.width) * 100}%`,
        top: `${(layout.offset / layout.height) * 100}%`,
        width: `${(100 / layout.width) * 100}%`,
        height: `${(100 / layout.height) * 100}%`,
      }
    : { left: 0, top: 0, width: '100%', height: '100%' }

  return (
    <div className="panel-stage">
      <svg className="panel-light" aria-hidden="true" data-lit={phase !== 'unlit'}>
        <defs>
          <pattern id="honey-light" width="4%" height="4%" patternUnits="userSpaceOnUse" viewBox="0 0 10 10" preserveAspectRatio="none">
            <rect x="1.2" y="1.2" width="7.6" height="7.6" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#honey-light)" />
      </svg>
      <div className="panel" role="img" aria-label={data ? `${t('panel.label')}: ${t('panel.ready')}` : `${t('panel.label')}: ${t('panel.empty')}`}>
        <div className="panel-face">
          <div
            className="frame-box"
            style={{
              aspectRatio: framed ? `${layout.width} / ${layout.height}` : '1 / 1',
              background: data && !framed ? (design.transparent ? 'transparent' : design.bg) : undefined,
            }}
          >
            {framed ? <div className="frame-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: frameArt }} /> : null}
            <div className="qr-slot" style={slot}>
              <div ref={mountRef} className="qr-mount" aria-hidden="true" style={{ visibility: data ? 'visible' : 'hidden' }} />
              <svg
                className="panel-cells"
                viewBox={`${-off} ${-off} ${total} ${total}`}
                aria-hidden="true"
                style={{ opacity: overlayVisible ? 1 : 0, pointerEvents: 'none' }}
              >
                <rect x={-off} y={-off} width={total} height={total} fill="#2b1d14" />
                {cells.map(({ r, c, dark, finder }) => {
                  const on = phase !== 'unlit' && lit
                  const fill = on ? (dark ? design.fg : lightColour) : finder && !data ? '#5a3c21' : '#3d2a1d'
                  const delay = on ? Math.round(((r + c) / (2 * n)) * SWEEP_MS) : 0
                  return (
                    <rect
                      key={`${r}-${c}`}
                      x={c + (1 - CELL) / 2}
                      y={r + (1 - CELL) / 2}
                      width={CELL}
                      height={CELL}
                      fill={fill}
                      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
                    />
                  )
                })}
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
```
`frontend/src/generator/DesignPanel.tsx`:
```tsx
import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from '../i18n/i18n'
import { CORNER_DOT_TYPES, CORNER_SQUARE_TYPES, defaultDesign, DOT_TYPES, MAX_LABEL, MAX_LOGO, MAX_MARGIN, MIN_LOGO } from '../qr/design'
import type { DesignState, FrameStyle } from '../qr/design'
import { FRAME_PRESETS } from '../qr/frame'
import { DotShapeIcon } from '../components/Marks'

const LOGO_MAX_BYTES = 3 * 1024 * 1024
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp']

interface Props {
  design: DesignState
  onChange: (next: DesignState) => void
}

function Colour({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId()
  const [text, setText] = useState(value)
  const [prev, setPrev] = useState(value)
  if (prev !== value) {
    setPrev(value)
    setText(value)
  }
  return (
    <div className="colour">
      <input id={id} type="color" className="swatch" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
      <label htmlFor={`${id}-hex`} className="colour-label">
        {label}
      </label>
      <input
        id={`${id}-hex`}
        className="input colour-hex num"
        dir="ltr"
        spellCheck={false}
        maxLength={7}
        value={text}
        onChange={(e) => {
          const v = e.target.value.trim()
          setText(v)
          const hex = v.startsWith('#') ? v : `#${v}`
          if (/^#[0-9a-f]{6}$/i.test(hex)) onChange(hex.toLowerCase())
        }}
      />
    </div>
  )
}

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  render,
  hideLabel = false,
}: {
  hideLabel?: boolean
  label: string
  options: readonly T[]
  value: T
  onChange: (v: T) => void
  render: (v: T) => ReactNode
}) {
  const id = useId()
  return (
    <div className="field">
      <p className={hideLabel ? 'sr-only' : 'field-label'} id={id}>
        {label}
      </p>
      <div className="tiles" role="radiogroup" aria-labelledby={id}>
        {options.map((o) => (
          <button key={o} type="button" role="radio" aria-checked={value === o} className="tile tile-sm" onClick={() => onChange(o)}>
            {render(o)}
          </button>
        ))}
      </div>
    </div>
  )
}

export function DesignPanel({ design, onChange }: Props) {
  const { t, locale } = useI18n()
  const [logoError, setLogoError] = useState<string | null>(null)
  const logoId = useId()
  const labelId = useId()
  const set = (patch: Partial<DesignState>) => onChange({ ...design, ...patch })
  const setFrame = (patch: Partial<DesignState['frame']>) => onChange({ ...design, frame: { ...design.frame, ...patch } })

  function onLogo(file: File | undefined) {
    setLogoError(null)
    if (!file) return
    if (!LOGO_TYPES.includes(file.type)) return setLogoError(t('design.logoType'))
    if (file.size > LOGO_MAX_BYTES) return setLogoError(t('design.logoTooBig'))
    const reader = new FileReader()
    reader.onload = () => set({ logo: String(reader.result) })
    reader.onerror = () => setLogoError(t('design.logoType'))
    reader.readAsDataURL(file)
  }

  const labelLength = Array.from(design.frame.label).length

  return (
    <div className="design-panel">
      <div className="design-group">
        <p className="design-legend">{t('design.colour')}</p>
        <Choice
          hideLabel
          label={t('design.colour')}
          options={['solid', 'gradient'] as const}
          value={design.fgMode}
          onChange={(fgMode) => set({ fgMode })}
          render={(m) => t(m === 'solid' ? 'design.solid' : 'design.gradient')}
        />
        <div className="colour-row">
          <Colour label={t('design.fg')} value={design.fg} onChange={(fg) => set({ fg })} />
          {design.fgMode === 'gradient' ? <Colour label={t('design.fg2')} value={design.fg2} onChange={(fg2) => set({ fg2 })} /> : null}
        </div>
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.bg')}</p>
        <div className="colour-row">
          {!design.transparent ? <Colour label={t('design.bg')} value={design.bg} onChange={(bg) => set({ bg })} /> : null}
          <label className="check-row">
            <input type="checkbox" className="check" checked={design.transparent} onChange={(e) => set({ transparent: e.target.checked })} />
            <span>{t('design.transparent')}</span>
          </label>
        </div>
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.dots')}</p>
        <div className="tiles" role="radiogroup" aria-label={t('design.dots')}>
          {DOT_TYPES.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={design.dotType === d} className="tile tile-sm tile-icon" onClick={() => set({ dotType: d })}>
              <DotShapeIcon shape={d} />
              {t(`dot.${d}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.corners')}</p>
        <Choice
          label={t('design.cornerSquare')}
          options={CORNER_SQUARE_TYPES}
          value={design.cornerSquareType}
          onChange={(cornerSquareType) => set({ cornerSquareType })}
          render={(c) => t(`corner.${c}`)}
        />
        <Choice
          label={t('design.cornerDot')}
          options={CORNER_DOT_TYPES}
          value={design.cornerDotType}
          onChange={(cornerDotType) => set({ cornerDotType })}
          render={(c) => t(`corner.${c}`)}
        />
        <Colour label={t('design.cornerColour')} value={design.cornerColour} onChange={(cornerColour) => set({ cornerColour })} />
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.logo')}</p>
        <div className="logo-row">
          {design.logo ? <img src={design.logo} alt="" className="logo-thumb" /> : null}
          <label htmlFor={logoId} className="btn">
            {design.logo ? t('design.logoReplace') : t('design.logoUpload')}
          </label>
          <input
            id={logoId}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              onLogo(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {design.logo ? (
            <button type="button" className="btn btn-quiet" onClick={() => set({ logo: null })}>
              {t('design.logoRemove')}
            </button>
          ) : null}
        </div>
        {logoError ? (
          <p className="field-error" role="alert">
            {logoError}
          </p>
        ) : null}
        {design.logo ? (
          <label className="field">
            <span className="field-label">
              {t('design.logoSize')} <span className="num muted">{Math.round(design.logoSize * 100)}%</span>
            </span>
            <input
              type="range"
              className="range"
              min={MIN_LOGO}
              max={MAX_LOGO}
              step={0.01}
              value={design.logoSize}
              onChange={(e) => set({ logoSize: Number(e.target.value) })}
            />
          </label>
        ) : null}
        <p className="field-hint">{t('design.logoHint')}</p>
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.margin')}</p>
        <input
          type="range"
          className="range"
          aria-label={t('design.margin')}
          min={0}
          max={MAX_MARGIN}
          step={0.01}
          value={design.margin}
          onChange={(e) => set({ margin: Number(e.target.value) })}
        />
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.frame')}</p>
        <Choice<FrameStyle>
          hideLabel
          label={t('design.frame')}
          options={['none', 'box', 'banner']}
          value={design.frame.style}
          onChange={(style) => setFrame({ style, label: style !== 'none' && !design.frame.label ? FRAME_PRESETS[locale][0] : design.frame.label })}
          render={(s) => t(`frame.${s}`)}
        />
        {design.frame.style !== 'none' ? (
          <>
            <div className="field">
              <label className="field-label" htmlFor={labelId}>
                {t('design.label')}
              </label>
              <input
                id={labelId}
                className="input"
                value={design.frame.label}
                aria-describedby={`${labelId}-count`}
                onChange={(e) => setFrame({ label: Array.from(e.target.value).slice(0, MAX_LABEL).join('') })}
              />
              <p id={`${labelId}-count`} className="field-hint num">
                {t('f.count', { n: labelLength, max: MAX_LABEL })}
              </p>
            </div>
            <div className="field">
              <p className="field-label">{t('design.labelPresets')}</p>
              <div className="tiles">
                {[...FRAME_PRESETS[locale], ...FRAME_PRESETS[locale === 'ar' ? 'en' : 'ar']].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="tile tile-sm"
                    aria-pressed={design.frame.label === p}
                    lang={/[؀-ۿ]/.test(p) ? 'ar' : 'en'}
                    onClick={() => setFrame({ label: p })}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <Colour label={t('design.frameColour')} value={design.frame.colour} onChange={(colour) => setFrame({ colour })} />
          </>
        ) : null}
      </div>

      <div className="design-group">
        <button type="button" className="btn btn-quiet" onClick={() => onChange(defaultDesign)}>
          {t('design.reset')}
        </button>
      </div>
    </div>
  )
}
```
`frontend/src/generator/Downloads.tsx`:
```tsx
import { useId, useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { useToast } from '../lib/toast'
import type { DesignState } from '../qr/design'
import { DownloadIcon } from '../components/Marks'

const CHOICES = ['png-512', 'png-1024', 'png-2048', 'svg', 'pdf'] as const
type Choice = (typeof CHOICES)[number]

export function Downloads({ data, design, name }: { data: string; design: DesignState; name: string }) {
  const { t } = useI18n()
  const toast = useToast()
  const [choice, setChoice] = useState<Choice>('png-1024')
  const [busy, setBusy] = useState(false)
  const formatId = useId()
  const hintId = useId()
  const empty = !data

  const label = (c: Choice) => (c.startsWith('png') ? `PNG · ${t('dl.px', { n: c.slice(4) })}` : c.toUpperCase())

  async function download() {
    if (empty || busy) return
    setBusy(true)
    try {
      const x = await import('../qr/export')
      if (choice === 'svg') await x.downloadSvg(data, design, name)
      else if (choice === 'pdf') await x.downloadPdf(data, design, name)
      else await x.downloadPng(data, design, Number(choice.slice(4)), name)
    } catch {
      toast.show(t('dl.failed'), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="downloads">
      <div className="downloads-row">
        <div className="field downloads-format">
          <label className="field-label" htmlFor={formatId}>
            {t('dl.format')}
          </label>
          <select id={formatId} className="input num" value={choice} onChange={(e) => setChoice(e.target.value as Choice)}>
            {CHOICES.map((c) => (
              <option key={c} value={c}>
                {label(c)}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-lg download-btn"
          aria-disabled={empty || busy}
          aria-describedby={hintId}
          onClick={download}
        >
          <DownloadIcon />
          {busy ? t('auth.working') : t('dl.free')}
        </button>
      </div>
      <p id={hintId} className="field-hint">
        {empty ? t('dl.needContent') : t('dl.note')}
      </p>
    </div>
  )
}
```
`frontend/src/generator/EditableSwitch.tsx`:
```tsx
import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { saveHandoff } from '../lib/handoff'
import type { DesignState } from '../qr/design'
import type { WebsiteContent } from '../qr/types'

/**
 * Website only. Signed out: keep what was typed and go to sign-up. Signed in: hosted codes arrive with the
 * dashboard (Plan 4), so say so plainly.
 */
export function EditableSwitch({ content, design }: { content: WebsiteContent; design: DesignState }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [on, setOn] = useState(false)
  const id = useId()

  function toggle(next: boolean) {
    if (next && !user) {
      saveHandoff({ type: 'website', content, design })
      navigate('/signup?next=hosted')
      return
    }
    setOn(next)
  }

  return (
    <div className="editable">
      <div className="switch-row">
        <input id={id} type="checkbox" role="switch" className="switch" checked={on} onChange={(e) => toggle(e.target.checked)} aria-describedby={`${id}-x`} />
        <label htmlFor={id} className="field-label">
          {t('edit.switch')}
        </label>
      </div>
      <p id={`${id}-x`} className="field-hint">
        {t('edit.explain')}
      </p>
      {on ? (
        <p className="status" data-tone="ok" role="status">
          {t('edit.soon')}
        </p>
      ) : null}
    </div>
  )
}
```
`frontend/src/generator/Generator.tsx`:
```tsx
import { useId, useMemo, useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { emptyContent, encode } from '../qr/encode'
import { scannability } from '../qr/contrast'
import { defaultDesign } from '../qr/design'
import type { DesignState } from '../qr/design'
import { QR_TYPES } from '../qr/types'
import type { ContentByType, QrType } from '../qr/types'
import { ChevronIcon } from '../components/Marks'
import { TypeChips } from './TypeChips'
import { ContentForm } from './ContentForm'
import { LatticePanel } from './LatticePanel'
import { DesignPanel } from './DesignPanel'
import { Downloads } from './Downloads'
import { EditableSwitch } from './EditableSwitch'

const allEmpty = () => Object.fromEntries(QR_TYPES.map((t) => [t, emptyContent(t)])) as unknown as ContentByType

export function Generator() {
  const { t } = useI18n()
  const [type, setType] = useState<QrType>('website')
  const [contents, setContents] = useState<ContentByType>(allEmpty)
  const [design, setDesign] = useState<DesignState>(defaultDesign)
  const [styling, setStyling] = useState(false)
  const designId = useId()

  const data = useMemo(() => encode(type, contents[type]), [type, contents])
  const scan = useMemo(() => scannability(design), [design])

  const statusText = !data
    ? t('panel.empty')
    : !scan.ok
      ? scan.reasons.includes('inverted')
        ? t('scan.inverted')
        : t('scan.lowContrast', { ratio: scan.ratio })
      : t('scan.ok', { ratio: scan.ratio })

  return (
    <section className="generator wrap" aria-labelledby="gen-title">
      <div className="gen-intro">
        <h1 id="gen-title" className="display">
          {t('home.title')}
        </h1>
        <p className="lede">{t('home.lede')}</p>
      </div>

      <div className="gen-form">
        <TypeChips value={type} onChange={setType} />
        <ContentForm type={type} value={contents[type]} onChange={(v) => setContents((c) => ({ ...c, [type]: v }))} />
      </div>

      <div className="gen-download">
        <Downloads data={data} design={design} name={`scanvas-${type}`} />
      </div>

      {type === 'website' ? (
        <div className="gen-edit">
          <EditableSwitch content={contents.website} design={design} />
        </div>
      ) : null}

      <div className="gen-panel">
        <LatticePanel data={data} design={design} />
        <p className="status gen-status" data-tone={!data ? undefined : scan.ok ? 'ok' : 'warn'} aria-live="polite">
          <span>{statusText}</span>
        </p>
        <div className="gen-design">
        <button
          type="button"
          className="btn design-toggle"
          aria-expanded={styling}
          aria-controls={designId}
          onClick={() => setStyling((s) => !s)}
        >
          {styling ? t('design.close') : t('design.open')}
          <ChevronIcon open={styling} />
        </button>
        <div id={designId} hidden={!styling}>
            {styling ? <DesignPanel design={design} onChange={setDesign} /> : null}
          </div>
        </div>
      </div>
    </section>
  )
}
```

- [ ] **Step 4:** Run → PASS.

### Task 9: Auth screens

**Files:**
- Create: `frontend/src/pages/auth/AuthLayout.tsx`, `Signup.tsx`, `Login.tsx`, `Verify.tsx`, `Forgot.tsx`, `Reset.tsx`, `useAuthForm.ts`
- Test: `frontend/src/pages/auth/Signup.test.tsx`

**Interfaces:**
- Consumes: `api`, `ApiError`, `useAuth`, `useToast`, `Field`, `takeHandoff`.
- Produces: `useAuthForm(submit)`: `{ fields: Record<string,string>, pending, onSubmit }` mapping `ApiError.fields` to inline errors and every other `ApiError` to a translated toast (`errors.<CODE>` falling back to `errors.generic`).

- [ ] **Step 1: Write the failing tests** (Review Focus 5; successful signup with a pending hand-off lands on `/app`).

`frontend/src/pages/auth/Signup.test.tsx`:
```tsx
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '../../lib/auth'
import { I18nProvider } from '../../i18n/i18n'
import { ToastProvider } from '../../lib/toast'
import { __resetApiForTests } from '../../lib/api'
import { saveHandoff } from '../../lib/handoff'
import { defaultDesign } from '../../qr/design'
import Signup from './Signup'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const USER = { id: 'u1', email: 'ana@x.com', name: 'Ana', locale: 'en', role: 'user', plan: 'trial', trialEndsAt: null, emailVerified: false }

function setup(signupResponses: Response[]) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url === '/api/me' || url === '/api/auth/refresh') return json(401, { error: { code: 'UNAUTHENTICATED', message: 'Please sign in' } })
    if (url === '/api/auth/signup') return signupResponses.shift() ?? json(500, {})
    return json(404, {})
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider>
        <I18nProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/signup?next=hosted']}>
              <Routes>
                <Route path="/signup" element={<Signup />} />
                <Route path="/app" element={<p>DASHBOARD</p>} />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </I18nProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
  return fetchMock
}

async function fill() {
  await userEvent.type(screen.getByLabelText('Your name'), 'Ana')
  await userEvent.type(screen.getByLabelText('Email'), 'ana@x')
  await userEvent.type(screen.getByLabelText('Password'), 'short')
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
}

describe('Signup', () => {
  beforeEach(() => __resetApiForTests())
  afterEach(() => vi.unstubAllGlobals())

  it('shows server field errors next to the matching inputs, announced, without a toast', async () => {
    setup([
      json(400, {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Invalid input',
          fields: { email: 'Enter a valid email address', password: 'Password must be at least 8 characters' },
        },
      }),
    ])
    await fill()
    const email = screen.getByLabelText('Email')
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'))
    expect(email).toHaveAccessibleDescription(/Enter a valid email address\./)
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(/Use 8 to 128 characters\./)
    expect(screen.getByLabelText('Your name')).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByRole('alert')).toBeNull()
    await waitFor(() => expect(email).toHaveFocus())
  })

  it('shows a non-field error such as EMAIL_TAKEN as a toast', async () => {
    setup([json(409, { error: { code: 'EMAIL_TAKEN', message: 'This email is already registered' } })])
    await fill()
    expect(await screen.findByRole('alert')).toHaveTextContent('This email is already registered. Sign in instead.')
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid')
  })

  it('keeps the generator hand-off and lands on the dashboard after signing up', async () => {
    saveHandoff({ type: 'website', content: { url: 'yourshop.com' }, design: defaultDesign })
    const fetchMock = setup([json(201, { user: USER })])
    expect(screen.getByText('Your code is saved for after you sign up.')).toBeInTheDocument()
    await fill()
    expect(await screen.findByText('DASHBOARD')).toBeInTheDocument()
    const call = fetchMock.mock.calls.find(([u]) => u === '/api/auth/signup') as unknown as [string, RequestInit]
    expect(JSON.parse(String(call[1].body))).toEqual({ name: 'Ana', email: 'ana@x', password: 'short', locale: 'en' })
    expect(sessionStorage.getItem('sv.handoff')).not.toBeNull()
  })
})
```

- [ ] **Step 2:** Run → FAIL. **Step 3: Implement.**

`frontend/src/pages/auth/useAuthForm.ts`:
```ts
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../lib/api'
import { useI18n } from '../../i18n/i18n'
import { useToast } from '../../lib/toast'
import { errorMessage, fieldMessages } from '../../lib/errors'

/**
 * Shared submit handling for the account screens: server field errors go next to their inputs
 * (and focus moves to the first one); every other error becomes a translated toast.
 */
export function useAuthForm(submit: (values: Record<string, string>) => Promise<void>) {
  const { t, has } = useI18n()
  const toast = useToast()
  const [fields, setFields] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)

  const onSubmit = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      if (pending) return
      const form = e.currentTarget
      const values = Object.fromEntries(Array.from(new FormData(form).entries()).map(([k, v]) => [k, String(v)]))
      setFields({})
      setPending(true)
      try {
        await submit(values)
      } catch (err) {
        const apiErr = err instanceof ApiError ? err : null
        if (apiErr?.fields && Object.keys(apiErr.fields).length) {
          const msgs = fieldMessages(apiErr, t, has)
          setFields(msgs)
          const first = Object.keys(msgs).find((name) => form.elements.namedItem(name))
          if (first) requestAnimationFrame(() => (form.elements.namedItem(first) as HTMLElement | null)?.focus())
        } else {
          toast.show(errorMessage(apiErr, t, has), 'error')
        }
      } finally {
        setPending(false)
      }
    },
    [pending, submit, t, has, toast],
  )

  return { fields, pending, onSubmit }
}
```
`frontend/src/pages/auth/AuthLayout.tsx`:
```tsx
import type { ReactNode } from 'react'

/** A single, narrow, ruled column. The account screens have one job each and no ornament. */
export function AuthLayout({ title, lede, children, footer }: { title: string; lede?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="auth wrap">
      <div className="auth-col">
        <h1 className="h2">{title}</h1>
        {lede ? <p className="lede auth-lede">{lede}</p> : null}
        <div className="auth-body">{children}</div>
        {footer ? <div className="auth-foot">{footer}</div> : null}
      </div>
    </section>
  )
}
```
`frontend/src/pages/auth/Signup.tsx`:
```tsx
import { Link, useNavigate } from 'react-router'
import { TextField } from '../../components/Field'
import { useI18n } from '../../i18n/i18n'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { PublicUser } from '../../lib/auth'
import { peekHandoff } from '../../lib/handoff'
import { AuthLayout } from './AuthLayout'
import { useAuthForm } from './useAuthForm'

export default function Signup() {
  const { t, locale } = useI18n()
  const { setUser } = useAuth()
  const navigate = useNavigate()
  const handoff = peekHandoff()

  const { fields, pending, onSubmit } = useAuthForm(async (v) => {
    const res = await api<{ user: PublicUser }>('/auth/signup', {
      method: 'POST',
      body: { name: v.name, email: v.email, password: v.password, locale },
    })
    setUser(res.user)
    navigate('/app')
  })

  return (
    <AuthLayout
      title={t('auth.signupTitle')}
      lede={t('auth.signupLede')}
      footer={
        <p>
          {t('auth.haveAccount')} <Link to="/login">{t('auth.toLogin')}</Link>
        </p>
      }
    >
      {handoff ? (
        <p className="status" data-tone="ok">
          <span>{t('edit.saved')}</span>
        </p>
      ) : null}
      <form className="form-stack" noValidate onSubmit={onSubmit}>
        <TextField label={t('auth.name')} name="name" autoComplete="name" required error={fields.name} />
        <TextField label={t('auth.email')} name="email" type="email" dir="ltr" autoComplete="email" required error={fields.email} />
        <TextField
          label={t('auth.password')}
          name="password"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          required
          hint={t('auth.passwordHint')}
          error={fields.password}
        />
        <button type="submit" className="btn btn-primary btn-lg" aria-disabled={pending}>
          {pending ? t('auth.working') : t('auth.signupSubmit')}
        </button>
      </form>
    </AuthLayout>
  )
}
```
`frontend/src/pages/auth/Login.tsx`:
```tsx
import { Link, useNavigate } from 'react-router'
import { TextField } from '../../components/Field'
import { useI18n } from '../../i18n/i18n'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { PublicUser } from '../../lib/auth'
import { AuthLayout } from './AuthLayout'
import { useAuthForm } from './useAuthForm'

export default function Login() {
  const { t } = useI18n()
  const { setUser } = useAuth()
  const navigate = useNavigate()

  const { fields, pending, onSubmit } = useAuthForm(async (v) => {
    const res = await api<{ user: PublicUser }>('/auth/login', { method: 'POST', body: { email: v.email, password: v.password } })
    setUser(res.user)
    navigate('/app')
  })

  return (
    <AuthLayout
      title={t('auth.loginTitle')}
      lede={t('auth.loginLede')}
      footer={
        <p>
          {t('auth.noAccount')} <Link to="/signup">{t('auth.toSignup')}</Link>
        </p>
      }
    >
      <form className="form-stack" noValidate onSubmit={onSubmit}>
        <TextField label={t('auth.email')} name="email" type="email" dir="ltr" autoComplete="email" required error={fields.email} />
        <TextField
          label={t('auth.password')}
          name="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          required
          error={fields.password}
        />
        <button type="submit" className="btn btn-primary btn-lg" aria-disabled={pending}>
          {pending ? t('auth.working') : t('auth.loginSubmit')}
        </button>
        <Link to="/forgot" className="auth-aside">
          {t('auth.forgotLink')}
        </Link>
      </form>
    </AuthLayout>
  )
}
```
`frontend/src/pages/auth/Verify.tsx`:
```tsx
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useI18n } from '../../i18n/i18n'
import { api, ApiError } from '../../lib/api'
import { useQueryClient } from '@tanstack/react-query'
import { ME_KEY, useAuth } from '../../lib/auth'
import type { PublicUser } from '../../lib/auth'
import { errorMessage } from '../../lib/errors'
import { AuthLayout } from './AuthLayout'

type State = 'working' | 'ok' | 'invalid' | 'missing' | 'error'

export default function Verify() {
  const { t, has } = useI18n()
  const { user } = useAuth()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const token = params.get('token')
  const [state, setState] = useState<State>(token ? 'working' : 'missing')
  const [message, setMessage] = useState('')
  // A verification token is single use: post it once, even under StrictMode's double effects.
  const sent = useRef(false)

  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true
    api<{ user: PublicUser }>('/auth/verify-email', { method: 'POST', body: { token } })
      .then(() => {
        // the session (if any) now belongs to a verified user: fetch it fresh
        void qc.invalidateQueries({ queryKey: ME_KEY })
        setState('ok')
      })
      .catch((err) => {
        const e = err instanceof ApiError ? err : null
        if (e?.code === 'INVALID_TOKEN' || e?.code === 'VALIDATION_FAILED') setState('invalid')
        else {
          setMessage(errorMessage(e, t, has))
          setState('error')
        }
      })
  }, [token, qc, t, has])

  const text =
    state === 'working'
      ? t('auth.working')
      : state === 'ok'
        ? t('auth.verifyOk')
        : state === 'invalid'
          ? t('auth.verifyInvalid')
          : state === 'missing'
            ? t('auth.linkMissing')
            : message

  return (
    <AuthLayout title={t('auth.verifyTitle')}>
      <p className="status" data-tone={state === 'ok' ? 'ok' : state === 'working' ? undefined : 'warn'} role="status">
        <span>{text}</span>
      </p>
      {state !== 'working' ? (
        <Link to={state === 'ok' ? (user ? '/app' : '/login') : '/login'} className="btn btn-primary btn-lg">
          {state === 'ok' ? t('auth.continue') : t('auth.toLogin')}
        </Link>
      ) : null}
    </AuthLayout>
  )
}
```
`frontend/src/pages/auth/Forgot.tsx`:
```tsx
import { useState } from 'react'
import { Link } from 'react-router'
import { TextField } from '../../components/Field'
import { useI18n } from '../../i18n/i18n'
import { api } from '../../lib/api'
import { AuthLayout } from './AuthLayout'
import { useAuthForm } from './useAuthForm'

export default function Forgot() {
  const { t } = useI18n()
  const [sentTo, setSentTo] = useState<string | null>(null)

  const { fields, pending, onSubmit } = useAuthForm(async (v) => {
    await api('/auth/forgot-password', { method: 'POST', body: { email: v.email } })
    setSentTo(v.email.trim())
  })

  return (
    <AuthLayout
      title={t('auth.forgotTitle')}
      lede={sentTo ? undefined : t('auth.forgotLede')}
      footer={
        <p>
          <Link to="/login">{t('auth.toLogin')}</Link>
        </p>
      }
    >
      {sentTo ? (
        <p className="status" data-tone="ok" role="status">
          <span>{t('auth.forgotSent', { email: sentTo })}</span>
        </p>
      ) : (
        <form className="form-stack" noValidate onSubmit={onSubmit}>
          <TextField label={t('auth.email')} name="email" type="email" dir="ltr" autoComplete="email" required error={fields.email} />
          <button type="submit" className="btn btn-primary btn-lg" aria-disabled={pending}>
            {pending ? t('auth.working') : t('auth.forgotSubmit')}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
```
`frontend/src/pages/auth/Reset.tsx`:
```tsx
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { TextField } from '../../components/Field'
import { useI18n } from '../../i18n/i18n'
import { api } from '../../lib/api'
import { AuthLayout } from './AuthLayout'
import { useAuthForm } from './useAuthForm'

export default function Reset() {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const token = params.get('token')
  const [done, setDone] = useState(false)

  const { fields, pending, onSubmit } = useAuthForm(async (v) => {
    await api('/auth/reset-password', { method: 'POST', body: { token, password: v.password } })
    setDone(true)
  })

  if (!token) {
    return (
      <AuthLayout title={t('auth.resetTitle')}>
        <p className="status" data-tone="warn">
          <span>{t('auth.linkMissing')}</span>
        </p>
        <Link to="/forgot" className="btn btn-primary btn-lg">
          {t('auth.forgotSubmit')}
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title={t('auth.resetTitle')}>
      {done ? (
        <>
          <p className="status" data-tone="ok" role="status">
            <span>{t('auth.resetDone')}</span>
          </p>
          <Link to="/login" className="btn btn-primary btn-lg">
            {t('auth.toLogin')}
          </Link>
        </>
      ) : (
        <form className="form-stack" noValidate onSubmit={onSubmit}>
          {fields.token ? (
            <p className="field-error" role="alert">
              {fields.token}
            </p>
          ) : null}
          <TextField
            label={t('auth.newPassword')}
            name="password"
            type="password"
            dir="ltr"
            autoComplete="new-password"
            required
            hint={t('auth.passwordHint')}
            error={fields.password}
          />
          <button type="submit" className="btn btn-primary btn-lg" aria-disabled={pending}>
            {pending ? t('auth.working') : t('auth.resetSubmit')}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
```

- [ ] **Step 4:** Run → PASS.

### Task 10: Home sections and visual verification

**Files:**
- Create: `frontend/src/pages/Home.tsx`, `frontend/src/pages/HostedSection.tsx`, `frontend/src/pages/PlansSection.tsx`

**Interfaces:**
- Consumes: `<Generator/>`, `useI18n`.
- The payment example is a static illustration in a phone outline, visibly labelled "Sample page" with a placeholder shop ("Your shop name") and masked details (`name@instapay`, `010 •••• ••••`). The Taweena content is not used until the owner's agreement is recorded.

- [ ] **Step 1: Implement.**

`frontend/src/pages/Home.tsx`:
```tsx
import { Generator } from '../generator/Generator'
import { HostedSection } from './HostedSection'
import { PlansSection } from './PlansSection'

export default function Home() {
  return (
    <>
      <Generator />
      <HostedSection />
      <PlansSection />
    </>
  )
}
```
`frontend/src/pages/HostedSection.tsx`:
```tsx
import { Link } from 'react-router'
import { useI18n } from '../i18n/i18n'
import type { MessageKey } from '../i18n/i18n'
import { ArrowIcon } from '../components/Marks'

const KINDS: { title: MessageKey; body: MessageKey }[] = [
  { title: 'hosted.payment', body: 'hosted.paymentBody' },
  { title: 'hosted.card', body: 'hosted.cardBody' },
  { title: 'hosted.portfolio', body: 'hosted.portfolioBody' },
  { title: 'hosted.pdf', body: 'hosted.pdfBody' },
  { title: 'hosted.app', body: 'hosted.appBody' },
  { title: 'hosted.website', body: 'hosted.websiteBody' },
]

/** An illustration of a hosted payment page. Placeholder content only, labelled as a sample. */
function SamplePaymentPage() {
  const { t } = useI18n()
  return (
    <figure className="sample">
      <p className="sample-tag">{t('sample.label')}</p>
      <div className="phone" inert aria-hidden="true">
        <div className="hp-head">
          <span className="hp-logo">
            {[1, 1, 1, 1, 0, 0, 1, 0, 1].map((on, i) => (on ? <i key={i} /> : <span key={i} />))}
          </span>
          <p className="hp-shop">{t('sample.shop')}</p>
        </div>
        <div className="hp-body">
          <p className="hp-label">{t('sample.payWith')}</p>
          <div className="hp-row">
            <div>
              <p className="hp-name">{t('sample.instapay')}</p>
              <p className="hp-value" dir="ltr">
                name@instapay
              </p>
            </div>
            <span className="hp-btn">{t('sample.copy')}</span>
          </div>
          <div className="hp-row">
            <div>
              <p className="hp-name">{t('sample.wallet')}</p>
              <p className="hp-value num" dir="ltr">
                010 •••• ••••
              </p>
            </div>
            <span className="hp-btn">{t('sample.copy')}</span>
          </div>
          <p className="hp-label">{t('sample.branches')}</p>
          <div className="hp-row">
            <p className="hp-name">{t('sample.branch1')}</p>
            <span className="hp-btn hp-btn-quiet">{t('sample.map')}</span>
          </div>
          <div className="hp-row">
            <p className="hp-name">{t('sample.branch2')}</p>
            <span className="hp-btn hp-btn-quiet">{t('sample.map')}</span>
          </div>
        </div>
      </div>
      <figcaption className="field-hint sample-caption">{t('sample.caption')}</figcaption>
    </figure>
  )
}

export function HostedSection() {
  const { t } = useI18n()
  return (
    <section className="hosted" aria-labelledby="hosted-title">
      <div className="wrap hosted-grid">
        <div className="hosted-copy">
          <h2 id="hosted-title" className="h2">
            {t('hosted.title')}
          </h2>
          <p className="lede">{t('hosted.lede')}</p>
          <dl className="kinds">
            {KINDS.map((k) => (
              <div key={k.title} className="kind">
                <dt className="h3">{t(k.title)}</dt>
                <dd className="muted">{t(k.body)}</dd>
              </div>
            ))}
          </dl>
          <Link to="/signup" className="btn btn-lg">
            {t('hosted.cta')}
            <ArrowIcon />
          </Link>
        </div>
        <SamplePaymentPage />
      </div>
    </section>
  )
}
```
`frontend/src/pages/PlansSection.tsx`:
```tsx
import { Link } from 'react-router'
import { useI18n } from '../i18n/i18n'
import type { MessageKey } from '../i18n/i18n'

const PLANS: { title: MessageKey; body: MessageKey }[] = [
  { title: 'plans.free', body: 'plans.freeBody' },
  { title: 'plans.trial', body: 'plans.trialBody' },
  { title: 'plans.after', body: 'plans.afterBody' },
]

export function PlansSection() {
  const { t } = useI18n()
  return (
    <section className="plans" aria-labelledby="plans-title">
      <div className="wrap">
        <h2 id="plans-title" className="h2">
          {t('plans.title')}
        </h2>
        <div className="plans-row">
          {PLANS.map((p) => (
            <div key={p.title} className="plan">
              <h3 className="h3">{t(p.title)}</h3>
              <p className="muted">{t(p.body)}</p>
            </div>
          ))}
        </div>
        <Link to="/signup" className="btn btn-primary btn-lg">
          {t('plans.cta')}
        </Link>
      </div>
    </section>
  )
}
```

- [ ] **Step 2:** `npm run build && npm run preview`; capture Edge headless screenshots at 1440×900 and 500×1000 (Edge's minimum window width) plus 390 via `--force-device-scale-factor`, English and Arabic (`?lang=ar` honoured by `initialLocale`), into `.impeccable/review/`.
- [ ] **Step 3:** Run `impeccable detect --json frontend/src`; fix mechanical findings. At most two inspection rounds.

## Spec coverage for this plan

| Spec | Task |
|---|---|
| §3 static types and encodings | 5, 8 |
| §3 "Make it editable and trackable" | 4 (hand-off), 8, 9 |
| §4 frontend routes `/ /login /signup /verify /reset` (+ `/forgot`, `/app` placeholder) | 4, 9 |
| §7 designer options, logo rules, frame + CTA, scannability, downloads | 6, 7, 8 |
| §9 refresh rotation and reuse (client side) | 2 |
| §10 ar/en, RTL, stored locale | 3 |
| §11 error format, field errors, toasts | 2, 9 |
| Saved styles, PLAN_LOCKED banner, dashboard | Plan 4 |
