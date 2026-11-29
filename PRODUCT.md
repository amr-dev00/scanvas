# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: small businesses in Egypt and the wider region (shops, restaurants, cafés, clinics, freelancers), with Taweena Fishing, a fishing-tackle shop with two branches, as the reference customer. The owner or a staff member sets up a code once, prints it, and puts it at the counter, on a table, a flyer or packaging. They are not designers and often work on a phone.

Secondary: the people who scan those codes. They are customers standing at a counter or table, on a phone, often on mobile data, who want to pay, save a contact, open a menu or PDF, or find the branch, in seconds.

## Product Purpose

Scanvas makes good-looking QR codes and the small mobile pages behind them: payment pages, digital business cards, portfolios, PDF and app-store links, and editable website links. Anyone can design and download a static code for free without an account. Signing up adds hosted, editable, trackable codes.

Success means a business can go from nothing to a printed code that customers scan and use in one short session, and that the code keeps working.

## Positioning

Against qr-code-generator.com and similar tools:
- Design is free: logo, colours, shapes, frames and PNG/SVG/PDF downloads on every plan. Competitors paywall logos and limit formats.
- Pages behind a code keep working when a trial ends. Only editing locks; printed codes never break.
- Page types built for regional small businesses: a payment page (InstaPay, mobile wallets, bank details, branches with maps), plus a portfolio page.
- Arabic and English throughout, with real right-to-left support.

## Operating Context

- Codes are printed and live for months at physical points of sale, so a scan must always resolve and load fast on mobile data.
- Hosted pages are server-rendered, lightweight HTML. The dashboard and designer are a React app.
- Payment pages only show payment details (InstaPay link and address, wallet numbers, bank account, cash note). Scanvas never processes payments.
- Upgrades are manual in phase 1: the owner contacts Scanvas (WhatsApp or email) and an admin marks the account paid.

## Capabilities and Constraints

- Static types: website, text, WiFi, email, SMS, WhatsApp, location. Free, no account, encoded directly.
- Hosted types: dynamic website (redirect), PDF, app store, business card (vCard), portfolio, payment page. Short links at `/s/<slug>`. Need an account.
- Plans: 14-day trial (10 hosted codes) → paid (unlimited) or expired (pages stay live, editing locked). Paid users can hide the "Made with Scanvas" footer.
- Admin area for the owner of Scanvas: users, activity timeline, plan changes, abuse reports.
- Phase 1 excludes online billing, detailed analytics, teams, API and custom domains.
- Undecided: final domain, upgrade price, privacy policy and terms content.

## Brand Commitments

- Name: Scanvas ("scan" + "canvas"). No logo, colours or typography exist yet; the identity is created from scratch.
- Language: English is the default. Arabic is a full peer: complete translations and right-to-left layout, selectable everywhere, and auto-selected for hosted pages when the visitor's browser asks for Arabic.

## Evidence on Hand

- Reference customer content: the Taweena Fishing payment page (InstaPay `alaataw@instapay`, two branches in Nasr City and October with Google Maps links, Facebook and Instagram), in `../shop-payments/`. It is real content, usable as a demo with the owner's agreement.
- No testimonials, customer counts, logos or press exist. Do not invent any.

## Product Principles

1. A printed code must never break. Anything that could leave a customer at a dead end is a bug.
2. Free means free. Design and download quality never depend on the plan.
3. Fast at the counter. The scanner's page is light, legible and usable one-handed on a mid-range phone on mobile data.
4. Plain words for non-designers. Every step says what it does; no jargon like "dynamic" without explanation.
5. Two languages, equally finished. Arabic is not an afterthought.

## Accessibility & Inclusion

- WCAG 2.2 AA for the app and hosted pages. QR codes themselves get a scannability check (contrast and logo size) before download.
- Full RTL support for Arabic, including mirrored layout and correct number and phone formatting.
