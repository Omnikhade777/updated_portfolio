# Deployment guide

Three pieces: the **API** (Node + PostgreSQL), the **public site** (`web/`, static) and the **dashboard** (`admin/`, static). Any host that runs a Docker image or Node app and any static host will do. The steps below use Render for the API/database, Cloudflare R2 for files and Cloudflare Pages or Netlify/Vercel for the two static sites, but nothing is tied to them.

Free tiers sleep when idle (a first visit can take about 30 seconds) and free databases may expire. For a portfolio you want people to open quickly, use an always-on paid instance for the API.

## 0. Before you start
- A GitHub repo (this one). Choose your final domains, e.g. `omnikhade.dev` (site), `admin.omnikhade.dev` (dashboard), `api.omnikhade.dev` (API). Using subdomains of one domain is the simplest for cookies.
- A strong admin password (12+ characters) and a mailbox for contact notifications (any SMTP: Brevo, Resend SMTP, Gmail app password).

## 1. File storage (recommended: S3-compatible)
Containers have temporary disks, so uploads (photo, resume) would vanish on redeploy. Use object storage:
1. Create a bucket (Cloudflare R2, AWS S3 or Backblaze B2). Keep it **private**; the API serves public media itself and the resume stays private.
2. Create an access key limited to that bucket.
3. You will set `STORAGE_DRIVER=s3`, `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (for R2: endpoint `https://<account>.r2.cloudflarestorage.com`, region `auto`).
If you prefer local files, set `STORAGE_DRIVER=local` and attach a persistent disk at `/app/uploads`.

## 2. API + database
**Render (blueprint):** New → Blueprint → pick this repo. It reads `render.yaml`, creates PostgreSQL and the API. Fill in the prompted variables. Then:
- `API_PUBLIC_URL` = the API's public URL (custom domain once attached).
- `CORS_ORIGINS` = `https://omnikhade.dev,https://admin.omnikhade.dev` (exact origins, no trailing slash).
- `COOKIE_SAMESITE`: `lax` if site, dashboard and API share one registrable domain (subdomains), otherwise `none`. `none` requires HTTPS everywhere. If using subdomains also set `COOKIE_DOMAIN=.omnikhade.dev`.
- `TRUST_PROXY=1`.

**Any other host:** build `server/Dockerfile` and set the variables from `server/.env.example`. The container runs `prisma migrate deploy` on start, then the server. Health check: `GET /health`.

**First run:** nothing to do. The container seeds itself on every start (the seed is safe to repeat). It creates the admin user from `ADMIN_EMAIL` / `ADMIN_PASSWORD` and the starter content. It is safe to repeat. After seeding you may remove `ADMIN_PASSWORD` from the environment. To reset a forgotten password later: set `ADMIN_PASSWORD` and run `npx tsx prisma/seed.ts --reset-password`.

## 3. Public site and dashboard (static)
Both read their API address at **build time**.

| | Root directory | Build command | Publish dir | Environment |
| --- | --- | --- | --- | --- |
| Public site | `web` | `npm ci && npm run build` | `dist` | `VITE_API_URL=https://api.omnikhade.dev` |
| Dashboard | `admin` | `npm ci && npm run build` | `dist` | `VITE_API_URL=https://api.omnikhade.dev`, `VITE_SITE_URL=https://omnikhade.dev` |

Both are single-page apps; the dashboard uses hash routes so it needs no rewrite rules. For the public site add a fallback rewrite `/* → /index.html` only if you later add path-based routes (not needed today).

## 4. After deploying: checklist
1. Open the dashboard, sign in, and **publish** Profile, Hero, About and Contact under *Page content*.
2. Upload your transparent profile photo in the Media library, then choose it in *Page content → Personal information*. Optionally add the light-theme photo.
3. Upload the resume in *Resume*.
4. Check *Settings → WhatsApp* (number assumed to be +91) and *Settings → Email notifications*.
5. Open each of your four projects (they start published with only a name): add the description, screenshots, technologies, the **Live URL** (the project name on the site opens it) and, if there is one, the **Case study button**. Mark any client work as **Confidential**.
6. Send yourself a test message from the contact form and confirm the email arrives (*Messages* shows delivery status, with a resend button).
7. Set *Settings → SEO* (title, description, social image, canonical URL = your final domain). Submit `https://api…/sitemap.xml` or serve your own sitemap if you want search engines to find it.
8. Change nothing in code to edit content later: use the dashboard.

## 5. Security notes
- Secrets only in host environment variables, never in the repo. `.env` files are git-ignored.
- Admin APIs always require a server-side session and CSRF token, independent of the dashboard UI.
- Login is rate limited and locks after repeated failures; use a long passphrase.
- Keep dependencies updated (`npm audit`) and take regular database backups (Render paid plans, or `pg_dump` on a schedule).
- Link-preview bots (WhatsApp, LinkedIn) do not run JavaScript, so shared links show the static `<title>` and description from `web/index.html`. Edit those defaults if you want a nicer preview before adding pre-rendering.
