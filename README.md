# Anirban De — Personal Portfolio Site

A single-page portfolio site built with plain HTML, CSS, and JavaScript (no build step required). Content is data-driven from `content.json`, so it can be edited either as a file or through the `/admin.html` panel.

## Structure

```
index.html          Page shell — renders content from content.json at load
content.json         All editable text: name, bio, experience, achievements, skills, etc.
admin.html            Password-protected editor UI — edit fields, click Save, live in ~1 min
api/save-content.js    Vercel serverless function: writes content.json back to GitHub
css/style.css         Styling
js/script.js          Fetches content.json, renders the page, nav/scroll/reveal behavior
robots.txt             Keeps /admin.html and /api/ out of search engines
```

## Editing content

**Option A — the admin panel (recommended):** go to `https://<your-site>/admin.html`, enter your password, edit fields, click **Save & Publish**. Requires one-time setup below and the site must be running on Vercel — the save function needs a serverless backend, which static hosts don't provide.

**Option B — edit the file directly:** open `content.json` (in the repo, or via GitHub's web editor — the pencil icon on github.com) and edit the JSON fields, then commit. No coding needed, just plain text.

## One-time setup for the admin panel

The admin panel needs two secrets set as **Environment Variables** in the Vercel project (Project → Settings → Environment Variables), then a redeploy to pick them up:

1. **`GITHUB_TOKEN`** — a GitHub fine-grained personal access token, scoped to only this repository (`deanirban1989/anirban`), with **Contents: Read and write** permission. Create one at github.com → Settings → Developer settings → Personal access tokens → Fine-grained tokens. Give it an expiration date and rotate it periodically.
2. **`ADMIN_SECRET`** — any password you choose. This is what unlocks `/admin.html`.

After adding both, trigger a redeploy from the Vercel dashboard (Deployments → ⋯ → Redeploy) so the serverless function picks up the new environment variables.

## Before you deploy

- **Phone number**: intentionally left off the public site. Add it to `content.json` and `index.html`'s Contact section if you want it listed.

## Run locally

Any static file server works, e.g.:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

Hosted on Vercel, auto-deploying from the `claude/personal-portfolio-site-0nac31` branch, with `anirbande.com` pointed at it as the custom domain.

## Public and private parts

Everything is public except `/me/`, which only the owner can see.

- **Sign-in:** `/me/` shows a password form. The password is `PRIVATE_PASSWORD` if set, otherwise `ADMIN_SECRET`. A successful sign-in sets a signed, HttpOnly cookie for 14 days (`lib/auth.js`, `api/auth/*`).
- **Private data never goes in this repo** (the repo is public). Each dataset is a JSON string in a *sensitive* Vercel environment variable named `PRIVATE_DATASET_<NAME>`, served only to a signed-in owner by `api/private/data.js`.
- **Adding a private page:** create the `PRIVATE_DATASET_...` variable in Vercel, add `me/<page>/index.html` (copy `me/investments/index.html` and change `data-page`), add a renderer and a `PAGES` entry in `js/private.js`, and register the name in `lib/private-data.js` if needed.
- Private pages send `noindex` and `no-store` headers and are excluded in `robots.txt`.
- **Two-step sign-in:** once signed in, open `/me/` → *Two-step sign-in* → *Set up*. After the app check passes, add `TOTP_SECRET` (the setup key) in Vercel for Production and redeploy. Sign-in then needs password + 6-digit code.
- **Lockout:** 5 failed sign-ins from one IP in 15 minutes blocks that IP for the rest of the window (`lib/lockout.js`, Supabase table `signin_failures`, reached only through two security-definer functions).

## Upkeep

- `api/keepalive.js` runs daily via Vercel Cron so the Supabase project behind My Views doesn't pause.
- Fonts are self-hosted: `fonts/InterVariable-latin.woff2` (Latin subset of Inter, SIL Open Font License, see `fonts/Inter-LICENSE.txt`).
- `og.png` is the link preview image; `favicon.ico` and `apple-touch-icon.png` are the tab and home-screen icons.
