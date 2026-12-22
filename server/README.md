# Om Nikhade portfolio: CMS backend

Express + TypeScript + PostgreSQL (Prisma). The database is the single source of truth for every editable part of the
site. The public React site only renders `GET /api/public/portfolio`; the admin dashboard only calls `/api/admin/*`.

## Quick start

```bash
cd server
cp .env.example .env            # fill DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD (12+ chars), CORS_ORIGINS
npm install
npx prisma migrate deploy       # applies prisma/migrations/*_init
npm run db:seed                 # creates the admin account + Om's initial content (safe to re-run)
npm run dev                     # http://localhost:4000
npm test                        # needs a PostgreSQL test DB: TEST_DATABASE_URL=postgresql://...
```

Seeding never overwrites edited content. `npm run db:seed -- --reset-password` resets the admin password from `.env`.

## What is configurable without code

| Area | Where | Notes |
|---|---|---|
| Profile, Hero, About, Contact info | `/api/admin/blocks/:key` | real **draft → preview → publish**, revision history |
| Projects, Case studies, Experience, Skills (+categories), Education, Achievements, Services, Process steps, Testimonials, Social links | `/api/admin/<collection>` | CRUD, publish/unpublish, hide, reorder, duplicate, revisions |
| Section visibility, order, titles, nav labels | `/api/admin/sections` | hidden sections contribute no content |
| Site, SEO, navigation, footer, announcement, availability, **WhatsApp**, resume, contact form, feature switches, email notifications | `/api/admin/settings/:key` | validated by a registry (`src/modules/settings/registry.ts`) |
| Files | `/api/admin/media`, `/api/admin/resume` | images re-encoded, variants generated, replace keeps the id |
| Messages | `/api/admin/messages` | read/unread, search, filter, bulk, resend email |
| Analytics | `/api/admin/analytics` | resume downloads, contact submissions, GitHub/LinkedIn/email clicks only |

WhatsApp is fully dynamic: `enabled`, `number`, `defaultMessage`, `buttonText`, `floating` + position, `showInHero`,
`showInContact`, and `destination` (`whatsapp` | `contact-form` | `custom` + `customUrl`). The public payload contains a
ready-made `whatsapp.url`, so the frontend has nothing to hardcode.

To add a new switch/setting: add an entry to `SETTINGS` in the registry. It appears in the admin API and, if `public: true`,
in the public payload.

## Public API (no auth)

- `GET /api/public/portfolio` single payload, ETag + short cache; `GET /api/public/version` cheap change check
- `GET /api/public/projects`, `/projects/:slug`, `/case-studies/:slug`
- `GET /api/public/resume/download` (counted), `/resume/preview` (not counted)
- `POST /api/public/contact` `{name,email,subject,inquiryType,message}` (honeypot field `website` must stay empty)
- `POST /api/public/track` `{event: "github"|"linkedin"|"email"}`
- `GET /media/*`, `/sitemap.xml`, `/robots.txt`, `/health`

Only `PUBLISHED` + visible items are returned. Items marked **confidential** have repo/demo/video URLs, cover images and
galleries stripped server-side and show their `confidentialNote` instead. The private resume file has no public URL.

## Admin API (`/api/admin`)

Every route except `POST /auth/login` and `/auth/logout` requires a valid server-side session cookie. Every write also
requires the `X-CSRF-Token` header (returned by login and `GET /auth/me`) and an allowed `Origin`.
Lists take `page`, `pageSize`, `q` and field filters. Updates are `PUT` with partial bodies.

Common collection endpoints: `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id` (`?force=true` for non-empty skill
categories), `POST /:id/duplicate`, `POST /:id/publish`, `POST /:id/unpublish`, `PATCH /:id/visibility`, `PUT /reorder {ids}`.
Collections: `projects`, `case-studies`, `experiences`, `skill-categories`, `skills`, `education`, `achievements`,
`services`, `process-steps`, `testimonials`, `social-links`.

Other: `GET /dashboard`, `GET /preview/portfolio` (drafts included), `GET /revisions?entityType&entityId`,
`POST /revisions/:id/restore`, `GET /media/:id/usage`, `POST /media/:id/replace`.

Destructive-action confirmation is the dashboard's job (UI dialog). The API additionally refuses to delete a category with
skills or a media file that is in use unless `force=true`.

## Security summary

Argon2id password hashing; one admin, no registration; opaque 256-bit session token stored hashed server-side, HTTP-only +
SameSite (Secure in production); CSRF token + Origin check on writes; login limit 5/15 min per IP plus account lockout
after 10 failures; contact 5/h, track 60/min; Zod validation everywhere; rich text sanitized, `javascript:` links rejected;
uploads validated by magic bytes (not extension), size-limited, images re-encoded (EXIF stripped), SVG with active content
rejected and served under a sandbox CSP; helmet; CORS allow-list; no stack traces in production; secrets only in env.
Analytics stores event type + day only (no IP, UA, referrer, visitor id).

## Behaviour worth knowing

- **Settings and sections save live** (no draft step) but every change is versioned and restorable. Content blocks and
  collection items have draft/publish.
- Revision restore of a block puts the old version in the *draft*; publish to make it live.
- Contact notification goes to `notifications.toEmail` → `MAIL_TO` → the contact block email. If SMTP is not configured or
  fails, the message is still saved and flagged (`SKIPPED`/`FAILED`) with a resend button.
- The in-memory cache is cleared on every admin write and expires after 60 s, so a multi-instance deployment converges
  within a minute. Set `REVALIDATE_WEBHOOK_URL` to be notified after each change (for SSG/ISR frontends).
- WhatsApp number was provided without a country code; the seed assumes **+91** (`919322422586`). Change it in Settings.
- SurplusLink, Naukari.com, Thinkory and Manomitra AI are seeded as **empty DRAFT placeholders** (names only), so nothing
  half-empty shows publicly until you fill them in and publish.
- Sitemap lists `/`, `/projects/:slug`, `/case-studies/:slug`; the frontend should use those routes.

## Storage

`STORAGE_DRIVER=local` (default, dev) writes to `UPLOAD_DIR`. `STORAGE_DRIVER=s3` works with AWS S3, Cloudflare R2,
Backblaze B2 or MinIO (see `.env.example`). Production on ephemeral hosts should use `s3`.

## Project layout

```
prisma/schema.prisma, migrations/, seed.ts
src/app.ts, server.ts, config/env.ts
src/middleware/  auth (session, CSRF), rate-limit, error
src/modules/     auth, blocks, collections, settings, sections, media, resume, contact, analytics, revisions, public, admin
src/storage/     local + s3 providers
test/            integration tests (real PostgreSQL)
```
