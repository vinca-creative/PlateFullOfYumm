# Plate Full of Yum

Static SvelteKit frontend for Plate Full of Yum. WordPress is the source of recipes, articles, media, and comments; the browser reads public WordPress REST endpoints at runtime. This is a client-rendered SPA: it does not generate one HTML file per post and does not require a content snapshot to build.

## Stack and local development

Requirements: Node.js 22.17+ and npm. Dependencies are pinned in `package-lock.json`.

```sh
npm ci
npm run check
npm run test:content
npm run check:php
npm run dev
npm run build
npm run preview
```

Copy `.env.example` to `.env`. `VITE_` values are public and browser-visible. `VITE_WORDPRESS_API_ROOT` is the public trailing-slash WordPress REST root; no WordPress login is used. `VITE_CMS_ORIGIN` is the public media/CMS origin, and `VITE_PUBLIC_SITE_ORIGIN` must be an HTTP(S) origin without a path. Never put credentials in `VITE_` values.

The static host serves the application shell and JavaScript/CSS assets. Page content requires JavaScript and a reachable WordPress REST API. Unknown deep links use the host's SPA fallback; status codes differ by host (Cloudflare can return the shell with HTTP 200; GitHub Pages custom 404 responses remain HTTP 404).

## WordPress content source

The browser reads published posts, pages, media, authors, and taxonomy from WordPress core REST under `wp/v2`; linked recipe cards come from Create's `mv-create/v1/creations/{id}` route. Public reads require no WordPress login. Create cards must declare `type=recipe` and link to the same public post; invalid or unavailable cards are errors, not editorial articles. Cardless posts are articles. HTML is sanitized before rendering, and the browser never fetches public page HTML for SEO fallback.

WordPress remains the editor, media library, recipe source, and comment moderator. REST/CORS must permit the exact configured public frontend origin for core REST, Create, and the approved-comments route. Public API reads do not make drafts or administrative data available, and browser configuration must never contain WordPress or challenge-service secrets. The current frontend displays approved comments; guest submissions are not included in this migration.

Before a domain cutover, keep WordPress reachable at a dedicated CMS origin (for example, `https://cms.example.com`) or configure a same-origin reverse proxy for REST, media, comments, sitemap, and feed requests. Point `VITE_CMS_ORIGIN` and `VITE_WORDPRESS_API_ROOT` at that reachable source. The SPA fallback must not intercept WordPress endpoints.
Local verification loaded core REST and Create data from the static preview origin. Production-origin CORS and host behavior remain unverified. The public approved-comments endpoint returned HTTP 404 during implementation, so its route and CORS are not verified. The WordPress plugin now rewrites Core/Yoast post/page sitemap entries and RSS item links to `PFOY_PUBLIC_ORIGIN`, and excludes Yoast noindex posts/pages. Actual WordPress XML/feed responses and production configuration remain unverified; validate them on the configured CMS origin before a domain cutover.

Initial HTML is only the SPA shell. Per-post text, metadata, Open Graph tags, and Recipe JSON-LD are added after client-side loading; crawlers and social preview bots that do not execute JavaScript may not see them. WordPress-owned sitemap and RSS endpoints remain available without JavaScript and are configured to publish frontend permalink URLs while excluding nonpublic and Yoast noindex content. Verify the actual XML/feed paths and records on the configured WordPress host; client-rendered metadata does not replace initial-response SEO or guarantee crawler/social-preview rendering. Runtime page loading does not create static per-post output, and publishing content does not require a frontend rebuild.

## Frontend content contract

The runtime public projection includes post ID/path/kind, title, excerpt, sanitized authored body, dates, author, category/tag terms, image variants and alt text, authored SEO/social fields, and linked Create recipe values: ingredient text/groups, instruction order/anchors, notes, supplied time/yield, optional source-backed nutrition, and optional aggregate rating. The app does not infer quantities, servings, nutrition, ratings, or dietary labels. The recipe card replaces only the validated Create marker in authored body order.

## Design and manual accessibility review

The Svelte site imports the shared visual system from `template/website/assets/theme.css` and `pages.css`. Inter and Fraunces are self-hosted from pinned SIL Open Font License packages, with their license notices at `static/fonts/OFL-1.1.txt`; approved brand artwork is not present. Recipe controls retain ingredient checkboxes, print support, and the cooking-view toggle. The standalone template HTML and `pages.js` are not published as a second content source.

Runtime content requires JavaScript. Continue to review heading/landmark order, keyboard-only search/checkbox operation, 200% zoom, reduced motion, image alternatives, and browser printing of a long recipe (complete steps/notes, no navigation or clipped content). Hosted CORS, page status, and crawler behavior must be verified on the actual configured host; local checks do not establish those external properties.

## Free-hosting constraints

`.github/workflows/validate.yml` runs pull-request and `main` checks with read-only repository permissions, no Cloudflare credential, and no public preview. `.github/workflows/deploy.yml` builds and deploys the static application shell; it does not retrieve WordPress content or require WordPress write access. Non-canceling concurrency serializes code releases. A manual rebuild must target `main`.

The release workflow builds a GitHub Pages development artifact using the repository base path and a production-root artifact for Cloudflare. GitHub Pages deployment must succeed before the production artifact is sent to Cloudflare. Content changes are fetched by browsers at runtime and do not require app deployment. No `repository_dispatch`, WordPress acknowledgement, or WordPress write access is part of this release path.

Enable GitHub Pages with **GitHub Actions** as its source. Set repository Actions variables:

- `PFOY_WORDPRESS_API_ROOT`: public WordPress REST API root ending in `/wp-json/`; the build exposes it as `VITE_WORDPRESS_API_ROOT`, so it must contain no credentials.
- `PFOY_WORDPRESS_SITEMAP_PATH`: optional WordPress sitemap path on the CMS origin; defaults to `/wp-sitemap.xml` (set the SEO plugin's path if different).
- `PFOY_CMS_ORIGIN`: the WordPress/media HTTP(S) origin without a path.
- `PFOY_PUBLIC_SITE_ORIGIN`: the owner-configured public HTTP(S) origin without a path. For Cloudflare Pages Direct Upload it may be the exact Cloudflare-assigned `<subdomain>.pages.dev` host for the selected Pages project before a custom domain is attached; attaching/configuring a custom domain is independent and may happen later. Do not use an arbitrary Pages host.
- `CLOUDFLARE_ACCOUNT_ID`: the owner-provided Cloudflare account identifier.
- `PFOY_DEPLOYMENT_TARGET`: optional operator selection, `workers` (default) or `pages` (Cloudflare Pages Direct Upload fallback).
- `PFOY_PAGES_PROJECT_NAME`: required only when `pages` is selected.

Store `CLOUDFLARE_API_TOKEN` only as a GitHub Actions secret in the protected `prod` environment, scoped to the selected Cloudflare account and deployment target. Workers requires the account's Workers deployment permission. Pages additionally requires Pages project read/write permissions for Direct Upload and preflight checks. The token is exposed only to deploy-prod after the read-only build and successful GitHub Pages deployment. Never put credentials in `.env`, source, `VITE_` variables, logs, artifacts, or workflow payloads.

Create GitHub Actions environments named `dev` and `prod`; `deploy-dev` uses Pages-only permissions, while Cloudflare secrets are scoped to the protected `prod` environment. Enable GitHub Pages with **GitHub Actions** as its source. Restrict repository and environment administration to release operators.

The Cloudflare Workers Static Assets configuration serves the generated `build/` files directly and uses the SPA shell for unknown frontend routes; those fallback responses are not guaranteed to be real HTTP 404s. Workers.dev and preview URLs remain disabled. Generated `_headers` revalidates HTML and other non-fingerprinted files; fingerprinted SvelteKit assets receive long immutable caching. No service worker or offline HTML cache is used. The generated `_redirects` file maps only legacy `/wp-content/uploads/*` requests to the matching path at `PFOY_CMS_ORIGIN` when its origin differs from the public origin; it does not redirect frontend routes. Both Workers Static Assets and Pages Direct Upload use the same production-root artifact and generated host files.

The Pages Direct Upload path is a manual fallback selected with `PFOY_DEPLOYMENT_TARGET=pages`, not automatic failover. Before selecting it, an operator must confirm the Pages project has `main` as its production branch, the configured origin is either the exact Cloudflare-assigned `<subdomain>.pages.dev` host associated with that project or an active custom domain for the project, and all preview/historical deployment URLs are protected from public access (for example with Cloudflare Access). A Pages-assigned project host can be used before attaching a custom domain; custom-domain setup is independent and may be done later. The workflow checks the configured branch and that the origin matches the project's assigned subdomain or an active domain, but cannot verify Access policy or historical preview protection. Do not upload public content unless those controls are verified in the account. Pages remains unaccepted until a disposable Pages environment demonstrates route publishing/removal, real 404s, legacy media redirects, cache behavior, and preview protection.

A quota, build, Pages, configuration, or Cloudflare failure must be visible in Actions and must not silently substitute another provider. A pre-release failure leaves the current production release active. The post-upload smoke check requests only the configured home page and requires a successful response with a nonempty body; it does not inspect page content or verify routes, assets, or removals. A failure may have changed production; inspect the run and verify the configured public origin rather than assuming rollback.

The Cloudflare account, Workers environment/route, optional Pages project, domains, credentials and GitHub settings are owner-controlled and are not configured here. The configured public origin must reach the selected production host for the home-page smoke check to pass. Keep Workers.dev and public preview URLs disabled. For rollback, revert faulty frontend code on `main` and run the normal manual workflow. WordPress content remains current and is fetched by browsers at runtime. Verify the deployed shell, deep links, and API access.

Record each authorized release or recovery's UTC time, workflow/run ID and attempt, checked-out commit, target, build/release outcome, failed step, whether upload was attempted/completed, recovery action, and observed public URL/fallback checks. Do not record credentials. Content removals take effect in WordPress immediately, subject to upstream and browser/CDN caching; they cannot retract copies already held by readers, search engines, archives, or third parties.

After the owner configures and verifies the public domain in Google Search Console, submit the WordPress-owned sitemap configured to list frontend URLs and monitor indexing/crawl errors. A static SPA cannot guarantee per-route HTTP 404 status or complete initial HTML for crawler indexing; use Search Console removal tools for urgent search-result removals.



### Advertising and consent (disabled by default)

Advertising is off unless `VITE_ADS_ENABLED=true`; omitted/false config builds ship no CMP or AdSense requests, ad slots, or `/ads.txt`. Enabled builds fail unless supplied values validate. Both GitHub Actions build steps currently force `VITE_ADS_ENABLED=false` and use the owner-supplied publisher `ca-pub-3611846975019947` and first slot `9535700852`. Optional account values are read from the public Actions variables `PFOY_ADS_CMP_URL`, `PFOY_ADS_PRIVACY_URL`, and `PFOY_ADS_SELLER_LINE`; these are forwarded only as public build configuration and are not yet verified. The workflow does not enable ads; do not change that setting until owner approval and account/browser acceptance. All `VITE_` advertising values are public, not secrets:

- `VITE_ADS_CMP_URL`: the owner/account-generated Google Privacy & Messaging (Funding Choices) script URL on `fundingchoicesmessages.google.com`; CMP must be configured for the public hostname, TCF v2.2, and applicable GPP/US opt-out requirements.
- `VITE_ADS_PUBLISHER_ID`: actual `ca-pub-` publisher ID; `VITE_ADS_FIRST_SLOT`: real manual slot ID; optional `VITE_ADS_SECOND_SLOT`: a distinct real manual slot ID.
- `VITE_ADS_PRIVACY_URL`: owner-approved public HTTPS privacy-policy URL.
- `VITE_ADS_SELLER_LINE`: exact `google.com, pub-<16 digits>, DIRECT, f08c47fec0942fa0` entry matching the publisher ID.

Only configured manual slots are eligible, on recipe/article content with substantive prose; a second slot requires at least 1,200 rendered editorial words and two substantial paragraphs after the recipe. Under GDPR, the TCF API must report the required purposes and Google's vendor consent. For all users, Google Funding Choices must report a known US opt-out status (no applicable regulation or not opted out) through its GPP integration; opted-out, unknown, or unavailable GPP status fails closed. Consent changes revoke current-document requests and remove active presentation. The persistent Privacy choices control invokes Google Funding Choices revocation/US controls; the CMP owns consent and persistence, with no frontend shadow decision. Ad placement is lazy and once per document; all article links reload the document. No Auto ads, overlays, sticky ads, refresh timers, or print ads are used. The owner must disable Auto ads and other automatic placements in AdSense before enabling the publisher tag.

The static `/ads.txt` asset is generated only for an enabled build from the validated seller line and is plaintext; disabled builds omit it. Google's Site Kit platform linkage is not proof of an actual AdSense publisher account, site approval, CMP setup, slot ownership, legal approval, or seller authorization. Do not enable ads until the owner supplies and verifies each real value and completes account/browser acceptance. No owner account, approved privacy URL, staging or live host, or real-browser consent/ad acceptance was available; advertising remains unverified and disabled.

See [`Agents.md`](Agents.md) for implementation conventions and the OpenSpec workflow. The SPA migration is tracked in `openspec/changes/wordpress-rest-spa/`.
