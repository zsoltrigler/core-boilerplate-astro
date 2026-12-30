# Contributing to Core Boilerplate

Thank you for your interest in contributing. This document covers everything you need to get started.

## Prerequisites

- [Node.js](https://nodejs.org/) 22.23.4+, 24.16+ or 26.3+ (see `engines` in `package.json`)
- [pnpm](https://pnpm.io/) 11+ (`npm install -g pnpm`)

## Setup

```bash
git clone https://github.com/zsoltrigler/core-boilerplate-astro.git
cd core-boilerplate-astro
pnpm install
pnpm dev
```

`pnpm install` also enables `git rerere` for this clone (`scripts/enable-rerere.mjs`, wired into the `prepare` script). It's a per-clone setting, not something committed to the repo, so it has to be re-enabled on every fresh checkout — this saves re-resolving the same recurring conflicts (`package.json` name/version, `.release-please-manifest.json`) every time a downstream project merges from `upstream`.

## Renaming this project

If you're starting a new project from this boilerplate and keeping its git history — e.g. `git clone` plus an `upstream` remote so you can pull in future boilerplate fixes — **don't just hand-edit `package.json`'s `name` field.** release-please anchors its version bump to a `<package-name>-v<version>` git tag; if you rename the package but no tag exists under the new name, release-please falls back to the oldest reachable commit and folds this repo's entire tagged history into one giant, wrong release the first time its workflow runs.

Run `pnpm rename` instead (`scripts/rename-project.mjs`). It asks for the new project name and starting version, then:

1. Updates `package.json`'s `name`
2. Resets `.release-please-manifest.json` to the starting version
3. Clears `CHANGELOG.md` (the inherited boilerplate history isn't relevant to your project)
4. **If** it detects inherited git history and tags under the old package name, creates the `<new-name>-v<start-version>` anchor tag on `HEAD` so release-please has the right thing to anchor to

It auto-detects how the checkout was created and adjusts accordingly:

- **No git history** (ZIP download, `degit`, or GitHub's "Use this template" button) — no old tags to conflict with, so it just updates the files.
- **Fresh git init with no old tags** — same as above.
- **Full history with `upstream`** — the tag step matters here. If you've already pushed under the old name/manifest before running this, push the new tag (`git push origin <new-name>-v<start-version>`) before your next push, and if a bad release/PR already merged on the remote, revert it by hand — the script only fixes local state.

## Branch naming

| Prefix      | When to use                               |
| ----------- | ----------------------------------------- |
| `feat/`     | New user-facing feature                   |
| `fix/`      | Bug fix                                   |
| `chore/`    | Tooling, config, build, dependencies      |
| `docs/`     | Documentation only                        |
| `refactor/` | Code rewrite without functional change    |
| `style/`    | Formatting or visual change without logic |

**One topic per branch.** If a branch is still open, add related commits to it instead of opening a new one.

## Commit messages

- Written in **English**
- Descriptive and specific — no generic placeholders
- Follow the same prefix convention as branches

```
feat: add Tooltip component with keyboard support
fix: correct contrast ratio on dark mode badge
chore: update Tailwind to v4.1
```

## Code standards

- **Prettier** — all files must be formatted according to `.prettierrc`. Format on save is configured in `.vscode/settings.json`.
- **TypeScript** — strict mode is enabled. All component props must be typed via an exported `Props` interface.
- **Comments** — use the [Better Comments](https://marketplace.visualstudio.com/items?itemName=aaron-bond.better-comments) convention:
  - `// * ` important note
  - `// ! ` warning or critical constraint
  - `// ? ` open question or consideration
  - `// TODO:` future improvement
- **Template comments** — never use `<!-- -->` inside a component's template (the part after the frontmatter's closing `---`). Astro ships HTML comments verbatim into the rendered page, so anyone opening dev tools or "View Source" sees them. Use the expression form instead — `{/* * note */}` — which is a plain JS comment inside a `{}` expression and compiles away to nothing. `<!-- -->` is only fine inside a frontmatter comment's own example code block (i.e. as text, not as a live comment) and is never fine as an actual template comment, template-level or JS.
- **Blank lines** — always add a blank line between sibling HTML elements.
- **Attribute forwarding** — every UI component forwards the global HTML attributes (`id`, `data-*`, `aria-*`, `hidden`, …) to its root element: `Props` extends the matching `HTMLAttributes<…>` and the rest of the props is spread onto the root via `...rest` (form fields forward to the underlying control instead). Attributes a component's own script or semantics depend on (e.g. `data-alert`, `role="alert"`) are spread _after_ `...rest` so they can't be overridden. Don't silently drop extra attributes in a new component.
- **Icons** — use `astro-icon` with the [line-md](https://icon-sets.iconify.design/line-md/) set (`<Icon name="line-md:..." />` from `"astro-icon/components"`). Never hand-write inline `<svg>` markup for a new icon; only fall back to a raw SVG string when the icon must be inserted at runtime via plain DOM APIs (e.g. `Toast.astro`'s variant icons), since `<Icon>` only resolves at build time.

## Colors and design tokens

Edit colors **only** in `src/config.ts`. They are injected into CSS at build time — never edit the generated `@theme` block in `global.css` directly. Brand color used as **text** uses the `…-text` token (`text-(--color-brand-primary-text)`), never the fill color. Never hardcode a color anywhere else, including named Tailwind colors (`bg-white`, `bg-black`) and `rgba()`/hex literals — even UI chrome like the modal backdrop scrim goes through a token (`COLORS.overlay`).

`COLORS.dark` is optional — single-theme templates can omit it entirely (pair with `SITE.singleTheme = true`, which skips the FOUC-prevention script and dark `theme-color` meta in `BaseLayout.astro`, and puts `class="single-theme"` on `<html>`). That class switches off the global 0.2s light/dark colour transition on `*` (plus the `--grid-line` and `html.theme-switching` rules) in `global.css` — with a single theme they would only delay every hover/state change. Components' own Tailwind `transition-*` utilities and the `prefers-reduced-motion` rule are unaffected; two-theme templates behave exactly as before. If you touch `scripts/contrast-check.mjs`, keep dark-mode pairs guarded behind a `COLORS.dark` check so it doesn't crash for single-theme configs.

WCAG AA contrast is checked automatically at build time. Fix any warnings before opening a PR.

## Client-side (live) form validation

`FormField` (used by `Input`, `Select`, `Textarea` and `Combobox`) always renders its error element — `<p id="{id}-error" role="alert">`, empty and `hidden` until there is an error — so client code has somewhere to write to. Use `setFieldError` from `src/utils/field-error.ts` instead of wiring the ARIA attributes by hand:

```ts
import { setFieldError } from "../utils/field-error"

input.addEventListener("blur", () =>
  setFieldError(input, input.validity.valid ? null : "Enter a valid email address.")
)
```

`setFieldError(control, message)` shows the message (un-hides the error element so screen readers announce it), sets `aria-invalid="true"` on the control — which also switches on the red field styling — and puts the error id first in `aria-describedby`, keeping the hint id. `setFieldError(control, null)` reverts all three, so no `aria-describedby` reference is left dangling. It works the same for an error that was rendered on the server via the `error` prop. The control needs an `id` (the `name` fallback counts) and must be rendered through `FormField`; otherwise the call is a no-op. See the "Live validation" example in the `/ui` Input section.

## Mobile safe-area insets

`BaseLayout.astro`'s viewport meta includes `viewport-fit=cover`, which lets the page draw under the notch/Dynamic Island and home-indicator bar on modern phones — required for `env(safe-area-inset-*)` to resolve to anything other than `0`.

`global.css` registers four reusable `:root` custom properties from those `env()` values: `--safe-area-top`, `--safe-area-right`, `--safe-area-bottom`, `--safe-area-left` (each falls back to `0px` when unsupported). Any component that's `position: fixed` and flush against a physical screen edge should add the matching inset to its padding/offset via a Tailwind arbitrary value, e.g.:

```
top-[calc(1rem+var(--safe-area-top))]
pb-[calc(1rem+var(--safe-area-bottom))]
```

The `calc()` is additive on top of the component's normal spacing, not a replacement for it — this guarantees a minimum gap from the notch/indicator even when the inset itself is `0` (desktop browsers, older phones). `Toast.astro` (top-anchored) and `Drawer.astro` (edge-to-edge top/bottom, plus whichever side it slides in from) both use this pattern — check them for a worked example before adding a new fixed-position component.

Components positioned `absolute` relative to a trigger element (`Dropdown`) or centered via the global `dialog` rule (`Modal`) don't need this — they aren't flush against a physical screen edge.

## Table column alignment

`Table.astro` is a slot-based wrapper — you write plain `<thead>`/`<tbody>`/`<tfoot>`/`<tr>`/`<th>`/`<td>` inside it, and it applies global styling (padding, borders, uppercase headers, etc.) via `[&_thead_th]`-style descendant selectors on the `<table>` itself. Header cells default to left-aligned text.

To right- or center-align an individual header/cell (e.g. a numeric column, or an "Actions" header), add `data-align="right"` or `data-align="center"` directly to that `<th>`/`<td>` — don't reach for a plain `class="text-right"` on the cell, since it has lower CSS specificity than the component's own `[&_thead_th]`/`[&_tbody_td]` rules and gets silently overridden. `data-align` works because `Table.astro` pairs it with a selector scoped to the same element (e.g. `[&_thead_th[data-align="right"]]`), which is inherently more specific than the base rule, so it wins without `!important`. See the "Table" section on `/ui` for a worked example.

## Opening Modal/Drawer from code, and Dropdown `closeOnSelect`

Everything Modal and Drawer share (opening, backdrop click, scroll lock, focus return) lives in `src/utils/dialog.ts`; change it there, not in the components.

`Modal.astro` and `Drawer.astro` share the same three ways to open, all routed through one `open()` in `src/utils/dialog.ts`:

- **Trigger** — `data-modal-open="<id>"` / `data-drawer-open="<id>"` on any element.
- **`openOnLoad` prop** — opens on page load. Use it when the server decides the panel should be visible, e.g. a "Added to cart" drawer after a POST → redirect.
- **Custom events** — `document.dispatchEvent(new CustomEvent("drawer:open", { detail: { id: "cart" } }))`; same for `modal:open`. `drawer:close` / `modal:close` close the panel the same way.

`Dropdown.astro` closes on any click inside its panel by default. Pass `closeOnSelect={false}` for a panel of form controls (e.g. filter Checkboxes) — clicks inside no longer close it, while outside click, Escape and the trigger still do. Because such a panel isn't a menu, it switches to `role="dialog"` (give it a `label` for its accessible name) and the trigger announces `aria-haspopup="dialog"`. The setting is exposed as `data-dropdown-close-on-select="false"` on the root element.

## Testing

- **Test port** — Playwright and Lighthouse never use the dev server: `scripts/test-server.mjs` (the one source) serves them on the `dev` script's port + 1 (`PREVIEW_PORT` overrides), builds first outside CI, and stops with an error if the port is taken.
- **Vitest** (`pnpm test`) — unit tests for framework-agnostic logic in `src/utils/` (e.g. `aria.ts`, `field-styles.ts`, `field-error.ts`). Add a `*.test.ts` file next to any new pure-logic utility.
- **Playwright** (`pnpm test:e2e`) — cross-browser (Chromium, Firefox, WebKit) interaction tests, in `tests/e2e/`, for every JS-powered component (`Modal`, `Drawer`, `Dropdown`, `Tabs`, `Toast`, `Tooltip`, `Combobox`, `ThemeToggle`, the mobile menu). These drive the real `/ui` showcase page in a real browser rather than mocking the DOM — Astro's component `<script>` blocks rely on native browser APIs (`<dialog>`, popover, focus) that jsdom doesn't faithfully emulate. When you add a new interactive component, add its spec here instead of reaching for Vitest + jsdom.
- **Width sweeps test the breakpoints, not a fixed step.** A spec that checks layout (overflow, card sizing) across widths uses a `BREAKPOINT_WIDTHS` array following the Tailwind scale — `[320, 390, 639, 640, 767, 768, 1023, 1024, 1279, 1280, 1440]` (sm 640, md 768, lg 1024, xl 1280, each one pixel below and at the breakpoint, plus a small phone, a common phone and a wide desktop). Bugs show up at the switch, so a 20 px-step sweep only adds cost. If a project defines its own breakpoints, add them the same way. Tag such sweeps `{ tag: "@layout" }` so they run on Chromium only (see [CI and Actions minutes](#ci-and-actions-minutes)).
- **Accessibility** (`tests/e2e/a11y.spec.ts`) — axe (WCAG A/AA) over every page in light and dark, plus hover, open Modal and Dropdown states. Add a new interactive state there when a component gets one.
- **Unused code** — `pnpm check:unused` (Knip, `knip.json`). Everything under `components/{global,layout,sections,ui}` counts as used, so a reusable component without a demo is never flagged for deletion.
- Both suites run in CI (see [CI and Actions minutes](#ci-and-actions-minutes) for which browsers run where). Run `pnpm exec playwright install --with-deps chromium firefox webkit` once locally before your first `pnpm test:e2e`.

## CI and Actions minutes

CI is economical by default, because private downstream repos pay for Actions minutes:

| Event                                         | What runs                                                                                                                                                               |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pull request                                  | Lint, unused code, type-check, unit tests, build, e2e on **Chromium**. Escalates by changed paths (see below). Draft PRs are skipped until "ready for review".          |
| Push to `main`                                | **Nothing** if the same file tree is already green on the merged PR, or the push only bumps the version files. Otherwise everything: full e2e matrix and Lighthouse CI. |
| Weekly (Monday)                               | Full e2e matrix and Lighthouse CI on `main`, unless this exact tree already had a full green run.                                                                       |
| Release PR (`release-please--*` branch)       | **Nothing** — the job reports success without running any step.                                                                                                         |
| PR labelled `full-e2e`                        | Full e2e matrix (manual override; the paths already trigger it for browser-dependent changes).                                                                          |
| PR labelled `lighthouse`                      | Lighthouse CI (manual override; the paths already trigger it for audited changes). Adding the label re-runs the whole workflow once.                                    |
| Manual **Run workflow** (`workflow_dispatch`) | Full e2e matrix and Lighthouse CI.                                                                                                                                      |

Other details:

- **One job.** Everything runs in sequence in the `CI gate` job: every started job is billed rounded up to a whole minute and repeats the setup. The trade-off is a longer wall-clock wait on a full run, and a re-run repeats the whole job.
- **What the skip on `main` gives up:** after a Chromium-only PR, Firefox, WebKit and Lighthouse run at the next weekly run, not right after the merge. A PR that was behind `main` produces a different tree, so the push runs everything. Any API error or missing data also runs everything. For an immediate broad check use **Run workflow** or label the PR `full-e2e` + `lighthouse`.

- **Targeted checks while developing, the full set once per PR.** Locally run only what the change needs (`pnpm test`, `pnpm type-check`, `pnpm lint`, one spec); CI's full set starts when the PR is ready for review, so a small edit never starts the whole suite. Before merge nothing is re-run: a green PR is merged as is, and the broad Firefox/WebKit/Lighthouse run on `main` happens weekly.
- **What a PR must pass before it can be merged** (the one required check is **`CI gate`**):
  - any change to application code or behaviour: lint, type-check, unit tests, build and Chromium e2e;
  - **by what the change affects, not by folder** (the `classify` function in the `changes` step; the run summary lists every changed file with its class): engine-dependent rendering or behaviour (`.astro`/`.css`/client-side JS, e2e specs, Playwright or Astro config) also runs Firefox and WebKit; what Lighthouse audits on the homepage (layouts, pages, global/layout/section/ui components, Astro config, `.lighthouserc.cjs`, `robots.txt`) also runs Lighthouse CI;
  - plain text and data (Markdown, JSON, `src/config.ts`), images, unit specs and server-side code (endpoints, middleware, security headers, scripts) stay on build + Chromium e2e — they do not force three browsers or Lighthouse by themselves;
  - a file that cannot be classified is **escalated and flagged** (⚠️ uncertain) in the run summary, so an uncertain call is visible and never silently cheap;
  - documentation-only and version-bump-only PRs (the verified exceptions below) run nothing.
    A failed, cancelled, missing or still-running run keeps `CI gate` from passing. Its run summary lists every check as **passed**, **skipped (with the reason)** or **failed**, so a skipped check can never be mistaken for a passed one. Results belong to the commit the run started for: a new push (including an automatic fix) starts a new run, and the old results do not count.
- **Branch protection:** require the `CI gate` check on `main` (Settings → Branches → Protect main → required status checks; it replaces the older "Type check & build").
- **One run per PR** — a new push cancels the older PR run. Runs for pushes to `main` are never cancelled or replaced, and neither is the Release Please workflow.
- **Docs-only PRs** (Markdown, `docs/`, `research_notes/`, `reports/`) skip all steps. Markdown under `src/` or `public/` still counts as code, since it can be site content. The skip happens inside the job, and `CI gate` reports it as "skipped — docs-only change", so the required check still reports and never hangs as "pending".
- **Release PRs** are skipped the same way, but only when the PR touches nothing except `CHANGELOG.md`, `.release-please-manifest.json` and `package.json`, and the `package.json` diff is only the `"version"` line — the branch name alone is never trusted (fork PRs can pick any name). The job succeeds, so the auto-merge (`gh pr merge --auto`, or a `workflow_run`-triggered merge that checks for a `success` conclusion) still fires. After the merge, the push to `main` runs nothing either (same version-only check).
- **Image cache:** the job caches `node_modules/.astro/assets` (Astro's optimised-image cache) with `actions/cache`. The key is the OS, the installed Astro version and a hash of `src/assets/**`, `public/**`, `astro.config.mjs` and `pnpm-lock.yaml`; `restore-keys` falls back to the newest cache for the same Astro version, so a changed asset only re-encodes that asset. On a hit the build logs `(reused cache entry)` instead of re-encoding — a project with hundreds of images saves minutes per run. The cache is split into `actions/cache/restore` + `actions/cache/save`, and the save step runs with `if: always()` (skipped on an exact-key hit), so the already-encoded images are stored even when the build fails or hits the job timeout — plain `actions/cache` only saves after a successful job, so a cold build that timed out would leave the next run cold again. The job's `timeout-minutes` is 40, which leaves room for a cold build, all three browsers and Lighthouse.
- **Host image cache (any provider):** the build cannot keep `node_modules/.astro/assets` between builds by itself — only the host's build cache can (GitHub Actions: the `actions/cache` step above; Cloudflare Workers Builds: the trigger's **Build cache** switch; Vercel and Netlify: their own build cache). Without it every build re-encodes every image (minutes instead of seconds). `scripts/image-cache-notice.mjs` (`imageCacheNotice()` in `astro.config.mjs`) logs a warning at the end of the build when `CI`, `WORKERS_CI`, `VERCEL` or `NETLIFY` is set, Astro's `cacheDir/assets` was missing or empty at build start **and** images were encoded during the build (a project without optimised images stays silent). It only warns — the build never fails — and a local build never says anything.
- **Playwright workers:** `workers: 2` in CI (the private-repo runner has 2 vCPUs; Playwright's CI default is 1). Raise `retries`/lower `workers` in `playwright.config.ts` if a downstream spec turns out flaky under parallelism.
- **`@layout` tag:** tests tagged `{ tag: "@layout" }` verify markup, CSS or breakpoint behaviour that does not depend on the browser engine (width sweeps, "every section follows the design rule" loops). The Firefox and WebKit projects have `grepInvert: /@layout/`, so these run on Chromium only. Engine-dependent tests (fonts, scroll-driven animation support, header, forms, JS components) stay untagged and run on all three browsers.
- **Changing the browsers:** edit `E2E_PR_BROWSERS` / `E2E_FULL_BROWSERS` at the top of `.github/workflows/ci.yml` — the only place they are defined.
- The Playwright browser cache key uses the installed Playwright version (resolved from `pnpm-lock.yaml`) and the selected browsers; the pnpm store is cached via `actions/setup-node`.

### CI billing exception

When GitHub Actions cannot start because of a billing problem (a spending limit or failed payments), the required `CI gate` cannot turn green, yet the change may still have to ship. This is a narrow, maintainer-approved exception, not a way around failing checks.

- **When it applies:** only when every failing check run on the PR's head commit carries the billing annotation ("spending limit" / "payments have failed"). A failing test, an unknown failure, a missing annotation or a still-running check never qualifies.
- **What must be true locally:** every check the CI would require for _this_ PR passes on the exact commit being merged — lint, type-check, unit tests, build and Chromium e2e, plus Firefox + WebKit and Lighthouse where the change's classification asks for them (the same `relevant_files` / `classify` functions in `ci.yml`, read from the file, so CI and local cannot drift). Every stored result — the full base line (lint, type-check, unit tests, formatting, duplication, contrast, config, build) as well as each browser run and Lighthouse — is reused only when the content hash **and** the environment (OS, Node major, pnpm version; for Lighthouse also the local Chrome version) match, so identical file content in a changed environment is never accepted on its own; a failure invalidates the stored result; only missing or invalid checks re-run.
- **If a required check cannot run locally** (missing browser, test port busy), the procedure stops and puts the gap in front of the maintainer; nothing is downloaded or skipped silently.
- **The summary** names the verified commit, each result (passed now / reused / failed / not required) and the real local-vs-CI differences (OS, Node version, Playwright, the CI testing the merge result while local tests the PR head). The skipped CI is shown as **not run**, never as passed — no status is faked.
- **Merging** happens only after the maintainer has seen the results and explicitly approved; it is never automatic, whatever the PR type. Publishing is a separate decision under the project's own rules, and is followed by a short smoke check of the deployed version.
- **GitHub protection stays on, with one PR-only exception that is actually configured.** The ruleset **Protect main** (pull request required, `CI gate` required, no deletion, no force push) has a single bypass actor: the **repository admin role with mode "Pull requests only"** — usable solely when merging a PR, still blocked for direct pushes, and recorded in the audit log. **GitHub does not check the billing reason or the approval:** the bypass is a permission, nothing more. That the exception is used only for a verified billing failure, only after the local results were shown, and only with the maintainer's explicit approval is guaranteed by the workflow (`merge-gate.sh` verifies the billing annotation on every failing check and always returns manual for it, `ci-local.sh` runs and reports the verification, and the merge itself waits for the maintainer's explicit word), not by the GitHub permission. Alternatives, if the bypass is ever not wanted: fix the billing problem or raise the spending limit; temporarily relaxing the ruleset is **not** done automatically, because it removes the protection for everything.

## Security headers and Content-Security-Policy

- **CSP** is on by default (`security.csp` in `astro.config.mjs`). Astro hashes every bundled script and style and emits the policy as a `<meta>` tag, so it is **only active in `pnpm build` / `pnpm preview`** — `pnpm dev` does not enforce it. Check a CSP change against a production build, with the browser console open; `tests/e2e/csp.spec.ts` loads each page from the build and fails on any CSP violation.
- **Adding an external origin** (analytics, web-font host, embeds, Cloudflare Turnstile): add it to the matching directive in `astro.config.mjs` — scripts to `scriptDirective.resources`, everything else (`font-src`, `frame-src`, `connect-src`, …) to `directives`, where an entry for a name replaces the default, so repeat `'self'`. A Turnstile widget needs `https://challenges.cloudflare.com` in both `script-src` and `frame-src`. The config has a commented example.
- **Inline code:** a bundled `<script>` block is hashed automatically. An `is:inline` script, an inline event handler (`onclick=`) or a `set:html` script is not and will be blocked — move it into a bundled `<script>`. Inline `style=""` attributes are allowed (`style-src-attr 'unsafe-inline'`); `<style>` elements stay hashed. The theme script is the one exception: see `src/lib/theme-script.ts`.
- **Shiki** colors each token with a `style=""` attribute. The `<Code>` component with the CSS-variables theme (homepage) works because `style-src-attr` allows attributes; Markdown highlighting stays off (`syntaxHighlight: false`) — use `"prism"` for Markdown code blocks.
- **Incompatible with this CSP:** Astro's `<ClientRouter />`.
- **Static headers** are defined once in `src/lib/security-headers.ts` and rendered into `public/_headers` (Cloudflare Pages, Netlify) and `vercel.json` (`headers`). Other hosts need the same list in their own format. After editing the list, regenerate both files — `pnpm test` shows the expected output when they drift.
- **HSTS** (`Strict-Transport-Security`) is not set in code: enable it in the hosting or DNS-zone settings (Cloudflare: SSL/TLS → Edge Certificates → HSTS; Vercel and Netlify send it on their own domains by default), and only once HTTPS works on every subdomain.

## Pull requests

- Open a PR against `main`
- Keep each PR focused on a single topic
- The CI pipeline must pass before merging
- PRs are merged by the maintainer — do not self-merge
- The one exception is the standing release-please PR, which auto-merges itself once its own CI run passes — this is the only PR that isn't human-merged

## Project structure

```
src/
├── components/
│   ├── global/     # Header, Footer, ThemeToggle, PageAccent
│   ├── layout/     # Section, Container
│   ├── sections/   # Page sections composed from ui/ + layout/ primitives
│   └── ui/         # Accordion, Alert, Avatar, Badge, Breadcrumb, Button,
│                   # Card, Checkbox, CodeWindow, Combobox, Divider, Drawer,
│                   # Dropdown, EmptyState, FormField, IconButton, Input, Modal,
│                   # Pagination, Progress, Radio, Select, Skeleton, Spinner,
│                   # StatTile, Stepper, Table, Tabs, Textarea, Toast, Toggle, Tooltip
├── layouts/        # BaseLayout.astro
├── pages/          # index.astro, ui.astro, 404.astro
├── styles/         # global.css
├── lib/            # build-time and server-side modules (security headers, color tokens)
├── utils/          # shared helpers for components (aria, field styles, dialog, unique ids, new-tab)
└── config.ts       # single source of truth for all site config
```

## Building page sections

`src/components/sections/` is where page-level sections live (hero, pricing,
testimonials, FAQ, etc.) — one `.astro` file per section, composed from the
`ui/` and `layout/` primitives. Don't hand-roll markup that a primitive
already covers (see "Code standards" above); a section file should mostly be
`<Section>` / `<Container>` scaffolding plus `ui/` components wired to props.

```
src/components/sections/
├── Hero.astro
├── Pricing.astro
├── Testimonials.astro
└── Faq.astro
```

- One section per file, PascalCase, named after what it shows (`Pricing.astro`, not `Section3.astro`).
- Accept content via a typed `Props` interface (title, items, etc.) rather than hardcoding copy — the same section should be reusable across templates with different content.
- If a section is only ever used on one page, it's still worth extracting once the page file gets long — keeps `pages/*.astro` readable.

**Gotcha: components with dynamic named slots.** `Tabs` renders one
`<slot name={tab.id} />` per entry in its `tabs` prop — the slot name is
whatever `id` you gave that tab, not a fixed set like `"header"` or
`"footer"`. The caller must tag each content block with a matching
`slot="<id>"` attribute:

```astro
<Tabs
  tabs={[
    { id: "overview", label: "Overview" },
    { id: "specs", label: "Specs" },
  ]}
>
  <p slot="overview">...</p>
  <p slot="specs">...</p>
</Tabs>
```

There's no compile-time check tying `tabs` to your slots — a typo'd or
renamed `id` just renders an empty panel with no error. Keep the `tabs`
array and the slotted content next to each other in the file so they're
easy to eyeball together, and grep for the `id` string when you rename one.

**Gotcha: dynamically generated tab lists.** If your `tabs` array itself
comes from a `.map()` (not hand-written like above), you can't tag the
matching content with `slot={tab.id}` inside another `.map()` — Astro's
compiler loses the closure scope of a dynamically computed `slot` attribute
on a mapped child and throws a `ReferenceError` at render time. Use the
`render` field on each `Tab` instead, which Astro renders as a normal
component reference (no slot assignment involved):

```astro
---
const tabs = data.map((d) => ({
  id: d.id,
  label: d.label,
  render: TabPanel, // an imported .astro component
}))
---

<Tabs tabs={tabs} />
```

`TabPanel` receives no props from `Tabs` — read whatever it needs from
module-level state or wrap it per-item with a small factory if it needs
per-tab data.
