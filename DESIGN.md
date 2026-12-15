# Aldente AI website: design system

The system lives in code. This file states it in words.

- Tokens: `src/styles/global.css`
- Shared components: `src/components/ui/`
- Enforced by: `tests/unit/design-system.test.ts` (part of `npm run verify`)

## Character

Bold and plain. A dark ground, one orange accent, heavy headings with a muted second line, real product footage.
The chrome stays quiet. Colour and motion go to the product: footage, product screens, key numbers, actions.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#0b0b0b` | The dark ground |
| `--surface` | `#151515` | Cards and panels on dark |
| `--surface-2` | `#1f1f1f` | A step up: tags, inner tiles |
| `--line`, `--line-card`, `--line-strong` | `#2b2b2b`, `#363636`, `#636363` | Dividers, card edges, control edges |
| `--ink`, `--ink-2`, `--ink-3` | `#f1f1f1`, `#b3b3b3`, `#898989` | Text: primary, secondary, muted |
| `--accent` | `#e05634` | Actions, the current item, key numbers |
| `--accent-fill`, `--accent-fill-hover` | gradients | The primary button's fill and its hover |
| `--accent-deep`, `--surface-orange` | `#b52c0b`, gradient | Large orange grounds, white text on them |
| `--ok`, `--ok-deep` | `#4fbf85`, `#147a43` | "Verified" and "ready" states |
| `--paper`, `--paper-card`, `--paper-ink*`, `--paper-line` | | The light tone |

Sections take one of four tones: `tone-dark`, `tone-surface`, `tone-paper`, `tone-orange`.
A tone sets local roles that components read: `--fg`, `--fg-2`, `--fg-3`, `--fg-accent`, `--card`, `--card-line`, `--tag-bg`, `--tag-fg`, `--tone-bg`.
Rules:

- Neighbouring sections never share a tone. One case stands apart: an inner page's hero takes the ground of the section right under it, and the two read as one opening (the pricing hero is paper because the plans are).
- Components read the roles, not the raw colours, so they work on every tone.
- No colour is written by hand in a component. Plain black or white with an alpha is allowed for shadows, backdrops and masks; a tint of a token is written as `color-mix(in srgb, var(--accent) 35%, transparent)`.
- Orange marks actions, the current item and key numbers. Icons and decoration stay neutral.
- Another company's logo keeps its own colours, and they live in its file (`src/assets/integrations/`), never in a stylesheet. It stands on a paper tile, the ground its colours were made for.
- Selected text on an orange ground is white with deep orange letters; elsewhere it is the accent.
- No coloured left bar on cards. No colour gradients on text. No coloured glows on controls.
- No dividing rules between sections, between blocks of a section or between the items of a list: space and the step in tone set them apart (owner, 2026-11-25; the inner pages follow since 2026-11-30). A current tab is a filled pill, not an underline. Rules that stay: between the FAQ questions, in the footer's grid, under the sticky header, between the sections of a legal page, and inside a card or a product drawing where a line belongs to the thing drawn (a plan card's list, a total, a table row).
- Text keeps WCAG AA on its ground (4.5:1, large text 3:1).
- The home hero stands on the same burning orange as the other orange sections (`--surface-orange`), and its glow moves through that orange (`src/lib/ember-palette.ts`): orange, never red-brown (owner, 2026-11-17). White text keeps its contrast because the copy has its own ground over the glow (`--surface-orange-shade`, drawn by `hero-backdrop::after`): 4.5:1 for the small lines and the buttons, 3:1 for the headline. `node tools/contrast.mjs` measures the real contrast over the moving glow; `tests/e2e/rhythm.spec.ts` guards a still frame.
- The accent and the green are written once, in the tokens. A component never repeats their values, in hex or in rgb.
- A gradient keeps a plain shape: no `min()`, `max()`, `calc()` or `clamp()` in its size or position. Chromium drops such a declaration without a warning, and the page then differs between browsers.

## Type

One family, Allo (owner, 2026-12-04; Onest before it). Geist Mono only for camera readouts, through `--font-mono`.

### The family is flexible

Allo ([allo.joshpuckett.me](https://allo.joshpuckett.me), SIL Open Font License) is one variable file with three axes. The owner chose it for this range: one family gives many looks, so the website, decks, pictures and films can each take the setting that fits their purpose and style, and still read as one brand.

| Axis | Range | What it does |
| --- | --- | --- |
| Weight, `wght` | 100 to 900 | Thin to Black, and every value between |
| Roundness, `ROND` | 0 to 100 | 0 is Sharp: square corners and stroke ends. 50 is Friendly, the file's default. 100 is Round. Every value between works. |
| Optical size, `opsz` | 9 to 32 | Text forms for copy, Display forms (drawn and spaced for headlines) from 32 px. The browser sets it from the type size. |

The family also has stylistic sets (a single-storey a, open figures, forms that tell I, l, 1 and 0 apart), tabular figures, fractions, typed arrows, capital forms and Cyrillic.

Do not read the font from one setting. Sharp at weight 800 and Round at weight 400 look like two typefaces; both are Allo.

- The website's setting is Sharp: roundness 0, weights 400 to 800.
- Another format (a deck, a social picture, a film, print) takes the released variable file and sets the axes for its own purpose. It can be rounder, lighter or heavier than the website.

### The website's file

The released file is about 950 KB, most of it the roundness axis. The site ships a cut of it, under 100 KB: `src/assets/fonts/allo-sharp-latin.woff2`, made by `tools/font/cut-allo.py`. The manifest beside it (`allo-sharp-latin.json`) lists what the file holds.

- Roundness is fixed at 0 in the file. `font-variation-settings: 'ROND' …` does nothing on the site. Another roundness on the site is a new cut (`--roundness N`) and a new `@font-face`, by the owner's word.
- Weight 400 to 800 and every optical size. Leave `font-optical-sizing` alone.
- Latin, arrows, a few math signs and marks. A character outside the cut falls back to a system font, so add it to the cut first. `tests/unit/font.test.ts` fails on such a character.
- Kerning, ligatures, contextual forms, typed arrows (`->` in copy becomes an arrow), tabular figures, capital forms, the slashed zero. The stylistic sets and fractions stay in the released file only.
- The share image (`tools/og/og.html`) loads the same file.

### Scale

| Token | Size | Role |
| --- | --- | --- |
| `--step-h1` | 44 to 72 px | Every page's H1 |
| `--step-h1-split` | 49 to 68 px | A page H1 that shares its row with media |
| `--step-h2` | 32 to 52 px | Section titles, the closing band |
| `--step-stat` | 28 to 40 px | Every figure: result tiles, a product's result |
| `--step-statement` | 24 to 40 px | One large sentence that carries a page |
| `--step-h3` | 22 to 28 px | Sub-section and large card titles |
| `--step-h4` | 20 to 22 px | Card titles, FAQ questions |
| `--step-lead` | 18 to 22 px | Hero and section leads |
| `--step-body` | 17 px | Body copy |
| `--step-ui` | 16 px | Buttons and form controls |
| `--step-small` | 15 px | Secondary copy, nav, captions |
| `--step-label` | 13 px | Labels, tags, metadata |
| `--step-mock`, `--step-mock-s` | 12 px, 11 px | Text inside drawings of product screens only |

Rules:

- Components never write a size of their own. A phone cap is written as `min(var(--step-…), Nvw)`.
- Weights: 400 body, 500 secondary copy, 600 labels and controls, 700 headings and numbers, 800 the page title. Nothing else.
- The page title (`h1`) takes weight 800 from one rule in `global.css`. No component writes 800, and no page title sets a weight of its own.
- Headings: weight 700, the second line in `--fg-3`. A page title and a section title end with a period. A card's title and a heading inside a legal page are labels and take none.
- Tracking comes from three tokens. Allo is spaced for reading, so only large type is pulled together; copy, labels and controls take no tracking.

  | Token | Value | Role |
  | --- | --- | --- |
  | `--tracking-display` | -0.02em | Page and section titles, the largest figures. Always with `word-spacing: var(--word-display)` (0.06em), so the words stay apart. |
  | `--tracking-heading` | -0.012em | Sub-section titles, figures, one large sentence |
  | `--tracking-title` | -0.006em | Card titles, FAQ questions, quotes |
- No numbers in headlines. Numbers live in result tiles and the lead under a heading.
- Every figure is set in `--step-stat`, one size on a page, always under the section heading. A figure never takes a heading step.
- Sentence case everywhere.
- A section title gives the reader something: the point, the consequence or the reason. It never just names what the section holds. One sentence, the second half muted.

## Spacing

There are no spacing tokens. Layout uses the 4 px grid directly:

`4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64 · 80 · 96`

- 1 px and 2 px are for hairlines and optical nudges.
- Offsets that centre or overlap things are computed (`calc`, negative values).
- Section rhythm comes from tokens: `--section-y` (72 to 152 px), `--section-gap` (40 to 64 px, heading to content), `--gutter` (20 to 48 px), `--container` (1280 px).
- Air over size. Space does the work that large type used to: a section's space above and below is about three times its heading's size (reference: openai.com).
- A hero: 56 to 104 px above the copy, 24 to 32 px between its lines, 56 to 88 px before the product panel, `--section-y` below. The panel still starts on the first screen.
- A section fits one screen where its content allows (the integrations field does on a desktop). Compact a section before letting it run past the screen.
- `tests/e2e/rhythm.spec.ts` checks the hero's air, the section step, the figure size and the integrations field's height.
- Card padding: `--card-pad-s` 16 px, `--card-pad-m` 20 to 28 px, `--card-pad-l` 20 to 32 px.
- Touch targets are at least 44 px tall. A control drawn smaller (a hero tab inside its bar) extends its target to 44 px.

## Radius

| Token | Value | Use |
| --- | --- | --- |
| `--radius-xs` | 4 px | Small marks inside drawings: bars, chips. The paper edge of a photo print |
| `--radius-s` | 8 px | Tags, inputs, small tiles, icon wells |
| `--radius-m` | 16 px | Compact or nested cards |
| `--radius-l` | 24 px | Standard cards |
| `--radius-xl` | 32 px | Large panels |
| `--radius-pill` | 999 px | Buttons, pills, thin bars |

An inner corner is the outer radius minus the padding between them: `calc(var(--radius-l) - var(--card-pad-s))`.

## Components

| Component | Use |
| --- | --- |
| `Button` | Variants: `primary` (orange gradient), `secondary`, `dark`, `link`. Sizes: `sm` 44 px, `md` 48 px, `lg` 56 px. One primary action per section; the sticky header and the sticky booking button carry the standing one. The plan cards on the pricing page are the one place with more: each plan a chain buys carries its own booking button, and the Aldente MCP/API card takes the `dark` button, because its action is not a booking. The booking action reads "Book a live demo" everywhere; it shortens to "Book a demo" where the row would not fit: in the header under 420 px. The home hero has this one button and no other (owner, 2026-11-27: the film under it is the demo, so "Watch it work" is gone). |
| `Card` | Every boxed surface. `as` div, li, article, section or figure; `pad` s, m, l or none; `radius` l or xl. Recolour it through the roles (`--card`, `--card-line`, `--fg`). Never nest a Card in a Card. |
| `SectionHeader` | Every section title: a pill, the claim, a muted second line, an optional lead. It stands at the start of its row; `align="center"` puts it in the middle, for a section whose content is centred under it (the integrations field). |
| `ProductPill` | Names the product a section belongs to, or a plain topic. A plain pill may carry an icon (`icon`), as "For restaurant chains" does in the home hero. On orange the pill is a dark chip and its icon takes the ink. |
| Customer results | Three equal cards, one per product: the pill, the figure with its unit, one short line, then the operator's words on the section's ground. The lines and the quotes are kept close in length so the cards end level. |
| `Faq` | Questions as native `details`, under a `SectionHeader`. |
| `FeatureList` | A short list of features: an icon in a tile, the name and, only where it adds something, one line. 20 px between items, no rules. `layout="row"` sets the items side by side in equal parts from 640 px; on phones a row is a column again. In a row, a name alone stands level with the middle of its tile and breaks into even lines; where the items carry a line, the name stands level with the tile's top and the items stand 24 px apart. The order sheets list names alone (owner, 2026-11-27: less text): in a row under the clip, and from 1360 px one under another below the promise, 12 px apart (owner, 2026-12-01; the `landscape` sheet sets this). The Aldo sheet keeps a line under each. |
| `Sheet` | A product on one sheet: a `Card` (radius `xl`, padding `l`) whose parts stand on one grid, so the edges of the words meet the edges of the clip. Five parts in one order, in the markup and on a phone: head (the pill and the title), media (the clip), features (a `FeatureList` row), foot (the one statement at the foot: a measured number, example questions, who it is for), link (the one action). A part with no content is left out. 24 px between the parts and between sheets. The clip takes `--radius-m` on the video itself and has no frame. The clip's shape sets the grid (`shape`): |
| | `landscape` (the order sheets): from 1000 px the words stand in four parts of twelve (never under 320 px) and the clip in eight; the head is level with the clip's top and the foot with its bottom; under the clip the features, the link level with them. From 1360 px (owner, 2026-12-01: "put those three bullets lined up under the title") the first column carries all the words, in three parts of ten: the head, the features one under another, the foot, the link close under it. The clip stands alone in seven parts, from the sheet's top to its foot: the head is level with its top and the link's words stand on its last line; the space the words leave free stands above the foot. Under 1360 px the words would be taller than the clip, so the strip stays. From 640 px one column, the foot and the link on the last line. |
| | `portrait` (Aldo): from 1000 px the words stand in seven parts and the tall clip in five, from the sheet's top to its foot; the features follow the head; the foot and the link share the last line, level with the clip's foot. From 640 px one column. |
| | `panorama` (Aldente MCP/API): the clip is as wide as the sheet; the head stands above it and, from 640 px, the foot and the link share one line under it, the link at the clip's right edge. |
| | `stage`: a light clip (a white Slack window) stands in the middle of a dark stage that fills the media cell (`--bg`, `--radius-m`, the window `--radius-s`). The mat is 16 to 24 px and the same on every side where the words are not taller than the clip. On phones the mat is 8 px. |
| | Where the foot and a text link share a line, the link's words stand on the foot's last line (the link is 44 px tall for the finger, so it is set 12 px down). Phones: a sheet runs to 8 px from the screen's edges, the clip to 8 px from the sheet's (corner: the sheet's radius minus 8 px), the words 20 px from the sheet's edge, the link under the foot. |
| Home chapters (v2 prototype) | Three chapters, each led by its clip. Every order: a `SectionHeader` on the ground, then one `landscape` sheet per product (Tab, Verify, Dispute) with an h3 promise and a measured figure in `--step-stat`. Aldo: one `portrait` sheet with a stage; its head is the section's `SectionHeader`, its features are Search and Playbooks, its foot three questions a manager types. Aldente MCP/API: one `panorama` sheet; its head is the section's `SectionHeader`, its foot says who it is for, its link is the one `secondary` button. A chapter with one product has no header outside its sheet. No shadow under a sheet: on a dark ground depth comes from the step in surface and the hairline. |
| Plan grid (pricing, v2 prototype) | One card for each set of products, in the products' order, then Enterprise (`PlanGrid`, `src/data/pricing.ts`): Aldente Tab, Aldente Verify + Dispute (the one featured card, on the dark ground), Aldo, Aldente MCP/API, Enterprise. Names come from the product list. A card has a name, one line, one button and a list of four or five lines; the cards of a row share their rows through subgrid, so names, buttons and lists line up. One column on phones. Two from 640 px, where the fifth card takes the full row and sets its list in two columns. From 1024 px the three product plans share the first row and the two wide plans (MCP/API, Enterprise) share the second. No price, no badge, and no line that says one plan comes with another. A wrapped line breaks into even halves (`text-wrap: balance`). |
| `Header` | The current page's entry carries a 2 px accent underline, and so does the menu that holds it. A link to a part of the home page (Aldente MCP/API) is never marked, so the home page marks nothing (owner, 2026-11-30). |
| Home hero (v2 prototype) | The headline, two plain lines for what a chain gets, and one button, "Book a live demo". From 1100 px it is a split (owner's pick, 2026-11-27): the words at the start of the row in five parts of twelve, set to the left, the headline in `--step-h1-split` on three lines; the film beside them in seven parts; both centred on one line, with the same air above and below (64 to 96 px), so the hero and the customer logos under it fit a desktop's first screen. The copy's deeper ground moves under the words (`--surface-orange-shade-split`). Below 1100 px the words stand centred over the film, the headline in `--step-h1`. The live site's hero (a pill for the audience, one line per product) is the older form. |
| Integrations field | The systems a chain already runs, as logos and nothing else (`Integrations`, `src/data/integrations.ts`): a centred title, then paper tiles on a plane that tilts away from the visitor. The far row is drawn smallest, the near row largest, and the nearest row fades out within itself. One vendor logo to a tile, the vendor's own file in its own colours; no mark of ours, no lines, no captions. Six tiles a row in three rows from 1100 px, three a row from 600 px, two a row on phones. The plane's sizes are all multiples of its width, so the picture is the same at every size. |
| Customer logos | A moving row in one light tone (`ProofBar`), six customers, the larger chains mixed with the newer ones. A colour logo is first made into one-tone artwork on a transparent ground. The orders line stands still above the row on every screen; only logos move. Still and wrapped with reduced motion. |
| News bar | Orange on every page, the same sentence on every screen. Below 768 px it runs past as a news line and "Learn more" stays in place; with reduced motion it stands still and wraps. |
| Sticky booking button | “Book a live demo” with a calendar icon, in the bottom right corner of every page but the booking page (`BookDemo`). It is the orange booking button in a dark capsule of its own (4 px of `--bg` around it and a soft black shadow), so it reads on orange, paper, dark and footage alike. A click opens Calendly's calendar in a panel that rises from the same corner; on phones the panel lies across the bottom of the screen. The calendar is the booking page's own block (`Scheduler`) and loads only when it is opened. The button waits while the cookie question stands in its corner, and steps aside for the closing booking band and the footer. Under the header and its menu, over the page. |
| Hero film player (v2 prototype) | The hero's film as a player built in the page (`HeroMedia`, `src/data/film.ts`, `src/scripts/film-chapters.ts`). The footage fills its own rounded shape (the radius and the shadow are the video's, so the keyboard's focus ring shows outside it); no dark frame is drawn around it and no card stands on it (owner, 2026-11-27). The chapter bar under the footage is light and plain: words on the hero's own ground, 32 px tall with 44 px tap targets, no capsule, no icons, no dots, no line. The current chapter is the one white pill in the row; a click on a name jumps the film. The bar fits itself to the player's own width (a container query), because the player is as wide as the screen on a phone and seven parts of twelve in the desktop hero: under 432 px the five names in `--step-label`, the first set at the row's start and the second at its end; from 432 px in `--step-small`; from 520 px one round button at the end pauses the film and plays it again (it shows the sign of what a press will do); from 648 px the sets' names ("Every order", "Every shift") stand before their chapters. On a narrow player a tap on the footage is the pause. White words on this ground measure 5.5:1 or better (checked against the painted ground, glow included). |
| About page | In this order (owner, 2026-12-02): the hero with its photo pile (dark; its claim is how the team works, "Built in restaurant kitchens," and, muted, "for the people who run them.", and its lead says what Aldente does in the products' public wording), the team band (paper), one statement with the three figures (dark, `--step-statement`), the customers' words (paper), "Join us." (dark), the closing band (orange). The team band stands right under the hero: a `SectionHeader` with no pill ("Restaurant operators and engineers" and, muted, "from the best in both."), its lead, then the seven team logos in full rows (`TEAM_LOGOS`): each row runs from the list's first edge to its last with even gaps. From 900 px all seven stand in one row across the grid; below that, four then three, the list 560 px wide at most. A logo's place is as wide as the logo is drawn; on a narrow phone all seven shrink by one measure, so a row never breaks by itself and no logo loses its shape. The team line stands there once: the hero's lead and the customers' section do not repeat it. The page has no problem section (owner, 2026-12-02: taken off; the component is in the brain's archive). |
| `PhotoPile` | A loose pile of real photo prints (`src/data/company.ts`), used in the About hero. Each print has its own place, width and turn (9 degrees at most), and a later print lies on an earlier one; the pile keeps one shape (10 to 11) at every width, so a phone shows the same composition. A print is the photo with a thin white paper edge (4 to 8 px, `--radius-xs`) and a soft black shadow; no captions, the words are in each `alt`. A pointer picks a print up: it comes to the top and lies straight. The owner picks the photos (the eight in use: 2026-12-02): tests of the camera set-up over a counter, the cap with the camera, a kitchen, a conference, a stand, the product's own view and a press cover of the team. Photos are real and show people or the product at work, and no photo of equipment alone. Never generated, never blurred or masked; a file is the photo at web size and carries no camera or location data. An `alt` names no person and no customer. `PageHero` shows it with `mediaPlace="beside"`: from 900 px the pile stands beside the whole copy, in two equal columns, and the title takes `--step-h1-split`; below that it stands under the copy. The pile hangs over the hero's lower edge by 8% of its width, so one print crosses onto the section under it. |
| `Footer` | One ruled grid: the brand cell with its contacts, then four link columns (Products, Solutions, Company with Pricing, Legal), hairlines between the cells. The link columns are plain names; icons stand only before the three contacts (owner, 2026-12-02). No boxes, no pill buttons. The wordmark below it is quiet and fades into the ground. |
| Kept, on no page (v2 prototype) | `ProductTour` (the four-product tour with its Tab scene) and `WatchDialog` (the "Watch it work" dialog) stay in the repo and no page uses them. Their rules are not kept current here. |
| `Icon` | One line set (Lucide), in the colour of its text. The stroke follows the size: 1.75 from 20 px, 2 at 16 to 18 px, 2.5 at 14 px and below. Callers never set it. |

Build new sections from these, not from hand-made boxes.

## Motion

- Motion shows the product at work: footage, and product screens that play in steps.
- Everything pauses off screen. With reduced motion, nothing loops: scenes show their finished state, and the hero glow and the slat wall are still frames.
- The home hero has one background effect, "Ember" (`src/scripts/hero-ember.ts`), in the shades of the orange surface. It shows around the copy on wide screens and behind the headline on phones. It starts loading once the page is parsed and fades in when it draws.
- The home hero's film plays by itself and loops; its chapter bar follows the film. A click on a chapter's name jumps the film; the round button, or a click on the footage, pauses it and plays it again. Off screen the film holds.
- Every clip is silent, plays by itself while it is on screen and loops without end, with no controls. The visitor can stop it: a click on the clip, or Space or Enter while it has focus; it plays again the next time it comes on screen. Controls show in two cases only: with reduced motion, and when the browser refuses to autoplay (a phone in low-power mode). A start cut short by scrolling past is not a refusal.
- A clip that fails to load gets three more chances (`src/scripts/clip-rescue.ts`). First the clip worker (`public/clip-sw.js`) is turned on: Safari plays a video only from byte ranges, and on a host that sends the whole file the worker cuts the ranges out of it. Then the file is played from memory. Last, the clip becomes its still: the poster, no controls, never a broken player. The watch video is rescued the same way.
- Footage is shown as it was filmed: no blur or mask is added to a clip unless the owner asks for it.
- The Verify clips (`verify.mp4` on the home page's Verify sheet, and `verify-station.mp4`, a second cut for the product tour) are one piece of footage with the product's own interface drawn over it: the app's order card, status tags, item rows, corner brackets, colours and fonts (Golos Text, JetBrains Mono), taken from the app's code. To change them, edit the overlay plan and render again; the files and the steps are in the brain folder `06_BRAND_MEDIA/promo-videos/2026-11-17-verify-clip/`.
- The closing orange band has one background effect, the slat wall (`src/scripts/slat-sea-gl.ts`): small slats shaded by a slow swell. It loads when the band nears the screen. Light crests stay off the white text (`glintZone` in `src/lib/slats.ts`); the band has no watermark.
- No other section gets a background effect.
- The integrations field moves in CSS alone: its tiles rise off the plane and settle, one after another, in a slow wave. Like every loop it holds off screen, and with reduced motion the tiles lie still.
- Buttons do not lift or glow on hover. A tile that is a button (a Playbook to pick) follows the same rule: its edge changes, it does not move.

## Exemptions

Two kinds of code are exempt, each from one rule:

- Slack replicas (`src/components/slack/`, `src/styles/slack.css`) copy Slack's own sizes, weights and colours.
- Drawings of product screens (the scenes on the product pages) keep the product's own denser spacing. Their text still comes from the scale.

## Checking

```bash
npm run test:design
```

`tests/unit/design-system.test.ts` fails when:

- a stylesheet uses a type size, weight, family, tracking or radius outside the tokens;
- weight 800 stands anywhere but the `h1` rule, or display tracking stands without the display word gap;
- the text family is not Allo in the site's cut, or the family before it comes back;
- the site's own layout leaves the 4 px grid, or writes a colour by hand;
- any component repeats the value of the accent or the green;
- a gradient uses a math function in its shape;
- a card is drawn by hand instead of with `Card` (the few that stay are listed in the test with the reason);
- an icon is given its own stroke width.

`tests/unit/font.test.ts` (part of `npm test`) fails when the font file and its manifest differ, when the file is not Sharp with weights 400 to 800, when it passes 110 KB, or when the site writes a character the file does not hold.

It runs in three places:

| Where | When |
| --- | --- |
| The commit hook (`.githooks/pre-commit`) | On every commit that touches a style or a component. `npm install` switches it on. |
| `npm run verify` | Before finishing any change (the full check) |
| GitHub (`.github/workflows/verify.yml`) | On every push and pull request |

Changing the system itself: change the token in `global.css`, this file and the test together.
