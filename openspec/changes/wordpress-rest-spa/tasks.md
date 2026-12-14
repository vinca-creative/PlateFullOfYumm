# Tasks

## 1. Static SPA foundation

- [x] 1.1 Configure `adapter-static` to emit a single client application shell with SSR and content prerendering disabled, preserve host base paths/assets, and provide deep-link fallback behavior; remove the colliding content `404.html` output. Verify built output contains no per-post HTML or snapshot-derived route data.
- [x] 1.2 Configure Cloudflare Workers Static Assets to use the SPA shell for unknown application paths while preserving static assets, sitemap, RSS, and generated utility files. Preserve GitHub Pages' `404.html` shell behavior and document its HTTP 404 status limitation. Verify deep-link body/status behavior on local static host emulations.
- [x] 1.3 Add public WordPress REST API root configuration and update project/agent documentation for client-visible settings, static SPA operation, JavaScript requirement, SEO/status limitations, and absence of content snapshot prerequisites.

## 2. Browser WordPress REST client

- [x] 2.1 Implement a narrow browser-safe client for WordPress core REST and Create: exact public path resolution, paginated post/page/taxonomy retrieval, linked recipe-card resolution, public browse/search projections, and approved comments. Preserve full public paths, stable IDs, public eligibility, response validation, safe timeouts/abort handling, bounded concurrency, and fail-closed recipe association; do not call the whole-site snapshot importer or scrape public frontend HTML.
- [x] 2.2 Confirm sanitizer/parser dependencies used by the client can bundle and execute in the browser; split browser-safe normalization from build-only importer code if required. Verify unsafe HTML, external URLs, invalid Create markers, and private comment fields are rejected/sanitized.
- [x] 2.3 Establish runtime pagination and search behavior for recipes, categories, and tags; preserve title/excerpt/ingredient/category matching and report incomplete data as unavailable rather than no matches. Add narrow read-only WordPress helper routes only where core REST cannot safely resolve complete public paths or bounded search results; retain exact-origin CORS for comments and verify public content endpoint CORS requirements.

## 3. Client-rendered pages and interactions

- [x] 3.1 Replace snapshot-backed global and homepage server loaders with client route data, loading navigation/home content from public REST using limited projections and cancellation of stale requests.
- [x] 3.2 Replace recipe browser and catch-all server loaders/entry enumeration with client route resolution for content, category/tag archives, recipe cards, metadata/schema, body segmentation, and legacy paths. Preserve public URL paths and anchors; distinguish missing content from API errors.
- [x] 3.3 Replace snapshot comments with runtime approved-comment pagination for the loaded public item; preserve thread parents, empty state, and privacy projection. Keep guest submission, Turnstile, and comment writes out of scope.
- [x] 3.4 Provide accessible loading, retryable unavailable, incomplete-search/comment, JavaScript-required, and not-found states. Verify route changes abort or ignore obsolete requests and existing recipe controls/print continue to work after loaded content.

## 4. Static discovery and cleanup

- [ ] 4.1 Keep sitemap and RSS available without JavaScript, using WordPress-owned or otherwise static outputs configured to publish frontend canonical URLs and exclude nonpublic/noindex content. Verify XML/feed URLs and privacy projection; document remaining crawler/social-preview limits.
- [x] 4.2 Remove snapshot-only fetch/build prerequisites, snapshot origin transformation, content route/file audits, generated `/search.json`, and content-dependent dual builds. Retain clean static app builds, security/cache headers, secret isolation, and deployment code paths that remain necessary.
- [x] 4.3 Update tests and docs for browser REST behavior, static shell/fallback, content/search/comment failure states, and changed crawl/status behavior. Run `npm run check`, focused content/client tests, `npm run check:php` if PHP changes, and a static build without any WordPress snapshot.
- [x] 4.4 Do not perform production deployment, DNS/domain cutover, WordPress live configuration, or content writes. Record external CORS, hosting fallback, and sitemap/feed acceptance as unverified unless exercised on an authorized environment.
