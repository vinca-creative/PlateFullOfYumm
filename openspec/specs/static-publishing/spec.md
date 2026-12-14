# static-publishing Specification

## Purpose

Publish complete current WordPress content through GitHub Actions to free static hosting, with honest removal status, safe release ordering, and preserved public site identity.

## Requirements

### Requirement: GitHub-controlled publication triggers
Source and deployment configuration SHALL reside in GitHub. Application releases SHALL build on pushes to `main` and manual invocation. Pull requests SHALL run checks without production deployment secrets or public content previews. Builds SHALL NOT require WordPress content retrieval, helper-plugin access, writes, or WordPress-triggered dispatch.

#### Scenario: Main push or manual build
- **WHEN** `main` changes or an operator requests an application release
- **THEN** GitHub Actions builds the static application shell and assets without requiring a WordPress content snapshot

#### Scenario: Pull request build
- **WHEN** a pull request runs checks
- **THEN** it receives no production deployment credentials and creates neither a production release nor a public preview containing WordPress content


### Requirement: Clean complete static output
Every application build SHALL create a clean static shell and required assets without embedding per-post HTML, snapshot data, or content-derived route files. Build success SHALL NOT depend on WordPress availability. Static assets and crawler-facing discovery paths SHALL remain independently reachable.

#### Scenario: Build without WordPress
- **WHEN** WordPress is unavailable during an application build
- **THEN** the shell and assets still build without a content snapshot or partial content output

#### Scenario: Runtime content retrieval
- **WHEN** a reader opens a public content route
- **THEN** the host serves the shell and the browser retrieves the current public record from WordPress REST

#### Scenario: Discovery and utility assets
- **WHEN** a crawler or browser requests a static utility asset or configured sitemap/feed path
- **THEN** the host does not replace that path with the application shell

### Requirement: Revision checks and serialized releases
Application releases SHALL be serialized so an older code release cannot finish after a newer release. A release SHALL publish only its own validated static app artifact; it SHALL NOT require WordPress source-revision passes or content consistency checks.

#### Scenario: Concurrent application releases
- **WHEN** application release workflows overlap or an old workflow is rerun
- **THEN** they cannot complete out of release order or publish a stale app artifact as the latest code

#### Scenario: WordPress content changes
- **WHEN** public WordPress content changes during or after an app build
- **THEN** the app release remains independent of that change and readers obtain content through runtime REST requests

### Requirement: Atomic release and honest publication status
A successful host release SHALL activate one complete static application artifact. Release status SHALL report host/build outcomes without claiming that WordPress content revisions were built, acknowledged, or removed. A pre-release failure SHALL preserve the prior complete app deployment; a post-upload check failure SHALL disclose uncertainty.

#### Scenario: Successful app release
- **WHEN** the static app artifact is deployed and its host checks pass
- **THEN** the release is reported as successful without claiming a WordPress content revision was published

#### Scenario: Failed pre-release build
- **WHEN** app build or pre-release validation fails
- **THEN** the prior app deployment remains active and the failed release is reported

#### Scenario: Post-upload check failure
- **WHEN** upload completes but public host checks fail
- **THEN** status records the failed checks without falsely asserting that the prior artifact necessarily remains active


### Requirement: Free static delivery and portable fallback
Production SHALL serve the static application shell and assets without required request-time application execution. Hosts SHALL preserve real static assets and use documented deep-link fallback behavior: an SPA fallback MAY return HTTP 200 for an unknown path, while GitHub Pages custom 404 shells may return HTTP 404. The app SHALL resolve content paths client-side; fallback status SHALL NOT be represented as a reliable content-route 404.

#### Scenario: Direct content route
- **WHEN** a reader opens a public WordPress content path directly
- **THEN** the host serves the application shell and client-side routing resolves the public record

#### Scenario: Unknown route
- **WHEN** a path has no matching public WordPress record
- **THEN** the app displays a not-found state and documents the host-specific fallback status

#### Scenario: Static asset and discovery request
- **WHEN** a reader or crawler requests a real asset or configured discovery file
- **THEN** the host serves that file rather than the SPA shell

### Requirement: No automatic paid usage
Hosting and builds SHALL remain within configured free-tier limits without automatic paid enrollment, paid runners, or paid overage. GitHub execution and storage entitlements SHALL account for repository visibility. Quota exhaustion SHALL block publication visibly instead of silently incurring charges; existing WordPress/media hosting and domain costs remain separate.

#### Scenario: Private repository quota exhausted
- **WHEN** included GitHub Actions minutes or storage are exhausted
- **THEN** publication is blocked without paid execution and pending changes, including removals, remain visibly undeployed

#### Scenario: Static hosting limit exceeded
- **WHEN** an artifact exceeds the selected free plan's supported limits
- **THEN** deployment fails visibly without an automatic paid upgrade or automatic provider switch

### Requirement: No stale-content access paths
The static app artifact SHALL NOT contain WordPress post bodies, recipes, or comment snapshots. Runtime content SHALL be requested from public WordPress endpoints rather than recovered from old content artifacts or offline HTML caches. Application rollback SHALL NOT republish a content snapshot.

#### Scenario: Application rollback
- **WHEN** application code is rolled back after WordPress content changes
- **THEN** the rollback still fetches current public content and does not restore removed snapshot content

#### Scenario: Cached application shell
- **WHEN** a reader loads a cached app shell after WordPress content changes
- **THEN** the shell does not present embedded old post content as current

### Requirement: Public identity and CMS migration
Cutover SHALL preserve the public domain, legitimate legacy routes, public anchors, media paths, and feed access while moving WordPress behind a distinct CMS origin. CMS HTML SHALL be nonindexable without blocking public media indexing. Drafts and administration SHALL require actual access controls, not robots directives. Legacy media mapping SHALL not redirect recipe routes or permit open redirects.

#### Scenario: Legacy public media
- **WHEN** a crawler or reader follows an existing public upload URL after cutover
- **THEN** the image remains reachable through a path-preserving mapping and is not blocked merely because CMS HTML is nonindexable

#### Scenario: CMS and public identity
- **WHEN** a crawler requests CMS HTML and the corresponding public frontend page
- **THEN** the CMS HTML is nonindexable and the frontend metadata identifies the intended public URL without a redirect loop

### Requirement: Evidence-based launch acceptance
Production cutover SHALL require recorded checks of representative recipes, editorial pages, no-JavaScript use, media, metadata, consent, comments, real 404s, and publication/removal transitions on an authorized environment. Planning or static analysis alone SHALL not be reported as successful deployment, production comment submission, account approval, or live removal verification.

#### Scenario: Planning artifacts only
- **WHEN** only planning artifacts have been produced
- **THEN** deployment and live acceptance remain explicitly unexercised rather than reported as successful

#### Scenario: Authorized transition checks
- **WHEN** publication and removal are exercised in an authorized test environment
- **THEN** evidence identifies the environment, triggering revision, resulting release/status, direct URL responses, and relevant derived-output changes before those checks are claimed complete
