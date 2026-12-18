# Auctus CMS

Content management for [auctus.id](https://auctus.id), built on [Payload 3](https://payloadcms.com) (Next.js).
Editors manage case studies and journal articles here; contact form messages from the website land here as leads.

> **Status: working local demo, not production-ready yet.** See [Before production](#before-production).

## What is in it

| Area | Admin menu | Who can use it |
| --- | --- | --- |
| Case studies ("Our Archive"), industries | Konten | Super Admin, Admin |
| Journal articles, categories (drafts, scheduled publish) | Konten | Super Admin, Admin |
| Images (focal point, resized copies) | Konten | Super Admin, Admin |
| Leads from the contact form | Kotak masuk | Super Admin, Admin, Sales (Sales: read + status/notes only) |
| Users and roles | Pengaturan | Super Admin only |

The admin opens on a dashboard (`src/components/admin/Dashboard.tsx`): new leads, drafts, scheduled publishes and
recent articles; Sales only see leads. Login page, side menu and colours are Auctus-branded
(`src/components/admin/`, `src/app/(payload)/custom.scss`).

**Live Preview:** the article and case study editors have a *Live Preview* button that shows the real website page
next to the form and updates while typing, before anything is saved. The website page (`?preview=1`) sends the
unsaved form data to `POST /api/site-content/preview` (editors only, nothing is stored) and renders the answer.

Permissions are enforced on the server (`src/access.ts` and each collection), not only hidden in the UI.

Repo layout: [dchfrnldy/AuctusOfficialWebsite](https://github.com/dchfrnldy/AuctusOfficialWebsite) holds both apps on separate branches.
`main` is the public website (Vite + React, edited in Figma Make); this branch, `CMS`, is the CMS only.
The website needs one build setting to reach the CMS: `VITE_CMS_URL=https://cms.auctus.id`.

## How content reaches the website

The website reads content live from this CMS; it is never rebuilt for a content change.

1. An editor clicks **Publish** (or a scheduled publish time passes).
2. On page load the website calls `GET /api/site-content` (`src/endpoints/siteContent.ts`). It returns every
   *published* case study and article in the shape the site uses (`src/site/siteContent.ts`), with image URLs
   pointing at this CMS (`/api/media/file/...`). Article bodies are converted to HTML here, with links and embeds
   allow-listed (`src/site/articleHtml.ts`).
3. The answer is cached in memory and dropped on every save or delete, so a publish shows up on the next page load.

If the CMS is down, the website still loads, but Archive and Journal show a "couldn't load" message.

**For the website team:** each case study has `onHome` (true/false), set by the "Tampil di carousel Home"
checkbox. The Home carousel should show only `cases.filter((c) => c.onHome)`, in the order given; Archive
shows them all. Until the website does this, every published case study appears in the carousel.

Drafts never reach the website. Website calls `POST /api/contact` for the contact form (`src/endpoints/contact.ts`):
input validation, a honeypot field for bots, and a limit of 5 messages per 10 minutes per visitor IP.

## Run locally

Needs Node 22.23+ (or 24 / 26) and npm.

```bash
cp .env.example .env      # then fill in PAYLOAD_SECRET and SEED_PASSWORD
npm install
npm run dev               # http://localhost:3000/admin
```

Demo data (optional): with the website repo cloned next to this one as `../website`,

```bash
npm run seed
```

creates three demo users (`superadmin@auctus.test`, `admin@auctus.test`, `sales@auctus.test`, password = `SEED_PASSWORD`)
and copies the current case studies and journal posts from the website's `data.ts` (as committed on `HEAD`).
**Never run the seed on production.**

Tests (use a throwaway database, safe to run anytime):

```bash
npm run test:int
```

## Environment variables

| Name | Example | What it does |
| --- | --- | --- |
| `DATABASE_URL` | `file:./cms.db` | SQLite file for the demo. Production: Postgres (see below). |
| `PAYLOAD_SECRET` | long random string | Signs logins. Generate with `openssl rand -hex 32`. Never commit. |
| `CMS_URL` | `https://cms.auctus.id` | Public address of this CMS. Saves from the admin are rejected if this is wrong. |
| `SITE_URL` | `https://auctus.id` | Website allowed to call the API (CORS) and use cookies (CSRF). |
| `SEED_PASSWORD` | | Password for demo users made by `npm run seed`. Local only. |

The website needs one setting at build time: `VITE_CMS_URL=https://cms.auctus.id`.

## Before production

These are known gaps, not bugs. Decisions for the deploy team:

1. **Database:** switch `@payloadcms/db-sqlite` to `@payloadcms/db-postgres` in `src/payload.config.ts`, and set up daily backups.
2. **The CMS is now part of the live website:** if it is down, Archive and Journal are empty. Monitor it and restart it
   automatically (systemd / pm2 / Docker restart policy). A CDN in front of `/api/site-content` and `/api/media` is optional.
3. **Uploaded images:** stored on local disk in `media/` (ignored by git). Needs a persistent volume and backups,
   or an S3-compatible storage plugin.
4. **Reverse proxy is required:** the contact rate limit trusts the *last* `X-Forwarded-For` entry, which only your own proxy
   (nginx / LiteSpeed) should set. Without a proxy all visitors share one limit.
5. **One app process:** the rate limit, the content cache and the scheduled-publish runner (checks every minute,
   `jobs.autoRun` in the config) live in memory per process. Running several instances needs a shared store and a single job runner.
6. **Live Preview in production:** auctus.id must allow being shown in a frame by cms.auctus.id (no `X-Frame-Options: DENY`,
   or `Content-Security-Policy: frame-ancestors https://cms.auctus.id`). Both must be on the same parent domain so the
   editor's login cookie reaches the preview request.
7. **Email:** new leads are only logged (`src/endpoints/contact.ts`). Add a Payload email adapter (SMTP / Resend) and send to the sales inbox.
8. **HTTPS** for both the CMS and the website; set `CMS_URL` / `SITE_URL` to the `https://` addresses.
9. The website still has dummy journal content and 5 case studies without a year; real content goes in through the CMS.

`Dockerfile` is the Payload template's; it needs `output: 'standalone'` in `next.config.ts` before use.

## Project layout

```
src/
  payload.config.ts      collections, CORS/CSRF, scheduled jobs, admin branding
  access.ts              roles: super-admin, admin, sales
  collections/           CaseStudies, Industries, Posts, Categories, Media, Leads, Users
  endpoints/             contact form, site content (public), live preview (editors)
  site/                  website content builder + cache, article HTML, helpers
  components/admin/      dashboard, login panel, menu link, logo
  seed.ts                demo data import
tests/int/               access and contact form tests
```
