# Portfolio Data — Source of Truth

Owner: Vincent Jerico Alcuran
Compiled: 2026-10-24 · Revision 3, 2026-12-25 (every project re-read from GitHub, own apps added, client work made
general)
Status: Ready to build. Remaining gaps are optional and listed in Section 10.

This file holds every fact the portfolio site is allowed to show. The site must not invent, round up or
embellish anything that is not in here. Each section lists its source so any number can be re-checked.

Legend:

- `VERIFIED` — from a public repo, README, findings report, git history, Vincent's CV, or Vincent directly
- `TODO` — still missing; the field stays hidden on the site until filled
- `PRIVATE` — known, but must never be published

Sources used:

- GitHub repositories under `VincentJerico`, public and private (read again 2026-12-25; each project names its source)
- CV, two versions (both 1 page, same title "VincentJericoAlcuran_uCV"):
  - CV-QA: targets "Software QA Engineer / QA Tester" roles
  - CV-IT: targets "IT Support, Systems Administrator, Cloud, or Cybersecurity" roles
- Vincent's answers on 2026-10-24
- LegataLink home page screenshot supplied by Vincent
- Vincent's request on 2026-12-25 (Sections 3 and 5)

---

## 1. Identity

| Field | Value | Status / Source |
| --- | --- | --- |
| Full name | Vincent Jerico Alcuran | VERIFIED — CV, GitHub |
| Display name | Vincent Jerico | VERIFIED — LICENSE files, findings reports |
| Current role | Software QA/QC Engineer at BossLabs.AI | VERIFIED — Vincent, 2026-10-24 |
| Role start | 2026-09-03 | VERIFIED — Vincent |
| Career goal | SDET (Software Development Engineer in Test) | VERIFIED — GitHub bio, profile README |
| Next directions | Cybersecurity, Cloud Engineering | VERIFIED — profile README; CV-IT targets Cloud and Cybersecurity roles |
| Location (public) | Cavite, Philippines | VERIFIED — GitHub profile. CV shows Tanza, Cavite; use town only if Vincent asks |
| Email (public) | vincentjericoalcuran@gmail.com | VERIFIED — CV, profile README |
| Phone | PRIVATE — on the CV, never on the site or the public PDF | — |
| Street/postal code | PRIVATE | — |
| GitHub | https://github.com/VincentJerico | VERIFIED |
| GitHub member since | 2022-08-01 | VERIFIED — GitHub API |
| LinkedIn | TODO — coming later (Vincent is recovering his account) | — |
| Photo | `assets-inbox/profile/vincent-portrait.jpg` — 510x680 (3:4), cropped from a mirror selfie, flipped to true orientation, phone and its case photos cropped out, metadata stripped | VERIFIED — supplied 2026-10-24. Replaceable later with a straight-on headshot |
| Spoken languages | English, Tagalog | VERIFIED — Vincent, 2026-10-24 |
| Custom domain | TODO — launch on the Vercel URL first | — |
| Open to work | Not shown (he is employed); "Contact" is enough | Default, Vincent can change |

Note on title: GitHub bio and profile README say "QA Engineer". The site uses "Software QA/QC Engineer". Update
the GitHub bio to match (Section 12).

### Positioning (copy)

Headline:
> Software QA/QC Engineer on the path to SDET.

One-liner:
> Software QA/QC Engineer at BossLabs.AI · Playwright, API, accessibility, security and performance testing ·
> on the path to SDET

Intro paragraph (adapted from profile README):
> I'm a Software QA/QC Engineer at BossLabs.AI, where I test client business platforms before they ship. I'm
> working toward an SDET role, with Cybersecurity and Cloud Engineering next.

Background line (from CV, both versions):
> BS Information Technology graduate (Cavite State University, 2026) with hands-on experience in software
> troubleshooting, data validation, SQL/database work and web application development.

---

## 2. Numbers

The site shows no stat strips (C65). A number appears only inside a project's own text, and must be in that
project's entry in Section 3. Counts across projects, as of 2026-12-25:

| Count | Value | Source |
| --- | --- | --- |
| Public QA repositories | 8 | GitHub API (without the profile README and this site) |
| Of those, with a GitHub Actions CI pipeline | 8 | `.github/workflows/ci.yml` in each |

Do NOT claim "all CI green" as static text. Show live GitHub Actions badges instead.

---

## 3. Projects

Vincent, 2026-12-25: the repositories under `VincentJerico` are Vincent's own: "I developed and QA/Test it". Every
sentence below is what the site shows, word for word (`tests/unit/projects.test.ts` compares the two). Dates are the
first and latest commits. The three private apps (Gercon, Roll a Restaurant, Sentimo) may be shown with a
short description, and Gercon and Sentimo with a picture; their code stays private. The public QA repositories are MIT licensed.

### 3.1 Gercon

- Slug: `gercon` · has a screen on home
- Category: Apps
- Repo: private
- Live: https://gercon.vercel.app
- Dates: 2026-12-05 to 2026-12-24
- Stack: Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase · PostGIS · Leaflet · Capacitor · Playwright · axe-core
- Line: Aircon service booking. Jobs go to nearby verified technicians, nearest first.
- Summary: A booking app for aircon cleaning, repair and installation. Jobs are offered to nearby verified technicians, nearest first, and no repair starts until the quote is approved.
- Built:
  - One web app for customers, technicians and admins
  - Booking with the price shown first, live job status and chat
  - Job offers that pass to the next technician when one declines or runs out of time
  - Android and iPhone app shells with background location
- Tested:
  - 253 written test cases covering 110 scenarios
  - Four end-to-end flows in a real browser: booking, payment, cancellations and warranty jobs
  - Role checks that each user reaches only their own data
  - Pages at phone, tablet and desktop widths, with axe on phone and desktop
- Decisions:
  - Prices, job statuses and dispatch rules run in the database, so a browser cannot change them.
  - Row Level Security is on for every table.
  - The phone apps wrap the live site, so a web release updates them too.
  - The suites drive the real app and its real database. Only address lookups and a few forced errors are faked.
- Limits:
  - No CI: the suites are run by hand.
  - SMS, phone sign-in codes, push notifications and in-app payments are not connected yet.
  - No load testing.
- Source: private repository `gercon`: `qa/test-cases/*.json`, `qa/e2e/`, `qa/README.md`, `supabase/migrations/`, commit history (GitHub API, 2026-12-25)
- Rule: Never show: the repository link, demo sign-in details, the support phone number, payment QR codes, IDs or receipts. The public site calls itself 'Gercon Aire'. Do not say the checks all pass or that the app is in a store.

### 3.2 Sentimo

- Slug: `sentimo` · has a screen on home
- Category: Apps
- Repo: private
- Live: https://sentimo-savings.vercel.app
- Dates: 2026-12-22 to 2026-12-24
- Stack: Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase · Dexie · Tesseract.js · Vitest · PGlite · Playwright · axe-core
- Line: A private budget tracker that follows Filipino paydays.
- Summary: A private budget and expense tracker for Filipino pay cycles. Type an expense in Taglish, even with no signal, then look at one number: what is safe to spend.
- Built:
  - Quick add in Taglish that still logs expenses with no signal
  - Bills, budget pockets and a forecast of the day money runs out
  - Savings jars, challenges, debt tracking, bill splitting and shared spaces
  - Receipt scanning that reads the photo on the user's own device
- Tested:
  - 1,566 unit and database tests, all passed in a full local run on 24 December 2026
  - 1,009 browser tests passed in one local run of the same build
  - Database tests that one person cannot see another's rows
  - axe on pages at three widths, in light and dark
- Decisions:
  - Money is whole centavos, so sums use integers and never drift.
  - Database tests run the real migration files, with no Docker needed.
  - Row Level Security decides what each person can read, not the screens.
  - Property-based tests compare the app's totals with a count by hand.
- Limits:
  - Not checked yet on a real phone, Safari on iPhone, Firefox or a real screen reader.
  - Not connected to banks or e-wallets: entries are typed, scanned or imported.
  - Offline, only entries and check-ins can be changed.
- Source: private repository `Sentimo`: pull request 30 (test totals of the local run), `tests/db/`, `playwright.config.ts`, `SPEC.md` (2026-12-25)
- Rule: Never show: the repository link, or anyone's real money. A CI badge is left out.
- Picture: the Today page of the app itself, run on a local test database with a made-up person and made-up amounts (2026-12-25)

### 3.3 TaskFlow

- Slug: `taskflow-under-test` · has a screen on home
- Category: Apps
- Repo: https://github.com/VincentJerico/taskflow-under-test
- Dates: 2026-09-18 to 2026-12-23
- Stack: Node 22 · Express · SQLite · Vitest · Supertest · Playwright · GitHub Actions
- Line: I built the app, planted 4 bugs, and the suite caught all 4.
- Summary: A small task manager I built to test end to end. The suite caught all 4 bugs I planted. Later testing logged 2 real ones, both fixed.
- Built:
  - Sign-up, login, tasks with due dates, and per-user access control
  - An Express and SQLite API with a single-page UI
  - Async password hashing and a sign-in rate limit, added to fix a finding
- Tested:
  - 32 unit, 47 API and 15 end-to-end tests, all run in CI
  - 4 bugs planted on purpose, all 4 caught
  - A later audit found a stored XSS the suite had missed, and a test now guards it
  - Load tests found password hashing that blocked every other request
- Decisions:
  - Every API test gets a fresh in-memory database, so tests share no state.
  - Validators are pure functions, so date and title edge cases are tested without a server.
  - The access-control test checks the 403 and that the other user's data is untouched.
  - A unit test fails if password hashing ever blocks the event loop again.
- Limits:
  - End-to-end tests run in Chromium only.
  - No live demo.
  - The task list has no pagination (PERF-002, open).
- Bugs and what caught them:

| Bug | Type | Caught by |
| --- | --- | --- |
| Title validation removed | Planted: missing input validation | 6 unit tests |
| Ownership check removed | Planted: broken access control | 1 API test |
| Create returns 200 | Planted: wrong status code | 2 API tests |
| Calendar check removed | Planted: weak date validation | 5 unit tests |
| Stored XSS in task titles | Real | A later test audit |
| Password hashing blocks the server | Real | The k6 suite in Performance testing |

- Source: README, `docs/BUGS-FOUND.md`, CI run 51217608272 (2026-12-23)

### 3.4 Accessibility testing

- Slug: `accessibility-testing` · has a screen on home
- Category: Testing
- Repo: https://github.com/VincentJerico/accessibility-testing
- Test results: https://vincentjerico.github.io/accessibility-testing/
- Dates: 2026-09-28 to 2026-12-23
- Stack: Playwright · TypeScript · axe-core · WCAG 2.2 AA · GitHub Actions
- Line: The scanner's WCAG rules reported 0 failures. My keyboard and manual audit found 7.
- Summary: Automated and keyboard tests for the SauceDemo shop against WCAG 2.2 AA, with a written audit. One of the 7 failures stops keyboard users from checking out.
- Built:
  - 47 Playwright tests: axe scans, keyboard checks, known-issue pins and self-tests
  - A written audit of 7 WCAG failures, each pinned by a test
  - A reusable GitHub Actions gate that other repos can call
  - A public results page, published by CI
- Tested:
  - 6 planted defects that the scan must reject by rule name
  - The scanner itself, on W3C's broken demo site and its repaired version
  - Pages and their states, such as errors and the open menu
  - Tab order, visible focus and where focus goes, by keyboard
- Decisions:
  - The scan must reject planted defects by rule name, so a pass cannot be empty.
  - A custom check covers WCAG 2.4.11 (hidden focus), because axe-core has no rule for it.
  - Known-issue tests pin each defect and turn red when it is fixed.
  - Chromium only, because keyboard focus behaves differently between browsers.
- Limits:
  - Not a conformance claim.
  - No screen reader pass, and no zoom, reflow, mobile or touch testing.
- Findings:

| ID | Finding | Reference | Severity |
| --- | --- | --- | --- |
| F-1 | Cart is not reachable by keyboard, which blocks checkout | 2.1.1 Keyboard (A) | critical |
| F-2 | No visible focus indicator anywhere | 2.4.7 Focus Visible (AA) | serious |
| F-3 | Menu toggle doesn't expose open/closed state | 4.1.2 Name, Role, Value (A) | serious |
| F-7 | Focus lands on links hidden behind the open menu | 2.4.11 Focus Not Obscured (AA) | serious |
| F-4 | Closing the menu drops focus to `<body>` | 2.4.3 Focus Order (A) | moderate |
| F-5 | Page titles are `<span>`s; pages have no headings | 1.3.1 Info & Relationships (A) | moderate |
| F-6 | Placeholder is the only visible label | 3.3.2 Labels or Instructions (A) | moderate |

- Source: README, `docs/FINDINGS.md`, CI run 51217610148 (2026-12-23)
- Rule: Say "the scanner's WCAG rules reported 0", not "axe found nothing": its best-practice rules do flag F-5.

### 3.5 Performance testing

- Slug: `performance-testing` · has a screen on home
- Category: Testing
- Repo: https://github.com/VincentJerico/performance-testing
- Trend page: https://vincentjerico.github.io/performance-testing/
- Dates: 2026-10-24 to 2026-12-23
- Stack: k6 v2.3.0 · JavaScript · Node 22 · GitHub Actions
- Line: Logins slowed a 2 ms read to 12 seconds. I found the cause and fixed it.
- Summary: k6 performance tests for TaskFlow, my own app, that fail the build when an endpoint misses its latency budget.
- Built:
  - Six k6 scenarios: smoke, load, stress, spike, soak and breakpoint
  - Two root-cause experiments: login contention and list growth
  - Nightly gates for login stalls and server memory, each with a self-test
  - A public trend page that charts nightly runs
- Tested:
  - Smoke and load tests on every pull request and push to main
  - The fix, before and after on one machine: reads during logins went from 768.7 ms to 0.3 ms at p95, with the rate limit off
  - The gate itself: a nightly job proves it still fails the old build
  - 14 self-tests for the gate and reporting scripts
- Decisions:
  - A unit test in TaskFlow guards the fix, and a nightly k6 gate checks it at 10 and 30 logins a second.
  - Smoke runs with impossible budgets in CI and must exit 99, which proves the latency gate can fail.
  - TaskFlow is checked out at a pinned commit, so testing a newer version is its own pull request.
  - 60 logins a second is measured but not gated, because the result depends on the runner's spare CPU.
- Limits:
  - k6 and TaskFlow share one machine, so absolute capacity numbers are rough.
  - The 12-second result was never re-tested on the same machine after the fix.
  - PERF-002 (no pagination) is still open.
- Findings:

| ID | Finding | Reference | Severity |
| --- | --- | --- | --- |
| PERF-001 | 60 logins per second pushed an unrelated 2 ms read to 12 seconds at p95. |  | high |
| PERF-002 | `GET /api/tasks` has no pagination: 1.24 MB per board load at 10,000 tasks. |  | low |
| OBS-001 | Task CRUD held over 7,000 requests/s with no errors. |  | info |
| OBS-002 | Server memory over 30-minute soaks: flattens after warm-up, no leak in 14 runs |  | info |
| OBS-003 | At 60 logins/s the fixed build is CPU-bound on a CI runner, so slow reads follow the runner |  | info |

- Test types:

| Test type | Profile |
| --- | --- |
| Smoke | 1 user, 5 journeys, every pull request and push to main |
| Load | 20 users, 60 s, every pull request and push to main |
| Stress | 50/100/150 users, nightly |
| Spike | 5 to 200 users in 5 s, nightly |
| Soak | 15 users, 30 min, server memory gated, nightly |
| Breakpoint | arrival-rate ramp until SLO breaks, nightly |

- Source: README, `docs/FINDINGS.md`, `docs/results/RESULTS-2026-10-25.md`, CI run 51452307640 (2026-12-23)
- Rule: Never pair 12 seconds (Linux VM) with 0.3 ms (Apple M5 Pro): different machines.

### 3.6 Playwright framework

- Slug: `playwright-framework-template` · has a screen on home
- Category: Automation
- Repo: https://github.com/VincentJerico/playwright-framework-template
- Test report: https://vincentjerico.github.io/playwright-framework-template/
- Dates: 2026-09-22 to 2026-12-23
- Stack: Playwright · TypeScript · Faker · ESLint · Prettier · GitHub Actions
- Line: 26 browser tests, each run on Chromium, Firefox, WebKit and a phone profile.
- Summary: A reusable Playwright and TypeScript starter for browser test suites, shown on the SauceDemo shop. A test that only passes on retry still fails the run.
- Built:
  - Page objects, typed fixtures, saved login, test data and user personas
  - A setup command that renames a copy and points it at another app's URLs
  - Tests for the demo's login, catalog, cart and checkout
  - One merged test report, published from main and nightly runs
- Tested:
  - 26 tests on each of Chromium, Firefox, WebKit and an emulated mobile Chrome
  - 5 planted failures that must each fail, or CI fails
  - 3 known bugs in the demo's problem user, pinned as tests
  - A fresh copy, set up in CI to check that it still compiles
- Decisions:
  - Tests set up state directly and act through the UI. Only the journey test clicks every screen.
  - Known bugs are pinned as tests that turn red when the bug is fixed.
  - Totals are checked in whole cents, so rounding cannot hide an error.
  - Pages wait for real content, not the load event, which stalled on third-party scripts.
- Limits:
  - The target is SauceDemo, a public practice shop.
- Source: README, CI run 51465112289 (2026-12-23)

### 3.7 Security testing

- Slug: `security-testing`
- Category: Testing
- Repo: https://github.com/VincentJerico/security-testing
- Dates: 2026-10-05 to 2026-12-23
- Stack: Playwright · TypeScript · OWASP ZAP 2.17.0 · Trivy 0.76.0 · npm audit · OrbStack · GitHub Actions
- Line: 8 findings in OWASP Juice Shop, mapped to the OWASP Top 10.
- Summary: Defensive security checks for CI, run against a local OWASP Juice Shop, a training app that is vulnerable on purpose.
- Built:
  - 50 Playwright tests, including self-tests for the checkers
  - A passive ZAP scan and a Trivy dependency scan in CI
  - A reusable security gate that other repos can run
  - A nightly check that opens an issue when new CVEs appear
- Tested:
  - Findings S-1 to S-7, each observed by hand first, then pinned by a test
  - Planted defects that the header and cookie checkers must report
  - The gate twice in CI: one run must pass, one must fail
  - Trivy, which must first find a known lodash CVE in a test file
- Decisions:
  - Tests refuse any target that is not localhost, and a test proves it.
  - ZAP rules that pass today are set to fail, so a new issue breaks CI.
  - The gate fails on new findings and on accepted findings that no longer happen.
  - CVE counts are reported, not gated, because Trivy's database changes daily.
- Limits:
  - Passive scanning only: no active scanning or exploitation.
  - Access between user accounts and HTTPS-only settings are not tested.
- Findings:

| ID | Finding | Reference | Severity |
| --- | --- | --- | --- |
| S-1 | No `Content-Security-Policy` header | A05 Security Misconfiguration | medium |
| S-2 | No `Referrer-Policy` header | A05 Security Misconfiguration | low |
| S-3 | Deprecated `Feature-Policy` only, no `Permissions-Policy` | A05 Security Misconfiguration | low |
| S-4 | `Access-Control-Allow-Origin: *` on every response | A05 Security Misconfiguration | medium |
| S-5 | Unknown API route returns a 500 page with a stack trace | A05 Security Misconfiguration | low |
| S-6 | The login `token` cookie is set without `HttpOnly` | A07 Identification and Auth Failures | medium |
| S-7 | Order history without a login returns a 500 with a stack trace | A05 Security Misconfiguration | low |
| D-1 | 155 unique high or critical CVEs in the app's dependencies (scan of 2026-12-23) | A06 Vulnerable and Outdated Components | high |

- Source: README, `docs/FINDINGS.md`, CI run 51219849770 (2026-12-23)
- Rule: D-1 (155 CVEs) is from the scan on 2026-12-23; always show the date. Not every check has a self-test (ZAP and npm audit do not).

### 3.8 API testing framework

- Slug: `api-testing-framework`
- Category: Automation
- Repo: https://github.com/VincentJerico/api-testing-framework
- Dates: 2026-09-28 to 2026-12-23
- Stack: Playwright · TypeScript · Zod 4 · Faker · Docker · GitHub Actions
- Line: When a response breaks its contract, the failure names every broken field.
- Summary: A reusable, typed framework for testing REST APIs, shown on the public Restful-Booker demo API.
- Built:
  - Typed API clients on Playwright's request API, with Zod response contracts
  - A custom matcher that lists every broken field
  - Cleanup that fails the test if a booking is left behind
  - A redacted log of the API calls each test makes, attached when it fails
- Tested:
  - 17 API tests for health, login, bookings, contracts and rejected requests
  - 15 offline self-tests for the matcher, cleanup, log redaction and schemas
  - A Docker copy of the API on every pull request and push to main
  - The live public API once a week
- Decisions:
  - Tests run against a Docker copy, so an outage of the public demo cannot turn a build red.
  - The login token is fetched once per worker and passed in by a fixture.
  - Cleanup confirms with GET, because this API answers 405 when deleting a missing booking.
- Limits:
  - The only target is a public demo API, not a production system.
- API quirks on record:

| Case | Actual | Expected |
| --- | --- | --- |
| `GET /ping` | 201 | 200 |
| Bad credentials | 200 with a reason | 401 |
| Successful DELETE | 201 | 200 or 204 |
| Malformed POST | 500 | 400 |

- Source: README, `docs/schemas/`, CI run 51217608182 (2026-12-23)

### 3.9 Playwright CI

- Slug: `playwright-ci`
- Category: Automation
- Repo: https://github.com/VincentJerico/playwright-ci
- Dates: 2026-12-10 to 2026-12-23
- Stack: GitHub Actions · Playwright · Node.js · Docker · actionlint
- Line: The shared test pipeline behind 4 of my repos.
- Summary: A reusable GitHub Actions pipeline that runs a repository's Playwright tests and gives one pass or fail. Its own CI plants 5 problems that the gate must catch.
- Built:
  - A shared workflow that other repositories call with one line
  - Cached browsers, and test shards sized from the number of tests
  - One merged report, a job summary and one final check
  - An optional check that a written test plan matches the real tests
- Tested:
  - The pipeline on its own 24-test example app, on every pull request and push to main
  - 5 self-tests, each with a planted problem the gate must catch
  - 23 unit tests for its planning, summary, secrets and test-plan scripts
  - The reported counts against known values, in a separate job
- Decisions:
  - One final check keeps its name however many shards run, so changing the count does not break branch rules.
  - Version 1.0 slowed a five-test suite, so version 1.1 skips planning and merging for one shard.
  - Tests that pass only on retry fail the run by default.
  - Only secrets the caller lists reach the tests, and a missing one fails early.
- Limits:
  - Runs on Ubuntu runners only.
  - Small suites gain little: one shard is enough below about 40 tests.
- Source: README, `docs/TEST-PLAN.md`, CI run 51217607551 (2026-12-23), workflow files of the 4 repos that call it
- Rule: Used by 4 repos (taskflow-under-test, playwright-framework-template, qa-engineering-journey, accessibility-testing); security-testing uses only its setup action. No outside users are claimed.

### 3.10 QA engineering journey

- Slug: `qa-engineering-journey`
- Category: Testing
- Repo: https://github.com/VincentJerico/qa-engineering-journey
- Browse the work: https://vincentjerico.github.io/qa-engineering-journey/
- Dates: 2026-09-17 to 2026-12-23
- Stack: Playwright · TypeScript · Postman · k6 · SQLite · Node.js · GitHub Actions
- Line: 108 written test cases, each with its own automated test.
- Summary: A practice repository covering nine QA areas, from manual test cases to automation and CI. CI fails if a written case loses its test.
- Built:
  - Test plans, 91 manual cases, 17 API scenarios and 2 bug reports
  - 108 Playwright tests: 91 for UI and 17 for API
  - A generated table that links every written case to its automated test
  - SQL checks, k6 load scripts, a security checklist and AI evals
- Tested:
  - UI tests on Chromium for every change, plus Firefox and WebKit nightly
  - The links between cases and tests: CI fails if one breaks
  - The traceability, SQL, k6 and AI checks, which must first catch planted errors
- Decisions:
  - Written cases come first. Each automated test carries its case ID and priority tag.
  - The traceability table is generated, and CI fails if it is out of date.
  - Load tests stay manual, because the target is a shared public demo.
- Limits:
  - The apps under test are public practice sites.
  - The AI evals run only against a mock model.
  - The SQL checks use a sample database with planted errors.
- The nine areas:

| Area | What's inside |
| --- | --- |
| Manual testing | 2 plans, 91 cases, 3 execution reports, 2 bug reports, 2 checklists |
| Test design | Worked examples of EP, BVA, decision tables, state transition |
| API testing | Plan, 17 scenarios, API reference, Postman collection, execution report |
| Automation | 91 UI and 17 API Playwright tests, each with its case ID, in CI |
| SQL testing | SQLite sample database, 8 data-validation checks, analytics queries |
| Performance | k6 smoke, load and stress scripts, execution report |
| Security | OWASP-oriented checklist, 15 checks, execution report |
| AI testing | Runnable LLM eval harness: 6 evals |
| CI/CD | GitHub Actions: UI, API, traceability, SQL and AI eval gates |

- Source: README, `TRACEABILITY.md`, CI run 51469628007 (2026-12-24)

### 3.11 LegataLink

- Slug: `legatalink`
- Category: Apps
- Live: https://legatalink.free.nf/
- Team project (capstone, BS Information Technology, Cavite State University)
- Dates: 2026
- Stack: Laravel · PHP · MySQL · Leaflet · HTML/CSS · JavaScript
- Line: A live resort reservation system. Team capstone.
- Summary: A web-based reservation system for Legata Familia Resort: rooms, cottages and pavilions, a resort map, a gallery and online booking. Our BSIT capstone.
- Built:
  - Authentication, role-based access and secure booking workflows
  - The relational database design
  - The resort map that guests use to find their way
- Tested:
  - Authentication, roles, room management, reservations and database workflows
  - The records behind them, with SQL to validate data and trace issues
- Source: both CV versions, the live site and Vincent's answers (2026-10-24)
- Rule: The repository is on a teammate's account and private: do not link it. The free host shows bots a browser check, so exclude it from link checks.

### 3.12 Roll a Restaurant

- Slug: `roll-a-restaurant` · no picture
- Category: Apps
- Repo: private
- Dates: 2026-12-24
- Stack: Roblox Studio · Luau · Node.js
- Line: A Roblox game in development. Pull the giant toaster's lever and sell what pops out.
- Summary: A Roblox restaurant game in development. Pull the lever of a giant toaster, a surprise food pops out, customers pay for it, and your street stall grows.
- Built:
  - The toaster, its food rolls, the menu and the income
  - A street of restaurants where players see each other's places
  - A written game spec
- Tested:
  - Logic tests for rolls, odds, money and saving
  - Play tests in Roblox Studio, such as a player who never stops tapping
  - A full street of 12 restaurants, to keep it light enough for a weak phone
  - Every state of the screen at the sizes of several devices
- Decisions:
  - The server draws each roll and the phone only plays the show, so faked or frantic taps gain nothing.
  - Logic tests and play tests run inside Roblox Studio.
- Limits:
  - In development: not released, with no public link yet.
  - No CI: the tests need Roblox Studio on a computer.
- Source: private repository `roll-a-restaurant` and Vincent's local copy of the newer version: `tests/logic/`, `tests/play/`, the game spec (2026-12-25)
- Rule: Never show: the repository link, or a screenshot (Vincent, 2026-12-25: "remove the roblox ss image"). Do not say released, published or playable. Test counts are left out because the two versions differ.

---

## 4. Experience

### 4.1 BossLabs.AI — Software QA/QC Engineer

| Field | Value | Status |
| --- | --- | --- |
| Company | BossLabs.AI | VERIFIED |
| Company description | Builds custom business platforms for Filipino companies, shipped in weeks | VERIFIED (company mission) |
| Title | Software QA/QC Engineer | VERIFIED |
| Start | 2026-09-03 (Present) | VERIFIED |
| Responsibilities | Test client business platforms before they ship: functional and black-box QA, data-layer checks, UAT with clients, end-to-end testing, defect reporting and re-testing, UI/UX review | VERIFIED — Vincent's stated duties |
| Share of the testing | "I do all the testing." | VERIFIED — Vincent, 2026-12-25: "in Bosslabs I am the QA there, I perform all the testing" |

### 4.2 Rural Health Unit & Barangay Health Centers, Tanza, Cavite — IT Support Intern

- Title: IT Support Intern – Technical Support & Health Data Management
- Dates: February 2026 – May 2026
- Bullets (CV-QA, VERIFIED):
  - Troubleshot and validated hardware, software, printers and Windows workstations; performed software
    installation, updates, malware scanning and preventive maintenance
  - Analysed reported technical issues, reproduced problems when possible, and applied corrective actions
  - Managed and validated electronic health records using Microsoft Office and SQL-based systems, checking data
    accuracy, completeness and consistency
  - Supported users with technical issues while maintaining confidentiality and data accuracy
- Note: the CV spells "Troubleshooted"; the site uses "Troubleshot".

### 4.3 Google Developer Groups (GDG), Polytechnic University of the Philippines – Manila — DataCamp Scholar

- Dates: January 2025 – November 2025
- Bullets (CV-QA, VERIFIED):
  - Completed training in SQL, Data Engineering, Cloud Computing, Data Visualization, Machine Learning and Data
    Science
  - Developed practical SQL and data analysis skills through hands-on querying, validation and data management

---

## 5. Testing at BossLabs.AI

Kept general (**Vincent, 2026-12-25**: "don't name the projects specifically, make it general"). The site shows the
role, the duties in 4.1 and the areas below, and nothing about any single project: no names, industries, system
types, outcomes, bug counts, regions, screenshots or documents. The anonymous case studies of revision 2 are
withdrawn.

### 5.1 What gets tested

Vincent tests every build against these areas: Functionality · UI/UX · Data Integrity · Permissions & Security ·
Workflow/Business Logic · Performance · Reliability & Error Handling · Compatibility & Responsiveness ·
Integration · Reports & Outputs · Regression · User Acceptance / Client Requirements.

(His checklist is described as 13 areas; 12 are on record. Show these 12 until the 13th is supplied, and do not
say "13".)

---

## 6. Skills

Only tools actually used in the repos, at BossLabs.AI or listed on the CV.

| Group | Skills | Evidence |
| --- | --- | --- |
| Testing | Manual and exploratory testing · functional testing · regression testing · test planning · test case development · test design (EP, BVA, decision tables, state transition) · bug reporting · UAT · UI/UX validation | qa-engineering-journey, BossLabs.AI, CV |
| UI automation | Playwright · Page Object Model · fixtures · cross-browser (Chromium, Firefox, WebKit) | playwright-framework-template |
| API testing | Playwright request API · Postman · REST · contract/schema testing (Zod) · Supertest | api-testing-framework, taskflow |
| Unit testing | Vitest · coverage (v8) | taskflow-under-test |
| Accessibility | WCAG 2.2 AA · axe-core · keyboard audits · ARIA | accessibility-testing |
| Security testing | OWASP Top 10 · OWASP ZAP · Trivy · npm audit · security headers · session/cookie checks · access control | security-testing, taskflow |
| Performance | k6 · SLO thresholds · load/stress/spike/soak/breakpoint · root-cause experiments | performance-testing |
| Data and databases | SQL · MySQL · SQLite · database testing · data validation · relational database design | qa-engineering-journey, LegataLink, internship, CV |
| AI testing | LLM eval harness (classification, extraction, safety, schema) | qa-engineering-journey |
| Languages and web | TypeScript · JavaScript (Node 22) · PHP · Laravel · HTML/CSS · Bash | repos, LegataLink, CV |
| CI/CD and tooling | GitHub Actions · Docker · Git · GitHub · ESLint · Prettier · Dependabot · VS Code · XAMPP | repos, CV |
| IT and systems | Windows 10/11 · Linux (basic) · TCP/IP · LAN/WAN · OSI · system troubleshooting · Active Directory (basic) · hardware/software installation | internship, CV |
| Security foundations | Information assurance · network security · access control · data protection | CV-IT, coursework, Fortinet cert |
| Learning | AWS · Cloud Engineering · Cybersecurity | profile README (mark "learning") |

Show "learning" items visually distinct from proven skills. No percentage bars or ratings.

---

## 7. Education

| Field | Value |
| --- | --- |
| Degree | Bachelor of Science in Information Technology |
| School | Cavite State University — Trece Martires City Campus |
| Graduated | August 2026 (VERIFIED — Vincent) |
| GPA | 1.80 (Philippine scale, 1.00 highest) — show only on the resume page, with the scale note |
| Honors | Dean's Lister (CV wording: "intermittent Dean's Lister"; site shows "Dean's Lister") |
| Relevant coursework | Software Engineering · Database Management · Web Systems & Technologies · Information Assurance & Security · Systems Administration · Computer Networks |
| Capstone | LegataLink (3.11) |

---

## 8. Certifications

| Certification | Issuer | Date |
| --- | --- | --- |
| Introduction to the Threat Landscape 3.0 | Fortinet | July 2026 |
| Introduction to SQL | DataCamp | April 2025 |
| Understanding Data Engineering | DataCamp | Jan–Apr 2025 |
| Understanding Cloud Computing | DataCamp | Jan–Apr 2025 |
| Understanding Data Topics | DataCamp | Jan–Apr 2025 |
| Understanding Data Visualization | DataCamp | Jan–Apr 2025 |
| Understanding Machine Learning | DataCamp | Jan–Apr 2025 |
| Understanding Data Science | DataCamp | Jan–Apr 2025 |

Credential URLs: TODO (optional). If supplied, link each one.

---

## 9. Timeline

| Date | Event | Kind |
| --- | --- | --- |
| 2025-01 to 2025-11 | DataCamp Scholar, GDG PUP Manila | education |
| 2025-04 | DataCamp: Introduction to SQL | milestone |
| 2026-02 to 2026-05 | IT Support Intern, Rural Health Unit & Barangay Health Centers, Tanza | work |
| 2026 | Capstone: LegataLink reservation system for Legata Familia Resort | project |
| 2026-07 | Fortinet: Introduction to the Threat Landscape 3.0 | milestone |
| 2026-08 | Graduated BS Information Technology, Cavite State University | education |
| 2026-09-03 | Joined BossLabs.AI as Software QA/QC Engineer | work |
| 2026-09-17 | Started qa-engineering-journey | project |
| 2026-09-18 | Started taskflow-under-test | project |
| 2026-09-22 | Started playwright-framework-template | project |
| 2026-09-28 | Started api-testing-framework and accessibility-testing | project |
| 2026-10-05 | Started security-testing | project |
| 2026-10-20 | Security findings report: 8 findings mapped to OWASP Top 10 | milestone |
| 2026-10-24 | Published performance-testing (k6) | project |
| 2026-12-05 | Started Gercon | project |
| 2026-12-10 | Started playwright-ci | project |
| 2026-12-22 | Started Sentimo | project |
| 2026-12-24 | Started Roll a Restaurant | project |
| Next | SDET · Cybersecurity · Cloud Engineering (AWS) | next |

---

## 10. Remaining gaps (none block the build; each field stays hidden until filled)

1. LinkedIn URL (coming once Vincent recovers his account)
2. Optional: a straight-on headshot with a plain background to replace the current photo
3. More LegataLink screens: rooms, resort map, booking flow, admin (no real guest data)
4. Whether LegataLink's repo can be made public (otherwise, no repo link)
5. Credential URLs for certifications
6. The 13th QA checklist area
7. Domain name and GitHub repo name for the site (defaults: Vercel URL, `VincentJerico/portfolio`)
8. ~~Spoken languages~~ — resolved 2026-10-24: English, Tagalog (Section 1)

## 11. CV handling

- Neither existing CV mentions the BossLabs role or the QA automation portfolio, and both include a phone number.
- So the site does **not** serve either PDF. Instead, `/resume` is built from this data, and the downloadable PDF
  is generated from `/resume` at build time (spec Section 7.7), so it is always current and never includes the
  phone number or postal code.
- Keep the original CVs private.

## 12. GitHub notes (2026-12-25)

1. The profile README and bio say "QA Engineer"; the site says "Software QA/QC Engineer".
2. `taskflow-under-test` still has a commented-out live demo line in its README; there is no live demo.
3. The GitHub profile website field can point at this site.
