# Public site (React + TypeScript + Vite)

Renders everything from the CMS API. No portfolio text, links, images or ordering are hardcoded in components.

```bash
cd web
cp .env.example .env     # VITE_API_URL=http://localhost:4000
npm install
npm run dev              # http://localhost:5173  (add this origin to CORS_ORIGINS in server/.env)
npm run build            # static files in dist/
```

## How it maps to the CMS
- `GET /api/public/portfolio` is the only data call. The site re-checks `/api/public/version` every 60 s and when the tab regains focus, and reloads content when something was published.
- Section **order, visibility, titles and nav labels** come from `sections`. A section with no content (or turned off) disappears together with its nav link, so empty data never leaves a hole.
- Feature switches (`features`) control the starfield, custom cursor, tech orbit, project search, theme toggle and smooth scroll. WhatsApp (button text, destination, floating, placement), availability, announcement bar, resume buttons and the contact form all follow their settings.
- Skill icons: `si:<slug>` brand logos (bundled set in `src/data/simple-icons.json`), `lucide:<name>` generic icons (see `src/lib/icons.tsx`), or an uploaded icon image. Unknown keys fall back to initials.
- Profile photo: upload a transparent PNG in the media library, then select it on the Personal information block (`photoMediaId`). Optionally set `photoLightMediaId` for the light theme (the prototype swaps to a white shirt).
- Preview: open `/?preview=1` while logged in to the dashboard to see drafts (needs the admin session cookie, so API and site must be same-site or use `COOKIE_SAMESITE=none` over HTTPS).

## Notes
- Meta tags, Open Graph and JSON-LD are applied in the browser. Search engines that run JavaScript will see them. Link-preview bots (WhatsApp, LinkedIn) that do not run JavaScript will not; pre-rendering or a small edge function is a later improvement.
- Three.js loads lazily after first paint (separate chunk) and is skipped when the starfield is disabled or reduced motion is requested.
- Fonts come from Google Fonts with system fallbacks.

## Pages
Hash routes keep hosting simple (no rewrite rules): `#/experience` (timeline page), `#/case-studies` (all) and `#/case-studies/<slug>` (one). On the home page the experience section is only the scroll-drawn path, which links to `#/experience`. Experience entries have a **Type** (professional or academic) and an optional **Case study button** that appears inside their card, both set in the dashboard.
