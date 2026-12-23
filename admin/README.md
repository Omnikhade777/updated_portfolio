# Admin dashboard (React + TypeScript + Vite)

A separate app that talks to the CMS API with the server-side session cookie and CSRF token. Nothing here is secret: all authorization is enforced by the API (`/api/admin/*` requires a valid session and CSRF header). Hiding a route in this app is only convenience.

```bash
cd admin
cp .env.example .env     # VITE_API_URL, VITE_SITE_URL
npm install
npm run dev              # http://localhost:5174
npm run build            # static files in dist/
```

Add the dashboard origin to `CORS_ORIGINS` in `server/.env`, for example `http://localhost:5173,http://localhost:5174`. Log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from the seed.

## What you can edit
| Area | How it behaves |
| --- | --- |
| Page content (profile, hero, about, contact) | Draft, Publish, Discard draft, Unpublish, version history |
| Sections | Order, title, menu label, menu visibility, show/hide |
| Experience, case studies, projects, skills, categories, education, achievements, services, process, testimonials, social links | Create, edit, duplicate, reorder, draft/published, hide, delete, version history. Experiences, case studies and projects have a **Confidential** switch |
| Settings | Website, SEO, navigation, footer, announcement bar, availability, WhatsApp (visibility, number, text, destination, floating), resume labels, contact form wording and inquiry types, feature switches, notification email |
| Media library | Upload, search, alt text, replace in place, usage list, delete |
| Resume | Private PDF upload, replace, remove, visibility |
| Messages | Search, unread filter, bulk actions, resend notification email |
| Activity | Resume downloads, contact submissions, GitHub / LinkedIn / email clicks (counts per day only) |
| Account | Change password (signs out other devices) |

Rich text fields accept plain text plus a small set of HTML tags; the server sanitizes everything on save.

## Deploying
Serve `dist/` from any static host on its own origin. For cookies across sites set `COOKIE_SAMESITE=none` (HTTPS only) on the API, or put the API and dashboard on subdomains of one domain and set `COOKIE_DOMAIN`. Keep the dashboard origin in `CORS_ORIGINS`.
