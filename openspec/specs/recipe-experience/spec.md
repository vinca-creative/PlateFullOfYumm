# recipe-experience Specification

## Purpose

Give readers an accessible, calm, photography-led recipe experience with complete static content, usable cooking controls, and preserved discovery and search-engine entry points.

## Requirements

### Requirement: Complete static public pages
The static host SHALL serve an application shell; recipe, article, home, and archive content SHALL load from WordPress REST in the browser. The app SHALL show distinct loading, empty, not-found, and retryable unavailable states and SHALL NOT imply content is present in the initial HTML.

#### Scenario: JavaScript enabled
- **WHEN** a reader opens a public content route with JavaScript enabled
- **THEN** the app shell loads the public record and renders the validated content at the requested path

#### Scenario: JavaScript unavailable
- **WHEN** a reader opens a content route without JavaScript
- **THEN** the shell explains that JavaScript is required and does not claim to contain the recipe or article

#### Scenario: REST unavailable
- **WHEN** a required WordPress request fails while a route is loading
- **THEN** the app shows a retryable unavailable state and does not present a failed or partial response as current content

### Requirement: Preserved public routes and anchors
The frontend SHALL preserve public permalink paths, trailing-slash conventions, and supported anchors. The client SHALL distinguish a missing public record from an API failure. Static-host fallback status codes MAY differ by host and SHALL NOT be represented as a guaranteed route-level HTTP 404.

#### Scenario: Existing recipe deep link
- **WHEN** a reader requests an existing permalink with its recipe or article anchor
- **THEN** the host serves the app shell and runtime resolution displays the matching content at the preserved path with the anchor available

#### Scenario: Unknown or removed path
- **WHEN** a requested path has no matching public record
- **THEN** the app displays a useful not-found state without treating a host fallback response as proof that content exists

#### Scenario: Static fallback status
- **WHEN** a host serves the app shell for an unknown deep link
- **THEN** its HTTP status limitation is documented and is not described as a true content-route 404

### Requirement: Minimalist responsive editorial layout
The frontend SHALL present a compact masthead, warm neutral surfaces, olive accents, serif headings, readable body typography, and responsive photography. Navigation, article content, and recipe controls SHALL remain legible and operable on narrow mobile and wide desktop viewports without horizontal page scrolling.

#### Scenario: Narrow mobile recipe
- **WHEN** a reader opens a recipe at a 320 CSS-pixel viewport
- **THEN** its text, images, ingredients, instructions, and controls fit the viewport without clipped content or horizontal page scrolling

#### Scenario: Wide desktop recipe
- **WHEN** a reader opens the same recipe on a wide desktop viewport
- **THEN** the layout preserves readable text width and photography prominence without crowding the cooking content

### Requirement: Accessible cooking interactions
Loaded recipe pages SHALL provide an accessible jump-to-recipe link, ingredient checkboxes, and print action. Ingredient state SHALL NOT change authored quantities or instructions. The static shell SHALL explain that recipe interactions require JavaScript.

#### Scenario: Keyboard cooking workflow
- **WHEN** a keyboard user follows the jump link and toggles an ingredient checkbox on a loaded recipe
- **THEN** the recipe is reached, focus is visible, checkbox state is conveyed accessibly, and source quantities remain unchanged

#### Scenario: Existing rating summary
- **WHEN** the source supplies an aggregate rating
- **THEN** the loaded page displays it without presenting an unsupported rating-submission interaction

#### Scenario: JavaScript unavailable
- **WHEN** JavaScript is disabled
- **THEN** the shell explains the requirement and does not imply that recipe controls or printing of unavailable recipe content will work

### Requirement: Uncluttered recipe printing
Printed recipe output SHALL include the recipe title, authored ingredients and instructions, and relevant recipe notes while excluding navigation, advertisements, interactive controls, and live comment forms. Printing SHALL preserve readable ordering and avoid clipping recipe content.

#### Scenario: Printing a long recipe
- **WHEN** a reader prints a multi-page recipe
- **THEN** all ingredients, steps, and relevant notes appear in reading order without advertisements or clipped text

### Requirement: Static discovery and local search
Home, category, and recipe discovery SHALL use public runtime WordPress/Create data. Search SHALL preserve title, excerpt, ingredient, and category matching and distinguish loading, results, no matches, and incomplete or failed data. Search SHALL NOT require a generated `/search.json` snapshot.

#### Scenario: Matching search
- **WHEN** a reader searches for a title or source-backed ingredient in the complete public result set
- **THEN** matching public recipes are linked at their preserved paths

#### Scenario: Empty or unmatched search
- **WHEN** a complete search returns no matches
- **THEN** the interface distinguishes completed no-results from the initial search state

#### Scenario: Search unavailable or incomplete
- **WHEN** a required WordPress page or linked recipe card fails validation or cannot be fetched
- **THEN** the interface reports incomplete/unavailable results rather than a false no-results state

### Requirement: Search and social metadata fidelity
After a record loads, the browser SHALL set available title, description, canonical, robots, social metadata, and source-backed Recipe structured data consistent with visible content. The initial static document SHALL NOT claim to contain per-record metadata or schema.

#### Scenario: Loaded recipe metadata
- **WHEN** a recipe loads successfully
- **THEN** the browser document receives available metadata and Recipe structured data consistent with the visible card, including ratings or nutrition only when supplied

#### Scenario: Loaded editorial article metadata
- **WHEN** an editorial article loads
- **THEN** the browser document receives its available metadata without fabricated Recipe properties

#### Scenario: Static shell request
- **WHEN** a crawler or social preview reads the shell without executing JavaScript
- **THEN** the response is treated as a generic app shell, not per-record HTML, metadata, or Recipe structured data

### Requirement: Published discovery feeds
The sitemap and RSS feed SHALL remain reachable without browser JavaScript and SHALL contain only public frontend URLs, excluding nonpublic content and honoring indexability metadata where available. Their publication and canonical URL configuration SHALL NOT depend on a frontend content snapshot.

#### Scenario: Public discovery output
- **WHEN** a crawler requests the configured WordPress-owned or otherwise static sitemap or feed
- **THEN** it receives public frontend URLs without draft, private, CMS-duplicate, or noindex entries

#### Scenario: Runtime content changes
- **WHEN** WordPress content is published, edited, or removed
- **THEN** crawler-facing discovery is maintained by its configured owner independently of a frontend rebuild
