# Design

## Context

See `proposal.md` for the motivation and behavior change. Current page loaders and search/sitemap/RSS handlers read a required `content-snapshot/snapshot.json`. The WordPress importer is a full-site, two-pass importer; it is not a request client. It reuses `fetch`, but performs expensive completeness/revision checks and can fetch canonical public HTML for SEO, which must not be called from a frontend route after domain cutover. The helper plugin has read-only SEO/classification fields, strict-origin comment CORS, and approved-comment pagination, but no general content resolver. The app currently prerenders routes and has a custom `404.html`, while Cloudflare has SPA fallback disabled.

## Goals / Non-Goals

**Goals:**
- Publish only the SvelteKit application shell/assets; use browser `fetch` against public WordPress and Create REST APIs for content.
- Keep all public REST projections and sanitization validated, paginated, and free of private data.
- Reuse existing Svelte presentation, content types, route paths, recipe parsing, and public HTML sanitizer where browser bundling permits.
- Keep code deployments independent of WordPress content publication and retain crawler-facing discovery output without JavaScript.

**Non-Goals:**
- No SSR, server endpoints, WordPress admin credentials, private preview, app database, GraphQL service, comment submission, live cutover, or automatic SEO/ingredient inference.
- No claim that SPA shell provides complete per-post HTML, per-post social previews, no-JavaScript content, or reliable real HTTP 404s on static-host fallbacks.

## Decisions

### 1. Static adapter with client-only route data and a host fallback

Keep `adapter-static`; disable SSR and content prerendering. Produce a host fallback shell and configure Cloudflare Workers Static Assets to serve it for unknown application paths while leaving existing assets and discovery files untouched. Preserve the project GitHub Pages `404.html` fallback behavior, documenting that GitHub Pages returns an HTTP 404 for deep links. Resolve legacy mappings in the client for navigation; retain any host-supported exact redirects. Remove the conflicting content-driven not-found artifact and show an app-level not-found view after runtime lookup.

### 2. A narrow browser REST client, not the snapshot importer

Add public WordPress REST root configuration. Implement a browser-safe client with explicit operations for exact content-path resolution, paginated public taxonomy/content listings, linked Create recipe lookup, public recipe search projections, and approved comments. It must not call `fetchWordPressSnapshot`, perform a full-site second pass, read environment secrets, or scrape canonical frontend HTML. Use `_fields`/`_embed` where supported and bounded concurrency, timeouts, and abort signals. Validate record type, visibility, permalink, recipe-card identity, and comment privacy at the client boundary. Reuse `types.ts`, `validate.ts`, Create parsing, and sanitization only after confirming their dependency graph can be bundled in a browser build.

Core REST and Create remain the sources. Where core REST cannot resolve a full hierarchical path or provide complete recipe-only/ingredient search results with bounded queries, add a purpose-specific read-only WordPress helper route; otherwise avoid adding plugin routes. Public browser responses contain no credentials. Missing records, malformed data, network errors, and CORS errors remain distinct.

### 3. Route data and async UI states

Convert snapshot server loaders to client-capable route loaders/components. Layout data supplies navigation; the home route requests a limited recent projection; recipe/category/search pages use paginated requests; the catch-all resolves full public paths. Cancel stale requests on navigation. The detail view preserves sanitized authored body order, linked Create recipe card and existing metadata/schema projection after content loads. A missing record renders a not-found surface; upstream failure renders a retryable unavailable surface. Comments are fetched only for the loaded public post, and must finish pagination before being described as complete. Guest submission stays absent.

### 4. Crawler-facing discovery

Do not generate content-dependent sitemap/RSS at every app build. Keep crawler-only sitemap and feed resources at the WordPress side, with entries using the public frontend origin/path and excluding nonpublic or noindex records. WordPress configuration or a narrowly scoped plugin filter must prevent CMS HTML from becoming a competing indexable copy while keeping the REST API and public media accessible. Do not claim browser-injected metadata replaces initial-response SEO.

### 5. Remove snapshot-only release work

Remove the required `content:snapshot` step, snapshot-origin transformation, complete per-content route/file manifest, duplicate host content builds, and snapshot-based deployment assertions. Keep a static shell build for host base paths, existing application asset/security headers, no secrets in bundles, and deployment credential isolation. Keep Pages/Workers code deployment only if it remains operationally desired; do not initiate a deployment or change external account configuration during this work.

## Risks / Trade-offs

- Initial navigation now depends on WordPress/API availability; static content is not readable offline or without JavaScript.
- REST and Create API CORS must be verified from the deployed frontend origins. Existing comment CORS configuration is strict-origin and may need the exact frontend origin; no live external validation is implied by local tests.
- Search requiring ingredient text can trigger many card reads. Bound concurrency and cache successful public projections in-memory per app session; do not report incomplete search as empty.
- Static host fallback can return HTTP 200 for unknown paths on Workers, while GitHub Pages custom 404 returns 404. This is an accepted platform limitation, not equivalent to per-route HTTP status handling.
- Client-rendered metadata/schema may not be visible to crawlers or link preview bots. Sitemap/feed URL correctness must be tested independently; this is an explicit SEO cost of the user's no-SSR choice.
- Browser-bundling sanitization/HTML parsers may require separating pure parsing from Node-only code; keep sanitization rather than rendering untrusted HTML directly.
