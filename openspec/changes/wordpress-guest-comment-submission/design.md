# Design

## Context

See `proposal.md` for scope. The frontend is a static client-rendered app: public posts and approved comments are retrieved from WordPress REST at runtime, not embedded as build-time comment snapshots. `CommentSnapshot.svelte` currently displays the runtime approved-comment response and an unavailable state; it is not a submission form. The plugin contains an optional `POST /wp-json/pfoy/v1/comments` route, but public endpoint behavior has not been accepted. The public approved-comments GET route previously returned HTTP 404.

## Goals / Non-Goals

**Goals:**

- Keep WordPress as the only comment store and moderator.
- Integrate guest writing with the runtime-loaded public post and approved comment data.
- Keep server-side eligibility, abuse checks, and native moderation authoritative.
- Ensure write failures do not erase approved comments already loaded in the current page.
- Keep client feedback accurate when comments are pending or a request outcome is unknown.

**Non-Goals:**

- Do not add a separate comment database, anonymous approval, or privileged account/comment actions.
- Do not make public content retrieval or static app builds depend on the guest-write endpoint.
- Do not introduce generated comment snapshots or a no-JavaScript comment fallback.
- Do not enable or test anonymous comment writes on production as part of implementation acceptance.

## Decisions

### 1. Use a narrow WordPress write endpoint

Reuse the plugin's dedicated comment endpoint rather than enabling anonymous writes on the general WordPress REST API. Accept only post ID, optional parent ID, name, email, comment text, and challenge token. Validate types and bounds, check the target post is currently public and comments are open, and require any reply parent to be approved and belong to the same post. Reject unsupported fields rather than silently accepting approval or identity overrides.

Use WordPress's native `wp_new_comment` pipeline so existing moderation, spam filtering, and site policy remain authoritative. Return only an accepted flag and a coarse visibility status (`pending_review`, `approved`, or `not_public`); never echo comment content, email, user identity, or internal moderation fields.

### 2. Fail closed on abuse checks

Verify a free Cloudflare Turnstile proof server-side, matching the configured hostname and `comment` action. Keep the Turnstile secret in protected WordPress configuration and expose only the public site key to the browser. Apply a bounded server-side rate limit before creating a comment. Missing configuration, invalid proof, verifier errors, and rate limits all reject without insertion.

CORS grants only the exact configured frontend origin and does not allow credentials. CORS is not an authorization or abuse-control mechanism; endpoint validation applies regardless of request origin. WordPress or its hosting/proxy stack may retain request IP metadata even if the plugin does not log the raw IP; document and assess that retention for the site.

### 3. Bind submission to runtime post and comment data

The form uses the loaded public post's WordPress ID and current `comments_open` value. The server rechecks current post visibility, comment-open status, and parent validity at submission time, so runtime client data cannot authorize a write by itself.

A top-level comment form may remain usable when the post is open even if the approved-comment read endpoint is unavailable. Reply choices require an approved parent from the runtime comment thread; when that data is unavailable, do not offer reply targets. Do not require a generated snapshot to render or submit the form.

A pending submission is never inserted optimistically into the approved thread. A successful or failed write response must not replace or clear comments already loaded in the current page. A later complete runtime read reflects moderation changes. If the GET endpoint fails, the comment view reports its own unavailable state; it does not present stale snapshot comments or an empty thread as current. Without JavaScript, the shell explains that page content and comment interactions require JavaScript.

Keep draft values after rejected or uncertain outcomes. Use explicit pending-review, accepted-public, rejected, and unknown-outcome messages. A network timeout is not proof that WordPress rejected the write; direct the reader to check before retrying rather than claiming success or silently resubmitting.

### 4. Staging-only end-to-end acceptance

Install the plugin on an owner-authorized staging WordPress site. Configure the exact frontend origin, Turnstile site key, server secret, and expected hostname in their proper locations. Verify valid pending submissions and moderation, challenge and rate-limit rejection, closed/nonpublic posts, invalid reply parents, CORS, private-field omission, and frontend feedback. Separately verify the approved-comments GET route used by the runtime thread. Do not create production test comments without explicit owner authorization.

## Risks / Trade-offs

- WordPress/core or hosting layers may retain request IP metadata; disclose retention and avoid claiming otherwise.
- A comment can close or its parent can be removed after runtime data loads; server validation rejects the stale submission.
- The public comments GET route previously returned 404. Runtime thread access, exact-origin CORS, and staging installation remain external prerequisites; a POST route does not make the approved-read route available.
- Runtime comment reads reflect moderation changes on a later complete read, not through a static-site rebuild or optimistic insertion.
