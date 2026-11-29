---
version: 1
slug: "frontend-src-pages-home-tsx"
primary_target: "frontend/src/pages/Home.tsx"
related_targets: []
---

# Surface brief: Generator home (`/`)

Scope: the public home page, which is also the free QR generator. Visitor mode: Persuade, with a working Operate core (the generator).
Audience: small-business owners and staff (Egypt and the region), mostly on phones, often non-designers. Job: make a good-looking, scannable code for their counter in one sitting, then discover hosted pages (payment page, business card, portfolio, PDF, app store) and sign up.
Action: type content → see the code live → download free (PNG/SVG/PDF). Secondary: "Make it editable and trackable" → sign up.
Proof: the live generator itself; a real example payment page (Taweena, with the owner's agreement; otherwise label it synthetic). No invented customers, counts or testimonials.
Constraints: English default, full Arabic RTL; WCAG 2.2 AA; the QR preview must always stay scannable (contrast and logo checks visible).

## Direction contract

THESIS: A QR code is a lattice you look through. The square on the counter is the screen, and the page behind it is the room. Refuses the category default of a white form-left, preview-right card with feature tiles below.

OWN-WORLD: Turned-walnut lattice (#2b1d14) and honey light (#c8873a) on bone (#f1e3c6). Exactly one glaze per surface: cobalt (#1f4e8c) on the generator, turquoise (#2f8f83) on hosted pages. No gradients, no grey midtones, no soft drop shadows. One-device-pixel rules; focus and state drawn as marks (brackets, filled cells), not glows. Plain modern bilingual type; the lattice is the only ornament, and it always does a job.

STORY: The visitor sees their own link become a code in the first seconds, believes it is free and will keep working, downloads it, then learns a code can open a page (payment, card, portfolio) and signs up to make one.

FIRST VIEWPORT: Left, about 40%: a one-line headline, the type chips as glazed tiles, one large input, and a primary "Download free" button. Right, about 60%: a big lattice panel, unlit until the first keystroke, whose cells resolve module by module into the live QR code. Honey light falls through it as a soft patterned shadow. The style controls are one tap away beneath the panel.

FORM: Mashrabiya Lattice, candidate 7 of 7 (Cairene turned-wood screens and glazed tiles), raised with: empty state as invitation (drum machine step row); total palette commitment (cabaret bill); one-pixel ruling with states as marks (centre-rail setting); banded labels on saved codes (brine calendar); honest shop verbs (ink basin). seed:2ee03760deb97314

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
