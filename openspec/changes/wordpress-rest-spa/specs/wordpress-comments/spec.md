# Spec Delta

## REMOVED Requirements

### Requirement: Readable static comment snapshot
**Reason**: The static frontend no longer embeds WordPress content or comment snapshots in generated HTML; approved comments load at runtime.
**Migration**: Use the runtime approved-comment display and paginated-read requirements below. When the read endpoint is unavailable, report comments unavailable rather than claiming a static snapshot is current.

### Requirement: Moderation-driven snapshot updates
**Reason**: Runtime comment reads make build-triggered snapshot refreshes obsolete.
**Migration**: Approved, edited, and removed comments are reflected on the next successful complete runtime read; no frontend rebuild is required for comment freshness.

## MODIFIED Requirements

### Requirement: WordPress-owned comment records
WordPress SHALL remain the authoritative comment database and moderation system. Public runtime comment views SHALL expose approved comments only and preserve their post association, parent-child relationships, public author name, date, and sanitized text. No separate comment database or browser-controlled approval state SHALL be introduced.

#### Scenario: Existing approved thread
- **WHEN** a public post has approved top-level comments and replies
- **THEN** its runtime thread preserves those records and reply relationships using their WordPress identities

#### Scenario: Nonpublic comment
- **WHEN** a comment is pending, spam, trashed, deleted, or otherwise unapproved
- **THEN** it is excluded from public runtime reads and views

### Requirement: Fresh paginated public reads
With JavaScript enabled, the frontend SHALL fetch approved public comments from WordPress for the loaded public post, retrieve all required pages, preserve stable identities and reply relationships, and distinguish loading, empty, complete, and unavailable results. It SHALL NOT represent a failed or incomplete read as an empty or current thread.

#### Scenario: Multiple comment pages
- **WHEN** approved comments span multiple API pages
- **THEN** the complete runtime thread preserves every valid record and reply relationship without duplicates

#### Scenario: Comment removed from public visibility
- **WHEN** a comment is absent from a successfully retrieved complete approved thread
- **THEN** the loaded view does not present it as an approved current comment

#### Scenario: Fresh read unavailable
- **WHEN** a required comment request fails, returns invalid data, or is blocked by CORS
- **THEN** the UI reports comments unavailable/incomplete and does not claim that the thread is empty or current

### Requirement: Eligible posts and valid reply parents
Comment reads and writes SHALL enforce the post's current public visibility. New submissions SHALL require comments to be open. Replies SHALL reference an approved parent on the same post. Closing comments SHALL prevent new submissions without hiding existing approved comments on an otherwise public post.

#### Scenario: Closed discussion
- **WHEN** a post remains public but its comments are closed
- **THEN** existing approved comments remain readable and new submissions receive an explicit closed-discussion rejection

#### Scenario: Nonpublic target
- **WHEN** a request targets a draft, private, deleted, trashed, scheduled, or password-protected post
- **THEN** fresh reads reveal no thread and submission is rejected without exposing nonpublic post content

#### Scenario: Invalid reply parent
- **WHEN** a reply names an absent, unapproved, or different-post parent
- **THEN** submission is rejected rather than attaching the reply to the wrong discussion

## ADDED Requirements

### Requirement: Runtime approved comment display
The frontend SHALL display only validated approved public comments returned for the loaded public post. It SHALL preserve public identity, parent relationships, author/date/text fields, and an explicit empty state while excluding email, IP address, and moderation data.

#### Scenario: Complete approved thread
- **WHEN** the public comment endpoint returns a complete approved thread
- **THEN** the loaded page displays each comment and attaches replies to their public parents

#### Scenario: Confirmed empty discussion
- **WHEN** the endpoint confirms a complete empty approved thread
- **THEN** the page displays an explicit empty-discussion state

#### Scenario: Unavailable comment endpoint
- **WHEN** the endpoint is unavailable or the response is incomplete
- **THEN** the page reports comments unavailable with a retry action and does not show a false empty state

### Requirement: Runtime moderation visibility
Approval, public edits, removal, spam assignment, and changes out of approved visibility SHALL be reflected by the next successful complete runtime comment read. Comment visibility SHALL NOT depend on a static-site rebuild.

#### Scenario: Moderator changes visibility
- **WHEN** a moderator approves, edits, or removes a comment
- **THEN** a later complete runtime read reflects the current public comment state
