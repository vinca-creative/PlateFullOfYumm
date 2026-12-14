# Agent Guide

## Technology stack

- Svelte 5 with SvelteKit 3 and TypeScript 6.
- Vite 8 for development and builds; `@sveltejs/adapter-static` 4 writes the static SPA shell/assets to `build/`.
- WordPress core REST and Create REST supply public content at browser runtime; there is no content snapshot build prerequisite.
- The target publishing path is GitHub Actions to Cloudflare Workers Static Assets, with Cloudflare Pages Direct Upload as an operator-selected fallback. Advertising is disabled by default.

This is a client-rendered static SPA: disable SSR, do not prerender per-content routes, and configure the host fallback for deep links. Unknown-path status depends on the static host. Public settings use `VITE_` variables and are browser-visible; never put credentials in them.

## Solution structure

### Implemented

- `src/routes/`: client-loaded home, recipe/article permalink and category pages, recipe index, static fallback shell, and app-level loading/error/not-found states.
- `src/lib/components/`: responsive masthead, native Create recipe card, and accessible runtime approved-comment thread.
- `src/lib/content/runtime-api.ts`: browser-only public WordPress/Create REST client, pagination, public projections, route resolution, and approved comment reads.
- `src/lib/content/types.ts`, `validate.ts`, and `normalize.ts`: public content contract, strict projection validation, safe HTML normalization, and single-card replacement. Keep browser code free of Node-only imports and credentials.
- `src/app.html`: SvelteKit document template.
- `scripts/publication.ts` and `scripts/deploy-*.sh`: static shell build/deploy helpers, media redirects, headers, configuration checks, Cloudflare deployment, and home-page smoke checks.
- `tests/content.test.mjs`, `tests/runtime-api.test.mjs`, `tests/publication.test.mjs`, and `tests/pages-deployment-smoke.test.mjs`: normalization safety, runtime REST projection/pagination, static deploy smoke behavior.
- `wordpress/platefullofyum-headless/`: optional WordPress helper plugin for guest-comment submission, fail-closed revision tracking/dispatch retry, HMAC deployment status, and optional SEO/classification REST fields; installation/compatibility notes.
- `.github/workflows/`, `.github/workflows/_headers`, and `wrangler.jsonc`: secret-free PR validation and serialized static shell builds/deployments to GitHub Pages and Cloudflare; no WordPress content snapshot is part of release builds.
- `vite.config.ts`, `tsconfig.json`, `package.json`, `package-lock.json`: build, type-check, and pinned dependency setup.
- `.env.example`: public origins and the browser-visible WordPress REST API root; it contains no credentials.
- `.gitignore`: excludes dependencies, build output, and local environment files.
- `openspec/changes/wordpress-rest-spa/`: proposal, design, capability specs, and implementation checklist for runtime REST loading.

### Remaining integration blockers

- Approved comments load from the WordPress helper REST route. Guest submission and challenge-service integration remain separate and are not in the frontend; never submit production comments.
- The frontend self-hosts Inter and Fraunces variable fonts from pinned SIL Open Font License packages; their license notices are served at `static/fonts/OFL-1.1.txt`. `static/` remains the home for owner-approved brand artwork, which has not been supplied.
- Ads default off; enabled builds strictly validate a publisher-bound account-generated Funding Choices URL, real publisher/manual slot IDs, approved HTTPS privacy URL, and matching Google DIRECT seller entry. Ad requests require valid TCF permission under GDPR and a known GPP US opt-out status; unknown/opted-out status denies them. `/ads.txt` is generated only for enabled builds. Owner values and account/browser acceptance remain unverified; hosted review tasks 6.1–6.2 remain pending.
- The optional WordPress helper plugin retains distinct publication revision/dispatch/acknowledgement capabilities, but this launch workflow does not use them. They remain disabled/deferred pending separate authorization and owner-controlled setup.
- Public WordPress/Create reads need no authentication. Actual cross-origin REST and Create endpoint access still requires testing from the configured frontend origins; no production deployment or domain cutover was performed.

Keep WordPress-specific retrieval in the browser REST client, not inside presentation components. Browser requests use only public published endpoints, validate every page/record, bound concurrency, abort stale navigation requests, and never include WordPress credentials or private comment fields. Do not fetch the public frontend HTML for SEO fallbacks.

## Local development

Prerequisites: Node.js 22.17+ and npm. From the repository root:

```sh
npm ci
npm run check
npm run test:content
npm run check:php
```

These checks do not contact WordPress and do not require a content snapshot.

`VITE_` values are public, including the API root and CMS origin. Set `VITE_WORDPRESS_API_ROOT` to the public WordPress `/wp-json/` root; it defaults to `${VITE_CMS_ORIGIN}/wp-json/`. Configure `VITE_PUBLIC_SITE_ORIGIN` and `VITE_CMS_ORIGIN`; public content requests use no authenticated link. A linked Create card must declare `type=recipe` and match its parent post. Never put secrets in `.env.example` or any `VITE_` variable.

Build and preview the static application without a WordPress snapshot:

```sh
npm run dev
npm run build
npm run preview
```

The browser reads `VITE_WORDPRESS_API_ROOT` (defaulting to `${VITE_CMS_ORIGIN}/wp-json/`) without credentials. `build/` contains only the app shell and static assets. Verify the deep-link fallback and its actual status on each selected host; local static preview does not prove remote CORS or hosting behavior.


## OpenSpec implementation workflow

This repository uses the `spec-driven` OpenSpec workflow. Before implementation:

1. Find the active change with `openspec list --json`; inspect `openspec status --change "<name>" --json`.
2. Read the apply skill at `.agents/skills/openspec-apply-change/SKILL.md` and run `openspec instructions apply --change "<name>" --json`.
3. Read every file listed in `contextFiles` (proposal, design, specs, and tasks). Treat the CLI's task state and source line as authoritative.
4. Implement one pending task at a time. Confirm its checkbox still matches, keep the change within the specification, and do not mark it complete until its behavior is implemented and verified.
5. Mark that exact task complete, rerun the apply instructions, and confirm the progress changed before moving on. Pause on missing external authorization, unavailable source data, or a requirement that cannot be verified; leave such tasks unchecked and record the blocker.

Useful commands:

```sh
openspec list --json
openspec status --change "launch-static-recipe-frontend" --json
openspec instructions apply --change "launch-static-recipe-frontend" --json
```

Do not archive an in-progress change. Archive only after the implementation and its verification are complete, following `.agents/skills/openspec-archive-change/SKILL.md`.

## Hosting and integration guardrails

- Target free static hosting only. No automatic paid upgrades, public draft previews, public historical content previews, or SPA fallback.
- Pull-request checks must not receive production deployment secrets or publish public previews.
- WordPress remains authoritative for content and comments. Do not submit production comments or perform production cutover without explicit owner authorization.
- A successful removal means a complete build and release that excludes the removed content; a failed build leaves the prior deployment live and removal pending.
- Advertising remains off until the real publisher account, slot configuration, consent setup, privacy requirements, and seller authorization are supplied and verified.
