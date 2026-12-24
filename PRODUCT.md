# Product

## Platform

web

## Users

Recruiters, hiring managers and QA leads deciding whether to talk to Vincent Jerico Alcuran about a QA or SDET
role. They arrive from a CV, GitHub or a message, often on a phone, and give the site a minute or two. Engineers
who follow a link into one project are the second audience: they want to see how it was tested and what was found.

## Product Purpose

Show Vincent's own projects and how each was built and tested, and give a quick way to get in touch. It works
when a visitor can say what Vincent does, has seen a real project, and knows how to get in touch.

## Positioning

Vincent builds the projects and tests them, and the site shows both halves of each one: what was built, how it
was tested, and what the testing found, down to the single defect report. The site is itself tested in public, on
`/quality`.

## Operating Context

- Projects come from the repositories under the `VincentJerico` GitHub account, plus one team capstone.
- The day job at BossLabs.AI is described in general terms only: "I do all the testing".
- The CV PDF is printed from `/resume`, so the two never disagree.
- Every push runs the gates; the latest result is published on `/quality`.

## Capabilities and Constraints

- Every fact comes from `docs/01-PORTFOLIO-DATA.md`. Nothing is invented, rounded or combined.
- No client, client project, region or screenshot from BossLabs.AI appears anywhere, in any form.
- Gercon, Sentimo and Roll a Restaurant may be shown, but their code is private and never linked. Roll a
  Restaurant has no picture.
- LegataLink is labelled as a team project; its repository belongs to a teammate and is never linked.
- Notes stay hidden until the first one is published. The LinkedIn link and certificate links stay hidden until
  their addresses are known.

## Brand Commitments

- Name: Vincent Jerico Alcuran, or Vincent Jerico for short.
- Voice: first person, plain words, short sentences. No slogans.
- Few words, but complete. No emojis.
- Kept because Vincent likes them: the pull cord that turns the lights on and off, and the portrait that flips.

## Evidence on Hand

- `docs/01-PORTFOLIO-DATA.md`: every project, with its source and what must not be said about it.
- `src/content/findings.ts`: defect reports copied word for word from the repositories.
- `public/images/projects/`: real pictures of the projects. None are mock-ups.
- There are no testimonials, client logos, user counts or business results. Do not write any.

## Product Principles

1. Show the project first, then explain it in one line.
2. A claim appears next to the thing that proves it.
3. Say what is not done. A project page lists every limit on record.
4. The page is complete without the 3D room, without motion and without JavaScript.

## Accessibility & Inclusion

WCAG 2.2 AA on every page, in both themes, checked by axe and by keyboard tests. Reduced motion is respected
everywhere. Touch targets are at least 24 px, and 44 px for the main controls on touch screens.
