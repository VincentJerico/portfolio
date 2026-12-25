---
name: Vincent Jerico Alcuran
description: A dark room where the projects are the only light.
colors:
  night: 'oklch(0.2198 0.0176 295.1)'
  night-surface: 'oklch(0.2478 0.0195 297)'
  night-surface-2: 'oklch(0.2758 0.0214 299)'
  ink: 'oklch(0.931 0.0068 53.44)'
  ink-muted: 'oklch(0.7538 0.0139 321.9)'
  day: 'oklch(0.8825 0.0084 301.34)'
  day-surface: 'oklch(0.91 0.007 304)'
  day-surface-2: 'oklch(0.9375 0.0056 306)'
  day-ink: 'oklch(0.2198 0.0176 295.1)'
  day-ink-muted: 'oklch(0.404 0.0224 302.87)'
typography:
  display:
    fontFamily: 'Mona Sans, ui-sans-serif, system-ui, sans-serif'
    fontSize: 'clamp(2.75rem, 1.55rem + 5.1vw, 6rem)'
    fontWeight: 500
    lineHeight: 0.98
    letterSpacing: '-0.035em'
    fontVariation: "'wdth' 112"
  headline:
    fontFamily: 'Mona Sans, ui-sans-serif, system-ui, sans-serif'
    fontSize: 'clamp(1.875rem, 1.45rem + 1.8vw, 3.25rem)'
    fontWeight: 500
    lineHeight: 1.04
    letterSpacing: '-0.03em'
    fontVariation: "'wdth' 110"
  title:
    fontFamily: 'Mona Sans, ui-sans-serif, system-ui, sans-serif'
    fontSize: 'clamp(1.125rem, 1.081rem + 0.188vw, 1.25rem)'
    fontWeight: 550
    lineHeight: 1.3
  lead:
    fontFamily: 'Mona Sans, ui-sans-serif, system-ui, sans-serif'
    fontSize: 'clamp(1.25rem, 1.1rem + 0.75vw, 1.75rem)'
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: '-0.01em'
  body:
    fontFamily: 'Mona Sans, ui-sans-serif, system-ui, sans-serif'
    fontSize: '1.0625rem'
    fontWeight: 400
    lineHeight: 1.55
rounded:
  inner: '4px'
  card: '10px'
  outer: 'calc(4px + 0.5rem)'
  screen: 'clamp(8px, 0.4rem + 0.35vw, 14px)'
spacing:
  rhythm: 'clamp(3rem, 2.4rem + 2.2vw, 5rem)'
  section: 'clamp(6rem, 4rem + 8vw, 13rem)'
---

# Design System: Vincent Jerico Alcuran

## Overview

**Creative North Star: "The dark room"**

Home is one dark room. The projects hang in it as lit screens, and they are the only light. The visitor walks
from one to the next by scrolling. Inner pages are the same room with the camera put away: the same dark, the same
type, and the same pictures, which light up as they come into view.

The site shows little and says little. A project is a picture, a name and one line. Everything else is one click
in. Motion comes from the room itself: a camera that moves, screens that switch on, a floor that reflects.

Approved by Vincent on 2026-12-25 (decision C65). It is not a theme: no costume, no jokes, no game.

**Key Characteristics:**

- Dark by default for everyone. The pull cord, or the moon in the top bar on a small screen, turns the lights on.
- No accent colour. Colour comes from the pictures.
- One typeface, set wide and calm for titles.
- One large motion idea, the walk through the room, and small quiet ones that belong to it.

## Colors

A near-neutral grey with a trace of violet, in two states of light. The source is `src/styles/tokens.css`.

### Neutral

- **Night** (`--bg`, dark): the page and the walls of the room. The two surfaces above it step up evenly in
  lightness, by 0.028 each.
- **Day** (`--bg`, light): the same room with the lights on. Its text is Night.
- **Ink** (`--text`): text, links and focus rings.
- **Muted ink** (`--text-muted`): one step quieter, still at least 4.5:1 on every surface.
- **Line** (`--border`): Ink at 16%, or Night at 18% with the lights on.

`--pass`, `--warn` and `--fail` mark a status or a severity, always beside a word.

### Named Rules

**The Only Light Rule.** If something other than a project picture is colourful, it is wrong.

**The No Extremes Rule.** Nothing is pure white or pure black, in either state.

## Typography

**Font:** Mona Sans, variable in weight and width, self-hosted. Code, IDs and hashes use the reader's own
monospace face.

### Hierarchy

- **Display** (500, up to 6rem, width 112%): the one title of a page. Its words rise into place.
- **Headline** (500, up to 3.25rem, width 110%): sections.
- **Title** (550, up to 1.25rem): entries in a list.
- **Lead** (400, up to 1.75rem, muted, 46 characters wide): the sentence a page opens with. The introduction on
  About is larger, up to 2.75rem in full ink, and fills the side of the portrait.
- **Body** (400, 1.0625rem, at most 68 characters wide): the rest.
- **Label**: small muted text for dates and field names, in sentence case.

## Layout

A single container (`shell`) up to 105rem wide with a fluid gutter. Blocks on a page are one `rhythm` apart, home's
sections one `section` apart. Left-aligned throughout.

A page uses both sides of a wide window (decision C66): no page leaves its right half empty for more than about half
a screen, except a note, which is one column of text. A page's name and its opening sentence stand at the two ends (`page-top`, from 80rem). A heading stands on
the left of its content (`split`, from 64rem). Short facts run in one line, forms and lists in two or three columns.
Fill a side with what the page already says, or with a picture of the work, never with decoration.

Home places each project's picture on one side and its words on the other, and swaps sides each time. On a window
no wider than 13:10 the picture stands above the words, which wait there until the camera moves on. Projects are
two columns, the second set lower than the first, and one column under 48rem; a project without a picture takes a
full-width row, or the other half of a row whose picture would hang alone. Two-column tables wrap; wider ones turn into one block per row under 40rem.

## Elevation & Depth

No shadows. Depth is real on home, where the room is drawn in three dimensions, and tonal elsewhere: a surface is
a step lighter than what it lies on, with a one-pixel line around dialogs.

## Shapes

Every project picture is 16:10 with a small rounded corner, like the screens in the room. Nested corners share a
centre: the outer radius is the inner one plus the gap. Lists are ruled lines, not boxes.

## Components

### The room (`src/components/room`)

WebGL2 written for this site, one full-window shader with no library. It opens only on real graphics hardware, in a window with space for picture and words, with motion allowed and data saving off, after the page has loaded. Until then, and wherever it can't open, the page shows the same pictures turned in space by CSS. It looks once to either side as it opens, and stops as soon as the visitor scrolls or moves the mouse. The camera goes through the middle of the aisle between two screens and never through a lit one, however far the mouse leans it (`tests/unit/room.test.ts`). A click on a screen walks to it; on the one being read, it opens the project. It draws only while something moves.

### Screen (`ProjectScreen`, `NextScreen`, `OpenScreen`)

A project's picture. It turns to face the reader and lights up as it scrolls in, leans toward the pointer on
`/projects`, and flies to the top of the project's page when it is opened, from a list or from the foot of another
project. Where it is small, a cover can show only its readable part (`thumb` in `src/content/projects.ts`).

### Buttons

Pill-shaped. Primary is Ink with Night text, secondary is an outline, ghost is underlined text. At least 44 px tall. The focus ring is two pixels of Ink, three pixels away.

### Lists

Ruled rows (`Rows`, `Points`, defect tickets, folds). A row's text rises as it enters. Its name is underlined from
the left on hover and focus.

### Light switch

From 64rem it is the pull cord at the top right. Below that it is a moon in the top bar that opens into a sun as the
lights come on. Both are one button named "Lights", pressed when the lights are on, and the other light spreads from
it. A pull also swings the cord.

### Portrait card

Turns over on click, tap or Enter. The back has the name, role, company and place. It turns a little and back once
when it first shows, so it is seen to be a card.

## Motion

- `--ease-glide` for arrivals and moves, `--ease-snap` for answers to the pointer, `--ease-sheet` for turning over.
- Movement is transform, opacity and filter, so nothing on the page is laid out again while it moves. The email
  on home grows to its full size as it arrives.
- Anything that moves along the scroll has finished by the end of the page, on the tallest window too.
- Nothing is hidden waiting for a script: without scroll-driven animation, JavaScript or motion, everything is
  already in place.

## Do's and Don'ts

### Do:

- **Do** give a project its real picture, or none.
- **Do** keep a project to one line of 100 characters wherever it is listed.
- **Do** put text over the room only where the room is dark behind it, and measure it.
- **Do** check both states of light, a phone upright and on its side, and reduced motion.

### Don't:

- **Don't** add an accent colour, a gradient text, glass, or a shadow.
- **Don't** put small labels above headings, number the sections, or build grids of identical icon cards.
- **Don't** bring back earlier looks: paper and vermilion, condensed poster type, terminal windows, dot fields.
- **Don't** make a second large motion idea compete with the walk.
- **Don't** use a picture of Roll a Restaurant, or anything from a BossLabs.AI client.
