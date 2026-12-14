# Proposal

## Why

The static frontend is now a client-rendered app that reads public WordPress content and approved comments through REST at runtime. Guest comment writing should remain a separate, optional WordPress integration with explicit abuse prevention, moderation, privacy, and staging acceptance.

## What Changes

- Add a guest comment/reply submission capability that records comments through WordPress's native moderation pipeline.
- Provide a narrow WordPress endpoint and accessible frontend form with honest pending, accepted, rejected, and unknown-outcome feedback.
- Require server-verified Turnstile proof, bounded rate limiting, exact-origin CORS, public-post/comment-open validation, and approved same-post reply parents.
- Keep secrets, guest email, IP addresses, and moderation-only fields out of public responses and browser configuration.
- Integrate the form with the runtime-loaded public post and approved comment thread. Do not require generated comment snapshots or a frontend content build.
- Keep the guest-write endpoint optional for public content retrieval. Plugin installation and authorized staging acceptance are prerequisites only for this feature.

## Capabilities

### New Capabilities

- `wordpress-comment-submission`: Secure guest comment/reply submissions through WordPress moderation, including abuse protection, privacy, and accessible response states.

### Modified Capabilities

None. The existing `wordpress-comments` capability covers runtime approved-comment reads and display; this change adds guest writing as a separate capability and does not change the read contract.

## Impact

- WordPress helper plugin endpoint and server-side configuration, plus the browser-rendered frontend comment form and its submission feedback.
- The form uses the loaded public post ID and comment-open state. Reply choices come from approved runtime comments; a read failure does not authorize a reply. Top-level submission can remain available when the post is open even if comment reading is unavailable.
- Cloudflare Turnstile verification and site/secret configuration; Turnstile secrets remain only in WordPress server configuration.
- WordPress remains the only comment database and moderation authority. No separate comment store is introduced.
- Submission failures do not erase an already loaded approved thread. If the comment-read endpoint fails, the app shows the distinct runtime unavailable state; it does not fall back to a generated snapshot. Without JavaScript, the shell explains that content and comment interactions require JavaScript.
- Requires an owner-authorized WordPress staging site for CORS, anti-abuse, moderation, and end-to-end acceptance. The public comments GET route previously returned HTTP 404; production GET/POST behavior and CORS remain unverified. No production comments or live installation are authorized by this proposal.
