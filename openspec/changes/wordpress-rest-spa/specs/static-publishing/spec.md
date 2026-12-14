# Spec Delta

## REMOVED Requirements

### Requirement: Public-output change notifications
**Reason**: Runtime WordPress reads make WordPress-to-GitHub content-change dispatch unnecessary; publishing or removing content no longer requires an app rebuild.
**Migration**: The static app build publishes only application code and assets. Readers retrieve current public content from WordPress REST; retain manual/main code builds for app releases.

### Requirement: Authenticated minimal automation messages
**Reason**: The frontend release no longer consumes WordPress dispatches or sends deployment acknowledgements to WordPress.
**Migration**: Keep deployment credentials in GitHub/hosting secret stores and preserve the separate secrets-remain-private requirement; do not configure callback credentials or expose them in public output.

## MODIFIED Requirements

### Requirement: GitHub-controlled publication triggers
Source and deployment configuration SHALL reside in GitHub. Application releases SHALL build on pushes to `main` and manual invocation. Pull requests SHALL run checks without production deployment secrets or public content previews. Builds SHALL NOT require WordPress content retrieval, helper-plugin access, writes, or WordPress-triggered dispatch.

#### Scenario: Main push or manual build
- **WHEN** `main` changes or an operator requests an application release
- **THEN** GitHub Actions builds the static application shell and assets without requiring a WordPress content snapshot

#### Scenario: Pull request build
- **WHEN** a pull request runs checks
- **THEN** it receives no production deployment credentials and creates neither a production release nor a public preview containing WordPress content

### Requirement: Clean complete static output
Every app build SHALL create a clean static application shell and its required assets without embedding per-post HTML, snapshot data, or content-derived route files. Build success SHALL NOT depend on WordPress availability. Static assets and crawler-facing discovery paths SHALL remain independently reachable.

#### Scenario: Build without WordPress
- **WHEN** the app is built while WordPress is unavailable
- **THEN** the shell and application assets build without a content snapshot or partial content output

#### Scenario: Runtime content retrieval
- **WHEN** a reader opens a public content route
- **THEN** the static host serves the shell and the browser retrieves the current public record from WordPress REST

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

### Requirement: No stale-content access paths
The static app artifact SHALL NOT contain WordPress post bodies, recipes, or comment snapshots. Runtime content SHALL be requested from public WordPress endpoints rather than recovered from old content artifacts or offline HTML caches. Application rollback SHALL NOT republish a content snapshot.

#### Scenario: Application rollback
- **WHEN** application code is rolled back after WordPress content changes
- **THEN** the rollback still fetches current public content and does not restore removed snapshot content

#### Scenario: Cached application shell
- **WHEN** a reader loads a cached app shell after WordPress content changes
- **THEN** the shell does not present embedded old post content as current
