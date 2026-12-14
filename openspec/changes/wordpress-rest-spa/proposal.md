# Proposal

## Why

The frontend currently requires a complete WordPress snapshot and emits HTML for every post at build time. The user wants WordPress to remain the content system while a portable static frontend loads public content through REST at runtime, eliminating content-driven site builds.

## What Changes

- Convert the SvelteKit frontend to a static client-rendered app with no server-side rendering or content prerendering.
- Replace snapshot-backed route loaders and generated search data with browser-safe WordPress REST requests for content, taxonomy, recipe cards, and approved comments.
- Preserve the existing reader experience, public paths, recipe card validation, content sanitization, loading/error behavior, and legacy redirects where static hosting permits.
- Keep WordPress as the authoritative editor, recipe-card source, media host, and comment moderator; make the REST/CORS contract adequate for runtime browser access.
- Retain static sitemap and RSS outputs through a public WordPress-compatible generation path, or document their WordPress-owned equivalents; do not rely on browser execution for crawler-only discovery.
- Remove build-time snapshots, whole-site second-pass retrieval, content-based route enumeration, and deployment steps whose only purpose is rebuilding content.
- **BREAKING**: Public recipe/article HTML, structured data, metadata, and routes are no longer present in the initial static response. They render after JavaScript fetches WordPress REST data; unknown deep links may use a static SPA fallback and return HTTP 200.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `wordpress-content`: provide the public content contract for runtime browser retrieval, linked Create data, and narrowly scoped discovery queries.
- `recipe-experience`: retain recipe and editorial interactions in a client-rendered runtime experience with explicit loading, missing-content, and API-failure states.
- `wordpress-comments`: replace build-time comment snapshots with current approved REST reads; guest submission remains out of scope unless separately authorized.
- `static-publishing`: publish a static application shell with deep-link fallback rather than per-content HTML, and retain crawler-facing static/feed discovery outputs through an explicit strategy.

## Impact

- SvelteKit routes, browser-safe REST client and schemas, route fallback, static hosting rules, build/deployment workflows, documentation, and tests.
- WordPress core REST and Create endpoints remain public read sources. A small helper-plugin addition may be needed for exact-path resolution and recipe/ingredient discovery where core endpoints cannot provide complete results efficiently.
- No WordPress administrative credentials, private previews, SSR runtime, app database, GraphQL layer, or production deployment is introduced.
