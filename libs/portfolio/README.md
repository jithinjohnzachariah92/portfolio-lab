# @portfolio

**The personal profile site — served at `https://jz92.co.uk/`.**

A single scrolling page: a bold hero, then the career as a **sideways journey** (one card per
chapter, with a backdrop that changes between London and India as the story moves, latest first), then applied-AI
projects, toolbox and contact. The existing lab index lives at `/lab`.

## ADR-001 — Resume-first landing page with the lab as a sub-route

- **Status:** Accepted (22 Dec 2026)
- **Context:** `/` was the lab index (a card per demo). The site's job is now to present the
  engineer first and the demos second, and the domain is already in use for both.
- **Decision:**
  1. New feature library `libs/portfolio` (`ui` only), mounted at `/` through a thin route.
     It is deliberately **not** added to `@shared/registry`: the registry lists demos, and this is
     the site that links to them.
  2. The previous landing page moved unchanged to `src/app/lab/page.tsx` → `/lab`.
  3. Demos keep their existing URLs (`/admin`, `/profile-preferences`, `/receipt-scanner`,
     `/agent-demo`) and their `/api/*` routes. Only the index moved.
- **Alternatives considered:**
  - _Nest every demo under `/lab/<slug>`_ — cleaner URL space, but breaks shared links and
    requires touching every route and `fetch` path. Deferred; revisit if the URL space matters.
  - _Subdomain (`lab.jz92.co.uk`)_ — extra DNS/Vercel config and a second deployment story for
    no current benefit.
  - _Standalone repo / Tailwind / animation library_ — a second deploy and new dependencies for a
    page that needs none. This repo already has the Nx lib pattern and CSS Modules.
- **Consequences:** zero new dependencies; one Nx project; `/` no longer lists the demos
  directly (the portfolio links to `/lab`). Rolling back is restoring `src/app/page.tsx`.
- **Revisit when:** demos should be addressed under `/lab/*`, or the page needs content that
  changes often enough to justify a CMS.

## Content is data, not markup

All copy and figures live in `ui/src/content/content.json`; `content.ts` is the typed loader that validates it. Presentation never
contains a claim; changing the story or a number is a one-file edit and cannot break layout.

### Honesty and public-safety rules

Enforced in code by `content.test.ts` where a rule can be checked mechanically, otherwise by review.

- Percent results carry "reported" in their label (tested). The section lead states that all figures
  are self-reported and not independently audited.
- Distinguish **led / built / contributed**. Where a result belongs to a team or another
  domain, the `note` field says so.
- Nothing about unreleased work is stated as an outcome. The unreleased experiment and the award
  are not journey stations (a test enforces it); the award is a recognition line in the footer.
- Public-safe only (tested): no immigration status, salary, notice period, phone number, email
  address, internal project or experiment names, or internal revenue projections.
- A claim is only as strong as the vault allows: "200+ stores" is a platform footprint, not a
  per-change rollout; AI-generated code is described as AI-generated.

### Withheld content

These are in the vault but deliberately **not** published, pending the owner's explicit sign-off
that employer business metrics may be public (the vault's own guidance is not to publish
proprietary metrics without authorisation):

- Marketing opt-in experiment results (pilot and sign-up copy test) and the Advent Calendar
  campaign scale figures. `content.test.ts` fails if they reappear, so re-enabling is a deliberate
  two-step edit: add them to `content.json`, then update that test.
- The name and planned date of the unreleased post-sign-up experiment.
- Email address and town: the page shows LinkedIn, GitHub and npm only, and "Based in the UK".

### Still published — needs the owner's explicit OK before deploy

The 40% fewer reconciliation requests, 35% LCP improvement, and 10 pages / 4 engineers figures are
still shown. They are engineering-performance and scope claims that appear in the vault's own
candidate-reported metric bank (used in CVs), unlike the commercial campaign and experiment data
above. They are still employer-derived, so the owner should confirm they may be public. To withhold
them, delete the `metrics` entries on the `pay-with-me`, `london` and `profile-speed` stations and
drop the matching assertion from `content.test.ts`. The `rendering` and `incident` stations are
employer-derived architecture and incident lessons, kept generic (no routes, ticket IDs or exploit
detail, and the incident card says I was one of several engineers). Delete either station to withhold
it. Both need the owner's sign-off: `rendering` states a failure mode and the cache TTL, and
`incident` pairs an employer with a caching defect. The incident is undated in the vault, so its
year label is "In production" and its position in the list implies no date.

## Content file

`content.json` holds the words and figures; `content.ts` holds the types and `parseContent`, which
checks the file once when the module loads. A bad edit (an unknown `scope`, `setting` or `color`, a
missing, empty or misspelt field, a non-array list, no stations) throws an error naming the field, for example
`content.json: stations[2].scope must be one of: …`, so it fails `next build` and the tests rather
than reaching a visitor. The JSON is bundled at build time, so changing it needs a rebuild; there is
no runtime file or network read. Things JSON cannot say in a comment:
- `careerStart` (`YYYY-MM`) drives years of experience: `{years}` in `profile.subline` and in hero
  stat values becomes the whole years completed since then. The `/` route regenerates daily
  (`revalidate` in `src/app/page.tsx`), so the number moves on without a deploy; the first visit
  after a day passes can still get the previous copy.
- `stations` is in display order, latest first, oldest last; the journey, backdrop and HUD follow it.
- `where` is where I was based at the time, not necessarily where the employer or client is.
- The `incident` station is undated in the vault, so its `year` is a label, not a date, and its
  position implies none.

## Structure

```
libs/portfolio/
├── project.json
└── ui/src/
    ├── index.ts                         # public API: PortfolioPage, generatePortfolioMetadata
    ├── assets/avatar.jpg               # portrait: no EXIF, GPS or XMP; may carry C2PA content credentials
    ├── content/content.json             # the content (the only file most edits touch)
    ├── content/content.ts               # types + validation + loader (exports the typed content)
    ├── content/content.test.ts          # guards for public-safety and honesty rules
    ├── components/
    │   ├── Journey.tsx                  # client component: modes, position, active station
    │   ├── Journey.module.css
    │   ├── useSidewaysGestures.ts       # pinned mode: trackpad and swipe -> page scroll
    │   ├── Scenes.tsx                   # Kochi, London and star silhouettes (decorative SVG)
    │   ├── CompactHeader.tsx            # client component: the slim bar after the hero
    │   └── CompactHeader.module.css
    └── pages/
        ├── PortfolioPage.tsx            # server component, composes the sections
        └── PortfolioPage.module.css     # design tokens live on .page
```

Route wrappers (no logic): `src/app/page.tsx` → `@portfolio/ui`; the old index is
`src/app/lab/page.tsx`.

## Behaviour and design decisions

- **Server component by default.** Only `Journey` (scroll and resize observation) and
  `CompactHeader` (an `IntersectionObserver`) are client components.
- **Two scroll modes, one markup.** `pinned`: the section sticks to the viewport and vertical scrolling
  turns a ring of cards. `native`: an ordinary
  horizontally scrollable row with scroll-snap. `native` is the server-render and no-JavaScript
  state, so the content is always reachable; `pinned` is only used when motion is allowed **and** the
  tallest card plus the HUD fits the viewport, otherwise cards would be clipped on short screens.
- **Sideways gestures in pinned mode.** Nothing scrolls horizontally when pinned, so a trackpad,
  Shift+wheel or touch swipe is translated into the page scroll that already drives the cards (one
  source of position). It stops at the first and last card; at either end the browser's own gesture,
  such as swipe to go back, still works. A touch swipe settles on the nearest card. Vertical panning
  and pinch-zoom stay with the browser, and while the page is zoomed in every gesture does, so an
  enlarged card can be panned in any direction. See `useSidewaysGestures.ts`.
- **Card width follows the window's shape.** On wide but short windows (a laptop minus the browser's
  bars) cards are wider, so they are shorter and pinned mode still fits.
- **The backdrop follows content, not scroll position.** The station nearest the centre of the
  screen decides `data-setting` (`india` or `london`, from `content.json`), so reordering or adding
  stations can't desynchronise it. In the native row the two places cross-fade; on the ring they
  revolve (below). The row is padded so the first and last cards can sit exactly centred; every
  station is centred, or at the front, precisely when its tick meets the progress meter.
- **The ring.** In pinned mode the cards stand on a 3D ring (CSS transforms, no library): one card's
  width of scroll or swipe turns it by one card. The ring slows as each card
  comes to the front and never stops responding; it also glides after the scroll position (`GLIDE_MS`
  in `Journey.tsx`), so a stepped mouse wheel still turns it smoothly. A card exactly at the front has
  no transform left, so its text is flat and sharp. The scenery stands on a wider ring: London (moon, stars, skyline) swings away as Kochi (sun,
  nets, palms) comes round, following the scroll position
  between the two stations.
- **Collapsing header.** `CompactHeader` is a slim fixed bar that slides in once the hero has scrolled
  off the top and out again when you return. It sits inside the hero's `<header>` (still one banner
  landmark) and is driven by an `IntersectionObserver` on that hero: no scroll listener. Hidden it is
  `visibility: hidden`, so it is not focusable or announced; without JavaScript it never appears.
  Focusable elements get `scroll-margin-top` so keyboard focus is never hidden under it; section anchors already start with 5rem of padding. It is hidden in print.
- **Scope.** Every station carries a `scope` that says how far the work reached (Foundations, An app,
  A team, A product area, An initiative). It describes reach, never ownership; there is deliberately
  no "platform" label (tested), because the vault warns against implying platform ownership. Stations
  follow problem, the call I made, the trade-off, then evidence.
- **Scenes.** `Scenes.tsx` holds original minimal silhouettes: Kochi (Chinese fishing nets, palms,
  a boat, backwater) and London (Elizabeth Tower, London Eye, Tower Bridge, the Shard, the Gherkin,
  the Thames, stars). They are decorative (`aria-hidden`), coloured from CSS and, in the
  native row, drift slightly with scroll progress. Not traced from any photo or artwork.
- **Mode changes are conservative.** The fit check measures the real stage (a `100svh` probe) and the
  real HUD height instead of assuming a budget, with hysteresis (needs 24px spare to enter pinned,
  any shortfall to leave). The mode only flips while the section is still below the viewport, so the
  layout never switches under a reader; a reduced-motion toggle is the one forced exception.
  Both are re-measured on resize and when a card changes size (a late font, larger text); if the cards changed width, the
  scroll position is moved with it so the reader stays on the same card.
- **Focus.** The native scroller shows a ring in the setting colour (cream on London) drawn inside the
  stage; the stage uses `overflow: clip` so find-in-page or focus cannot scroll it.
- **`where`** is where I was based at the time, not the employer's or client's location.
- **Reduced motion.** With `prefers-reduced-motion: reduce` the page uses the native snap row, the
  backdrop still changes (instantly, no fade), and nothing is pinned. Note that `globals.css` sets
  `html { scroll-behavior: smooth }` site-wide, so the "Follow the journey" anchor still scrolls
  smoothly; that file is outside this feature and was not changed. The preference is also watched
  live, so toggling it switches mode.
- **Print.** The ring, backdrop and HUD are screen-only; printing or saving as PDF lays the cards out as a
  flowing grid.
- **Scroll cost.** One passive listener on the active scroller, throttled with
  `requestAnimationFrame`, plus a few more frames while the ring is still catching up. Each value is
  written on the one element that uses it and registered as non-inheriting (`@property`), and the
  cards and scenery only change transform and opacity, so scrolling neither lays them out nor redraws
  them. React state changes only when the active station changes (about ten times per pass), never per
  frame.
- **No new dependencies, no global CSS.** CSS Modules only; fonts come from the root layout
  (`--font-geist-sans`).
- **Accessibility.** Real landmarks (`header` and `footer` sit outside `main`, so they expose
  banner and contentinfo roles), one `h1`, labelled sections, a valid ordered list for the timeline
  (the decorative backdrop and HUD are siblings, not children of the `<ol>`), focus rings that are visible on
  both light and dark surfaces, decorative elements `aria-hidden`.

## Adding or changing content

Edit `ui/src/content/content.json`:

| To change                  | Edit                                                                                                                                                        |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A career chapter           | an entry in `stations` (order is display order; `color` for the accent; `setting` (`india`/`london`) picks the backdrop; `where` is the HUD location label) |
| A project card             | `labProjects`                                                                                                                                               |
| Hero line, links           | `profile`                                                                                                                                                   |
| Hero stats / toolbox chips | `heroStats` / `skills`                                                                                                                                      |

## Checks

```bash
npx tsc --noEmit                                                  # types
npx next lint --dir src --dir libs/portfolio                      # lint
npx tsx --test libs/portfolio/ui/src/content/content.test.ts      # content guards (no new deps)
npm run build                                                     # production build
```

`project.json` has no `lint` target on purpose: `nx lint <lib>` currently fails for every library in
this workspace (including the existing `admin`) because Nx cannot load the `@nx/react/plugin`
plugin while building the project graph. That is unrelated to this code, so use `next lint` as above.
Fix the workspace plugin first, then add a `lint` target here like the other libs.

`tsx` is not a workspace dependency, so `npx tsx` fetches it from the registry on first use (the
existing `evals` scripts do the same). It needs network and is not version-pinned; pin it if the
guard test becomes part of CI.

## Known limitations

- If the viewport shrinks while the reader is inside the pinned section (phone rotation), the mode
  cannot flip without moving the page under them. The flip is deferred until the section is below
  the viewport again, and meanwhile a card taller than the stage scrolls inside itself.
- Hydration changes the section height (about 750px server-rendered, about five screens once
  pinned). Opening a link to a section below the journey scrolls there again once pinned. A
  scroll position the browser restores on reload is left alone and can be off, as the page was still
  short when it was restored.
- Pinned mode is roughly five screens of vertical scrolling with no skip control (End and Page Down
  still work). The HUD sits on a soft scrim so its label stays readable over the silhouettes. The crossfade is 0.9s, so contrast is transiently lower mid-fade (meter and ticks fade with it); it is instant
  under reduced motion.

- The repository has no unit or end-to-end test runner and adding one is a dependency decision, so
  there are no component or browser tests committed. The page was verified by type-check, lint,
  the content guards above, a production build, and an ad-hoc browser smoke check (desktop and
  phone widths, no-JS, reduced motion) that is not part of the repo.
- `/` previously showed the lab index; anything linking to it as "the demos page" should point to
  `/lab`.
- Figures are self-reported and sourced from a private career document; they are not independently
  audited.
