Plate Full of Yum Headless Content
==================================

What the plugin does
--------------------

This plugin adds WordPress-side REST features used by the Plate Full of Yum
frontend. It complements WordPress core and Mediavine Create; it does not
replace either system.

* Provides a bounded, read-only recipe directory endpoint: up to 24 recipes
  per page, with optional category filtering.
* Provides public approved-comment reads and optional guest-comment
  submission. Submission requires separate Turnstile configuration.
* Adds public SEO metadata and content-classification fields to core REST
  responses where configured and supported.
* Rewrites WordPress Core and Yoast sitemap URLs and RSS item permalinks to
  the frontend origin, and excludes Yoast noindex posts/pages.
* Includes optional publication status/acknowledgement hooks. These do not
  deploy the website unless protected server-side publication settings
  explicitly enable them.

The recipe route returns only published, password-free standard posts and
does not expose arbitrary post meta. It cannot create or edit recipes, change
WordPress settings, or access drafts.

Installation
------------

Test the update on a staging site first and back up WordPress files/database.

1. Obtain the updated `platefullofyum-headless` folder. Its root must contain
   `platefullofyum-headless.php`.
2. To create an uploadable ZIP from the project root, run:
   `cd wordpress && zip -r platefullofyum-headless.zip platefullofyum-headless`
3. In WordPress Admin, open Plugins > Add New Plugin > Upload Plugin, select
   `platefullofyum-headless.zip`, choose Install Now, then Activate. If ZIP
   upload is unavailable, upload the folder to
   `wp-content/plugins/platefullofyum-headless/` with SFTP or a file manager,
   then activate it under Plugins.
4. Add the exact frontend origin to `wp-config.php` (scheme and host only, no
   path or trailing slash), for example:
   `define( 'PFOY_PUBLIC_ORIGIN', 'https://platefullofyum.com' );`
   Keep this setting server-side.
5. Allow browser requests from the exact frontend origin on both WordPress
   REST and Mediavine Create REST. This plugin configures CORS only for its
   own recipe/comment routes; it cannot configure CORS for the Create API.

The recipe directory requires this plugin to be active. Ordinary public post,
page, taxonomy, and linked Create detail reads use their existing REST routes.
Comment features and optional publication hooks are separate; Turnstile and
publication secrets are not needed for recipe pagination.

Test the route at
`https://WORDPRESS-DOMAIN/wp-json/pfoy/v1/recipes?page=1&per_page=24`.
A successful JSON response includes `complete: true`, `items`,
`total_records`, and `total_pages`. If the frontend reports a CORS error,
confirm `PFOY_PUBLIC_ORIGIN` exactly matches its origin and check CORS on the
separate Mediavine Create API.

The plugin optionally registers `pfoy_content_kind` for editor-side
classification metadata. The browser app classifies cardless published
posts as articles; linked Create cards identify recipes after validation.
Pages use their WordPress core type and are read from `wp/v2/pages`.
Recipe cards are read through `GET /wp-json/mv-create/v1/creations/{id}`;
an embedded card must have `type=recipe` and link to the same post.

Compatibility and data sources
------------------------------

The static browser app requests published posts, pages, taxonomies, approved
comments, embedded media, and linked recipe cards from WordPress REST at
runtime. Content reads require anonymous GET access to the WordPress core REST
and Create REST endpoints; no WordPress credentials belong in the frontend.
Allow browser CORS from the exact public frontend origin on both REST services.
The app treats ordinary cardless posts as editorial articles; an embedded but
unavailable, invalid, or mismatched Create card fails closed as a recipe.

Recipe directory pagination
---------------------------

The plugin registers `GET /wp-json/pfoy/v1/recipes?page={n}&per_page={n}&category={id}`
for a bounded public recipe directory. `page` is a positive integer (maximum
999999); `per_page` defaults to 24 and is limited to 1–24; `category` is an
optional positive WordPress category ID. Invalid arguments are rejected by
the REST route. Search is deliberately not accepted: browse requests use this
route while the frontend retains the core posts REST collection for complete
title, excerpt, ingredient, and category searches.

Only published, password-free `post` records whose content contains a Create
recipe-card marker (`id="mv-creation-{id}"`, `class="mv-create-card"`, or
`data-mv-create-id`) are included. Results are ordered by publication date,
newest first, and category-filtered by WordPress's public category
relationship. Responses
contain `page`, `per_page`, `total_records`, `total_pages`, `complete: true`,
and `items` using the public WordPress posts REST representation required by
the frontend; arbitrary registered post meta is omitted. This endpoint does
not expose drafts, private/internal metadata, or other post types.

Browser CORS is granted only when the request origin exactly matches the
server-side `PFOY_PUBLIC_ORIGIN`. The recipe route allows GET and OPTIONS with
Content-Type headers, never credentials; successful recipe responses may be
cached for up to 60 seconds by browsers and 300 seconds by shared caches. It
does not change CORS behavior for other REST routes. Install and activate the
plugin as described above to register this endpoint. The browser user agent may use it for bounded
directory browsing and must continue using its existing complete posts
collection method for active searches.

The optional `pfoy_seo` field is a read-only projection of Yoast SEO's public
metadata surface on posts and pages and requires Yoast SEO 14.0 or later. It
includes only title, description, canonical, robots, Open Graph title and
description, and the first valid Open Graph image URL. If Yoast is unavailable, the field returns null and the app uses its safe
fallback metadata; it never fetches public frontend HTML. The field is
optional.

The plugin rewrites WordPress Core and Yoast post/page sitemap URLs and RSS
item permalinks to `PFOY_PUBLIC_ORIGIN` plus the WordPress permalink path.
It excludes posts/pages marked noindex by Yoast (`_yoast_wpseo_meta-robots-noindex`)
from those discovery outputs. Core sitemap and feed queries already exclude
unpublished/password-protected content; the plugin also drops non-public
records from sitemap entries. Configure the exact frontend origin in
server-side `wp-config.php`. Without a valid origin, sitemap entries are
omitted and the RSS feed is empty rather than advertising CMS URLs. WordPress
continues to own the sitemap/feed endpoints; the static app has no
content-derived sitemap or feed. Set `VITE_WORDPRESS_SITEMAP_PATH` to the
active WordPress sitemap endpoint if it differs from `/wp-sitemap.xml`.
See the official Yoast developer documentation:
https://developer.yoast.com/customization/apis/surfaces-api/


Public comments
---------------

The optional `GET /wp-json/pfoy/v1/comments?post_id={id}&page={n}&per_page={n}`
route provides approved comments to the browser frontend and reports comment
availability. The frontend reads comments at runtime rather than generating
comment snapshots. The plugin route is limited to published,
non-password-protected posts and pages. Custom post types outside the static
content contract cannot be read or commented on through these routes. Page
size is limited to 50. Each response includes public IDs, parent IDs,
sanitized author name/text/date, page totals, and whether comments are open.
Comment content is returned as plain text. When a reply's approved parent is
on a different page, `context`
contains the approved public ancestor(s) needed to render the reply. Nonpublic
targets return 404; closed posts remain readable, with `comments_open: false`.
Responses are marked `no-store`; clients must fetch every page and accept the
thread as current only after all pagination totals and reply relationships
validate. An incomplete or failed refresh is shown as unavailable instead of
presenting a partial thread as current.

`POST /wp-json/pfoy/v1/comments` accepts only `post_id`, optional `parent_id`,
`name`, `email`, `content`, and Turnstile `token`. It inserts through
WordPress's native comment/moderation pipeline. The response is `202` with
`accepted` and a `status` of `pending_review`, `approved`, or `not_public`,
reflecting WordPress's native decision; no content or private values are
returned. Replies require an approved parent on the same post. Closed posts
reject submissions. Requests are limited to five per IP-derived HMAC rate key
per hour. The plugin does not persist the raw IP for its rate limiter and does
not send the IP to Turnstile. It calls `wp_new_comment` without an explicit IP
override; WordPress Core or the hosting/proxy stack may retain request IP
metadata. Configure and document retention for those systems according to the
site's privacy requirements.

Set these constants in server-side `wp-config.php` (never in frontend code):

* `PFOY_PUBLIC_ORIGIN` — exact public site origin, e.g.
  `https://platefullofyum.com` (scheme and hostname, no path or trailing slash).
* `PFOY_TURNSTILE_SECRET` — Cloudflare Turnstile server secret.
* `PFOY_TURNSTILE_HOSTNAME` — required expected challenge hostname; the verified
  challenge hostname must match it; the Turnstile response action must be
  `comment`.

The static frontend separately needs the public Cloudflare Turnstile site key
in `VITE_TURNSTILE_SITE_KEY`; it is safe to expose in browser code and must be
configured for the frontend hostname. Never put the Turnstile secret in a
frontend setting. Leave the site key unset to keep guest submissions disabled.
The browser submits the challenge token with action `comment`; this plugin
verifies both the secret and action server-side.

Turnstile verification fails closed when the secret, hostname, or service is
unavailable. CORS grants only the exact configured origin, never allows
credentials, and is not a substitute for server validation or rate limiting.
Public comment projections exclude email, IP address,
user identity, approval/moderation data, and credentials. WordPress retains
guest email with the native comment record for moderation; this plugin does
not return or log it.

Moderation and recovery
-----------------------

Review submissions in the WordPress Dashboard's Comments screen. WordPress
applies the site's native discussion and moderation rules; approve or reject
pending submissions there. Pending and trashed comments are excluded from
public reads. Inserting a comment that WordPress
approves immediately, later approvals, approved edits, and deletions change the
live WordPress REST results. Publication dispatch and revision acknowledgments
are optional legacy integration; this static runtime frontend does not consume
them.

If submission feedback reports an uncertain network outcome, check the
WordPress Comments screen for the entry before retrying to avoid duplicates.
If the form reports pending review, wait for moderation rather than resubmitting.
The form retains the entered draft on all rejected or uncertain outcomes and
never inserts a pending submission into the visible approved thread. Unknown
server outcomes are not described as public acceptance.
When fresh reads fail, the frontend labels the discussion unavailable; verify
the endpoint and REST CORS configuration before treating it as current. Never test by submitting to production without explicit
owner approval.

The local implementation does not establish staging acceptance. An owner-
authorized staging WordPress site with this plugin installed, the exact
`PFOY_PUBLIC_ORIGIN`, Turnstile site/secret/hostname configuration, and access
to moderate a test comment is required to verify CORS, live pagination,
challenge rejection, rate limiting, and the full moderation cycle end to end.

This plugin also registers optional `pfoy_content_kind` and `pfoy_seo` REST
fields; the browser app does not require either field for recipe
classification, which comes from linked Create cards. `pfoy_seo` can supply
optional SEO metadata. The classification
field has allowed values `recipe` and `article`; it is available for public
`wp/v2/posts` reads as a read-only REST field. The underlying registered post
meta is not writable through REST. Its editor save handler checks its nonce,
post edit capability, autosave, and revision state. No other private post
metadata is exposed by this plugin.

Optional legacy publication lifecycle (not used by the SPA)
-----------------------------------------------------------

The runtime SPA does not use this publication API, request a WordPress
acknowledgement, or rebuild when content changes. Leave publication hooks
disabled unless a separate, owner-authorized integration explicitly needs them.

Set these values in protected `wp-config.php`; do not commit real values or
place them in browser-visible settings:

* `PFOY_PUBLICATION_ENABLED` — must be the PHP boolean `true`.
* `PFOY_PUBLICATION_GITHUB_REPOSITORY` — exact owner/repository configured for
  the production workflow.
* `PFOY_GITHUB_DISPATCH_TOKEN` — repository-scoped GitHub token with the
  permission required to create a repository dispatch.
* `PFOY_PUBLICATION_WORKFLOW` — exact GitHub Actions workflow name.
* `PFOY_PUBLICATION_ACK_SECRET` — random high-entropy secret of at least 32
  characters; configure the same value as GitHub Actions secret
  `PFOY_PUBLICATION_ACK_SECRET`.

Do not replace the placeholders with values until the repository, workflow,
credential and production account are supplied by the owner. The GitHub secret
and WordPress constant must be rotated together.

`GET /wp-json/pfoy/v1/publication/status` returns only the enabled flag,
monotonic desired/deployed source revisions, current outcome and fixed failure
codes. These legacy endpoints are not called by the SPA or current deployment
workflow. Repository dispatches contain only the revision and a bounded event
code, never content, drafts, comment data, or credentials.

`POST /wp-json/pfoy/v1/publication/ack` accepts only a timestamped HMAC-SHA256
signature over the exact JSON body. The signed body is bound to the configured
repository and workflow, source revision, GitHub run and attempt, checked-out
commit, and deterministic deployment identity. Timestamps outside five
minutes, non-idempotent replay attempts, mismatched revisions, identity
mismatches, or an older run attempting to replace a newer acknowledgement are
rejected. A newer verified code release may acknowledge the same
already-deployed content revision; this keeps code-only production pushes
green without permitting an older run to overwrite current release identity.
A success is recorded only
for the current desired revision and only after the workflow's public smoke
checks; failed release callbacks preserve the deployed revision. An
upload-followed-by-smoke-failure is marked failed with upload state so the
admin status warns that the live site may have changed.

The plugin advances revisions only when a public post/page, linked Create
card, referenced media, relevant public taxonomy/SEO metadata, or approved
comment projection changes. Draft-only edits, autosaves, revisions and pending
comments do not advance it. Card post types `mv_create` and `mv_creation` are
recognized by default; confirm the installed Create version's actual storage
type on authorized staging. If it differs, register the verified type with the
`pfoy_create_card_post_types` filter before enabling publication. No live
Create-card hook behavior has been verified here.

WordPress schedules dispatch attempts and retries failed GitHub API delivery
with backoff; if dispatch succeeds but no release acknowledgement arrives, it
retries notification later. A signed failed release is visible and stops
automatic retry until a new content revision or operator-triggered manual
rebuild. Configure a real host cron or WP-CLI scheduler to run due WordPress
events at least once per minute; visitor-driven WP-Cron alone is insufficient
for scheduled publish or retry when traffic is absent. Example command shape:
`wp cron event run --due-now --path=/ACTUAL/WORDPRESS/PATH`. Use the actual
hosting path and confirm the scheduler runs successfully before relying on it.

Runtime verification against the production or staging WordPress install,
Create storage hooks, host cron, GitHub repository, Cloudflare account/domain,
credentials, dispatch, callback, upload and public checks is pending. No live
write or production deployment was performed.
