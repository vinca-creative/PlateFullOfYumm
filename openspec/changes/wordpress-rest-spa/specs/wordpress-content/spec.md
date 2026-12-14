# Spec Delta

## REMOVED Requirements

### Requirement: Complete revision-consistent snapshots
**Reason**: The frontend no longer builds or serves WordPress content snapshots; it reads the current public projection from REST at runtime.
**Migration**: Use the runtime public REST retrieval and bounded discovery requirements below. A static app build must not require a snapshot or two-pass source revision comparison.

## MODIFIED Requirements

### Requirement: Public-only content boundary
The browser SHALL retrieve only published, public, password-unprotected WordPress content and its public dependencies. Nonpublic content and private fields SHALL NOT be rendered or retained in browser-visible projections.

#### Scenario: Eligible published content
- **WHEN** a reader requests a public recipe, article, page, or archive
- **THEN** the frontend resolves its stable WordPress identity, public path, editorial content, taxonomy, dates, and public dependencies from REST

#### Scenario: Nonpublic content exclusion
- **WHEN** a record is draft, scheduled, private, trashed, deleted, password-protected, or otherwise unavailable publicly
- **THEN** its content, metadata, cards, and exclusively associated private data are not exposed by the frontend

### Requirement: Card-based recipe detection and article fallback
The runtime client SHALL resolve public posts and linked Create records through REST. A matching public `type=recipe` card identifies a recipe; a cardless published post is an article. Invalid markers, card types, or post associations SHALL fail closed rather than downgrading malformed recipe content.

#### Scenario: Valid linked recipe card
- **WHEN** a public post links to a Create record declaring `type=recipe` with a matching canonical post association
- **THEN** the runtime projection preserves source identity and supported title, ingredient groups, instruction groups, notes, times, yield, images, and supplied recipe fields

#### Scenario: Ordinary post without a card
- **WHEN** a published public post has no Create card
- **THEN** the frontend renders it as an editorial article without requiring `pfoy_content_kind`

#### Scenario: Malformed embedded recipe
- **WHEN** a post contains a Create marker with a missing or invalid record, invalid type, or mismatched post association
- **THEN** the route or result is reported as unavailable/incomplete and the post is not presented as an article

#### Scenario: Public content retrieval without helper plugin
- **WHEN** the browser reads public posts, pages, taxonomies, media, authors, approved comments, and linked Create records
- **THEN** public content retrieval succeeds through public APIs without requiring importer-only or administrative endpoints

### Requirement: Faithful recipe values
Runtime recipe projections SHALL preserve the author's quantities, units, ordering, grouping, and supported formatting. Source-backed ratings and nutrition SHALL be retained when supplied; missing values SHALL remain absent. The frontend SHALL NOT infer nutrition, invent reviews, or calculate serving and unit conversions.

#### Scenario: Optional data absent
- **WHEN** a card has no nutrition or rating summary
- **THEN** the public recipe view contains no fabricated nutrition, rating count, or aggregate score

#### Scenario: Authored ingredient expressions
- **WHEN** ingredients contain fractions, ranges, mixed units, or explanatory text
- **THEN** those values remain faithful to the source instead of being numerically reinterpreted

### Requirement: Safe article body and single recipe representation
Runtime article content SHALL retain supported semantic text, links, images, and public anchors while removing executable or unsafe markup and WordPress theme/plugin scripts. A valid Create embed SHALL produce one native recipe presentation without losing surrounding editorial content or duplicating the card.

#### Scenario: Embedded Create presentation
- **WHEN** the article body contains a valid Create card embed and surrounding headings or photographs
- **THEN** the rendered page retains the surrounding content and exposes one recipe card with its public anchor

#### Scenario: Unsafe or plugin markup
- **WHEN** source markup contains scripts, event handlers, unsafe URL schemes, or theme/plugin runtime dependencies
- **THEN** executable content is removed before rendering

### Requirement: Public photography metadata
The runtime projection SHALL preserve public image URLs, available responsive variants, dimensions, and editorial alternative text. Images SHALL remain served from the existing WordPress media service without a paid image service. Media URL preservation SHALL NOT authorize exposing exclusively nonpublic media.

#### Scenario: Responsive image source
- **WHEN** WordPress supplies an image with multiple sizes and alternative text
- **THEN** the frontend exposes the available sizes, dimensions, and authored alternative text for responsive accessible rendering

#### Scenario: Legacy media link
- **WHEN** public article content references a legacy media URL
- **THEN** the image remains reachable through the configured public/CMS media mapping

### Requirement: Editorial SEO export
The frontend SHALL use authored SEO titles, descriptions, canonical URLs, robots directives, and social metadata when they are available from public REST fields. It SHALL use documented defaults only for fields that are unset and SHALL NOT scrape the public frontend HTML to populate runtime content.

#### Scenario: Yoast REST head unavailable
- **WHEN** a supported public REST field exposes authored SEO values while a Yoast-specific REST route is unavailable
- **THEN** the loaded page uses those values without requiring private access or scraping public frontend HTML

#### Scenario: Unset optional SEO value
- **WHEN** an eligible record has no custom SEO title or description
- **THEN** the loaded page uses the documented public-content default without using unpublished text

### Requirement: Minimal public data exposure
Browser-visible content SHALL exclude credentials, comment email and IP addresses, moderation-only fields, private WordPress user data, and operational secrets. The client SHALL use only public endpoints and SHALL NOT place privileged credentials in browser configuration.

#### Scenario: Public API projection
- **WHEN** public content is fetched or rendered
- **THEN** only the permitted public projection is present in browser-visible data

#### Scenario: Private source fields
- **WHEN** a public API response contains private or moderation-only fields
- **THEN** those fields are excluded from the runtime projection

## ADDED Requirements

### Requirement: Runtime public REST retrieval
The frontend SHALL retrieve public posts, pages, taxonomy, media metadata, linked Create cards, and approved comments from WordPress REST as readers navigate or browse. It SHALL distinguish a missing public record from an unavailable, malformed, or cross-origin-blocked response.

#### Scenario: Public content request
- **WHEN** a reader opens a public recipe or article route
- **THEN** the frontend resolves and validates the corresponding public WordPress content and any linked recipe card without a deployment-time content snapshot

#### Scenario: Nonpublic or absent content
- **WHEN** a path has no matching public published record
- **THEN** the frontend reports not found without exposing drafts, private records, password-protected text, or private metadata

#### Scenario: REST failure
- **WHEN** a required REST request fails, is blocked by CORS, or returns invalid data
- **THEN** the frontend reports retryable unavailability rather than misreporting the failure as a missing post

### Requirement: Bounded public discovery queries
Recipe, category, tag, and search views SHALL retrieve complete public result sets across WordPress pagination or explicitly identify incomplete results. Ingredient matching SHALL use source-backed Create ingredient text and SHALL NOT report incomplete results as no matches.

#### Scenario: Paginated recipe search
- **WHEN** public recipes span multiple WordPress API pages
- **THEN** matching recipes are reachable without duplicates or silent truncation

#### Scenario: Incomplete linked data
- **WHEN** a required result page or linked recipe card is unavailable or invalid
- **THEN** the interface identifies the result set as incomplete or unavailable rather than reporting a false no-results state

#### Scenario: Browser-visible configuration
- **WHEN** the application calls public REST endpoints
- **THEN** it uses only public origins and exposes no WordPress or challenge-service credentials
