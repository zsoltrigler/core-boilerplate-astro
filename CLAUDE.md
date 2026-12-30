# Core Boilerplate — Claude Instructions

## Project overview

Production-ready Astro 7 + Tailwind 4 boilerplate. Free marketing tool for a premium template business. Every decision optimises for: 100/100 Lighthouse, WCAG AA enforced at build time, and clean DX for developers who clone it.

## Stack

- **Astro 7** (SSG)
- **Tailwind CSS v4** (CSS-first config via `@theme`)
- **TypeScript** (strict mode)
- **pnpm** (package manager)

## Key architecture decisions

### Color tokens

All colors live in `src/config.ts` → `COLORS`. A Vite plugin in `astro.config.mjs` injects them into `global.css` at build time as CSS custom properties. Brand color used as text has its own `brand*Text` token (`text-(--color-brand-primary-text)`); `src/lib/color-tokens.ts` resolves both palettes for the build and the contrast check. **Never hardcode colors anywhere else** — including named Tailwind colors (`bg-white`, `bg-black`) and `rgba()`/hex literals; every color, including UI chrome like the modal backdrop scrim (`COLORS.overlay`), goes through a token.

`COLORS.dark` is **optional** — single-theme templates can omit it entirely; `generateColorTokens()` skips the `.dark {}` CSS block when it's absent, and `scripts/contrast-check.mjs` skips dark-mode pairs the same way. Pair this with `SITE.singleTheme = true` in `config.ts`, which skips the FOUC-prevention script and dark `theme-color` meta in `BaseLayout.astro`.

### Icons

All icons are [line-md](https://icon-sets.iconify.design/line-md/) via `astro-icon` (`import { Icon } from "astro-icon/components"`, `<Icon name="line-md:..." />`) — inlined at build time, zero runtime JS. **Every `<Icon>` must be `is:inline`** — astro-icon's dedupe (a per-request counter per icon name that emits the `<symbol>` only for the first non-inline instance, the rest just `<use href>`) is unreliable under Astro's parallel sibling rendering: an `is:inline` icon elsewhere on the page can consume the first slot before e.g. the Header renders, leaving its `<use>` pointing at an undefined symbol (blank icon). `is:inline` always emits the full SVG regardless of the counter. Icons inserted at runtime via plain DOM APIs (e.g. `Toast.astro`'s variant icons) can't use `<Icon>` since it only resolves at build time — embed the SVG markup as a string literal instead.

### WCAG AA enforcement

`scripts/contrast-check.mjs` checks color pairs at build time. Locally: warns. In CI (`CI=true`): throws and blocks the build. Run standalone with `pnpm check:contrast`.

### Config validation

`scripts/validate-config.mjs` validates `COLORS`, `SITE`, `NAV_LINKS`, and `SOCIAL_LINKS` against a Zod schema at build time (hex color format, non-empty required fields, valid URLs). Unlike the contrast check, this always throws — a malformed config shape is a hard error, not a style nitpick. Run standalone with `pnpm check:config`.

### CSS strategy

`cssCodeSplit: false` in Vite config — all CSS lands in one file, preventing render-blocking component CSS chunks.

### Mobile safe-area insets

`BaseLayout.astro`'s viewport meta sets `viewport-fit=cover` (required for `env(safe-area-inset-*)` to resolve to non-zero) and `global.css` exposes it as four reusable `:root` custom properties — `--safe-area-top`, `--safe-area-right`, `--safe-area-bottom`, `--safe-area-left`. Any new `position: fixed` component flush against a physical screen edge (not `absolute`-relative-to-trigger like `Dropdown`, not a top-layer popover like `Tooltip`, not centered like `Modal`) must add the matching inset via a Tailwind arbitrary value, e.g. `pb-[calc(1rem+var(--safe-area-bottom))]` — see `Toast.astro`/`Drawer.astro` for worked examples, and CONTRIBUTING.md → "Mobile safe-area insets" for the full writeup.

### Tooltip — top layer + anchor positioning

`Tooltip.astro`'s bubble is a `popover="manual"` element positioned with CSS Anchor Positioning (`anchor-name` per instance from the bubble id, `position-area` from `placement`, `position-try-fallbacks: flip-block, flip-inline`). Top layer means no `overflow-hidden` ancestor can clip it and hidden bubbles are `display: none`. `manual` because `auto` light-dismisses/closes other popovers and `hint` isn't Baseline. Show/hide is done in the component script (hover/focus with a short hide delay for WCAG 1.4.13 hoverability, Esc dismisses). Without anchor positioning an `@supports` fallback docks the bubble to the viewport bottom. Don't reintroduce `absolute` + `group-hover` positioning or JS `getBoundingClientRect` placement.

### Security headers and CSP

`security.csp` in `astro.config.mjs` is **on by default**: Astro hashes every bundled script/style and writes the policy as a `<meta http-equiv="content-security-policy">` tag (build/preview only — `astro dev` has none). Base policy: `default-src 'self'`, `img-src 'self' data:`, `object-src 'none'`, `base-uri`/`form-action 'self'`; `'unsafe-inline'` is scoped to `style-src-attr` only (inline `style=""` custom properties). A downstream adds external origins (analytics, font host, Turnstile) to `scriptDirective.resources` / `directives` — commented example in the config. The only inline classic script is the theme FOUC script, kept in `src/lib/theme-script.ts` and hashed in `astro.config.mjs` (it can't be a bundled module: that would run after first paint). `<meta>` ignores `frame-ancestors`, so the static headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, `frame-ancestors`) come from `src/lib/security-headers.ts`, which generates `public/_headers` (Cloudflare/Netlify) and the `headers` block of `vercel.json`; `security-headers.test.ts` fails if they drift. HSTS is a hosting setting, not set here. `<ClientRouter />` is incompatible with the CSP; Shiki works only through `<Code>` with the CSS-variables theme (`style` attributes), so `markdown.syntaxHighlight` is `false`. New components: no inline event handlers, no new unhashed inline `<script>`; use bundled `<script>` blocks.

### Prefetch

`prefetch: { prefetchAll: true }` in `astro.config.mjs` — every same-origin link prefetches its target HTML on hover/focus by default. Plain `prefetch: true` alone would only add the prefetch script without prefetching anything, since it requires opting in each link via `data-astro-prefetch`; `prefetchAll` is what makes every link opt-in by default (opt a link back out with `data-astro-prefetch="false"`).

### View Transitions — intentionally not used

Astro's `<ClientRouter />` (View Transitions) is not included in `BaseLayout`. Don't add `astro:page-load` event listeners or other View-Transitions-specific re-init logic to component scripts — without the router, that event never fires beyond the initial page load, so it's dead code. If View Transitions are added back in the future, re-audit every component script for idempotent re-init (some rely on one-time DOM flags or module-level state that assumes a single execution).

### Release automation

`.github/workflows/release-please.yml` is configured to auto-merge the standing release PR once its own CI run passes. This requires a `RELEASE_PLEASE_TOKEN` repo secret — PRs/merges made with the default `GITHUB_TOKEN` don't trigger downstream workflows, which would otherwise leave the required CI check permanently pending.

### Project renaming (downstream forks)

release-please anchors its version bump to a `<package.json name>-v<version>` git tag. A downstream project that keeps the full core-boilerplate git history (e.g. `git clone` + an `upstream` remote) and then hand-edits `package.json`'s `name` desyncs that anchor — release-please falls back to the oldest reachable commit and folds the entire inherited history into one release the first time its workflow runs. `scripts/rename-project.mjs` (`pnpm rename`) handles this: it detects the init mode (no git / fresh history / inherited history with old tags) and only creates an anchor tag when the dangerous case applies. See CONTRIBUTING.md → "Renaming this project" for the downstream-facing writeup.

### CI cost control

`ci.yml` is economical on purpose (private downstream repos burn Actions minutes). One single job (`CI gate`, the one required check; billed minutes are rounded up per job) with one build, cached images (`node_modules/.astro/assets`) and Playwright browsers, drafts skipped until "ready for review", cancel-in-progress per PR. Local development runs targeted checks only; the full set starts at "ready for review" and is not repeated before merge. The `changes` step (inside the `build` job, so the required check never stays pending) decides per PR: lint, type-check, unit tests, build and Chromium e2e for any app-code/behaviour change; **Firefox + WebKit** added when the change is engine-dependent rendering/behaviour (`.astro`/`.css`/client JS, e2e specs, Playwright/Astro config), **Lighthouse CI** when it touches what Lighthouse audits (layouts, pages, global/layout/section/ui components, Astro config, `.lighthouserc.cjs`, `robots.txt`). Classification is per file by what it affects (the `classify` function in `ci.yml`; the run summary lists each file's class): plain text/data, images, unit specs and server-side code stay on Chromium; an unclassifiable file is escalated and flagged ⚠️ so uncertainty is visible. The `full-e2e` / `lighthouse` labels force them manually; a push to `main` runs nothing when the same tree is already green on the merged PR or only the version files changed, otherwise everything; the weekly schedule (skipped for a tree with a full green run) and `workflow_dispatch` are the broad check. Skipping on `main` needs positive evidence: any API error runs. Verified exceptions run nothing: docs-only PRs (Markdown outside `src/`/`public/`, `docs/`, `research_notes/`, `reports/`) and release PRs (`release-please--*` touching only `CHANGELOG.md`/manifest/`package.json` with a `"version"`-only diff; the branch name alone isn't trusted). The **`CI gate`** summary separates "passed" from "skipped (reason)". Results are tied to the run's commit, so a new push (e.g. an automatic fix) restarts the checks. The browser lists are the `E2E_*_BROWSERS` env vars at the top of the file. Playwright runs 2 workers in CI; tests tagged `@layout` (engine-independent markup/CSS/breakpoint checks) are excluded from Firefox/WebKit via `grepInvert`. Width sweeps use `BREAKPOINT_WIDTHS = [320, 390, 639, 640, 767, 768, 1023, 1024, 1279, 1280, 1440]` (Tailwind sm/md/lg/xl ±1 px, since bugs appear at the switch). See CONTRIBUTING.md → "CI and Actions minutes" and "Testing".

### CI billing exception

If CI cannot start because of a billing problem (every failing check annotated "spending limit"/"payments have failed" — a test failure, unknown failure or running check never qualifies), the PR may be merged only after every check CI would require for it passes **locally** on the exact head commit (including Firefox/WebKit and Lighthouse where `classify` asks for them), reusing only results valid for the same content hash and environment. The summary names the commit, results and local-vs-CI differences; the CI is shown as **not run**. A required check that cannot run locally stops the procedure for a maintainer decision. Merge needs explicit maintainer approval after the results; GitHub protection stays; the only exception is the configured PR-only repository-admin bypass on the "Protect main" ruleset. GitHub does not verify the billing reason or the approval — the workflow (`merge-gate.sh`, `ci-local.sh`, explicit maintainer approval) does. Every stored local result, the base line included, is reusable only for the same content **and** environment. Details: CONTRIBUTING.md → "CI billing exception".

### Image cache notice

Astro re-encodes every image on each build unless `node_modules/.astro/assets` survives between builds, and only the host's build cache can keep it (GitHub Actions `actions/cache` is already in `ci.yml`; Cloudflare Workers Builds has a "Build cache" switch on the trigger; Vercel/Netlify have their own). The build can't enforce that, so `scripts/image-cache-notice.mjs` (`imageCacheNotice()` integration) only warns via `logger.warn` (at `astro:build:done`) when `CI`/`WORKERS_CI`/`VERCEL`/`NETLIFY` is set, `config.cacheDir/assets` was missing or empty at build start and was non-empty after the build (images really were encoded — no false alarm for projects without optimised images) — never fails the build, never speaks on a local build. Keep it host-agnostic: provider names appear only in the message text.

### Lighthouse CI

`.lighthouserc.cjs` boots the project via `astro dev` (a second one on the test port, see `scripts/test-server.mjs`), not `astro preview` or a static `dist/` serve — those depend on the configured adapter/output mode (`static` vs a server adapter like Vercel/Cloudflare/Node), so a downstream fork adding a server adapter would otherwise break this check. `astro dev` behaves identically regardless of adapter, and this check only audits SEO/best-practices (not performance), so the dev server is sufficient.

### git rerere for downstream forks

`scripts/enable-rerere.mjs` runs from the `prepare` script (every `pnpm install`) and turns on `git config rerere.enabled true` for the clone. `rerere.enabled` is a local, per-clone setting — not version-controlled — so it doesn't propagate to downstream forks on its own; wiring it into `prepare` (already used for Husky) means every clone gets it without an extra manual step. It matters for downstream projects that keep an `upstream` remote, since the same files (`package.json` name/version, `.release-please-manifest.json`) tend to conflict on every upstream merge.

## Commands

```bash
pnpm dev            # dev server
pnpm build          # production build (runs contrast checks)
pnpm type-check     # astro check
pnpm format         # prettier
pnpm check:contrast # WCAG contrast check standalone
pnpm check:config   # config schema validation standalone
pnpm check:unused   # Knip: unused files, exports, dependencies
pnpm setup          # interactive wizard: name/description/lang/brand color → src/config.ts
pnpm rename         # rename the project safely (package.json name, manifest, release-please tag anchor)
```

## Component locations

- `src/components/ui/` — Accordion, Alert, Avatar, Badge, Breadcrumb, Button, Card, Checkbox, CodeWindow, Combobox, Divider, Drawer, Dropdown, EmptyState, FormField, IconButton, Input, Modal, Pagination, Progress, Radio, Select, Skeleton, Spinner, StatTile, Stepper, Table, Tabs, Textarea, Toast, Toggle, Tooltip
- `src/components/layout/` — Container, Section
- `src/components/sections/` — page-level sections (hero, pricing, testimonials, …) composed from `ui/` + `layout/` — see CONTRIBUTING.md for the convention
- `src/components/global/` — Header, Footer, PageAccent, ThemeToggle (**not** wired into Header automatically — add it via `<Header><ThemeToggle slot="nav-end" /></Header>`)
- `src/components/showcase/` — `/ui` page demo sections — **delete when using as project base**
- `src/utils/` — shared component helpers: `aria.ts`, `field-styles.ts`, `field-error.ts`, `field-count.ts` (form fields), `dialog.ts` (all Modal/Drawer behaviour), `new-tab.ts`, `unique-id.ts`

## Pages

- `src/pages/index.astro` — főoldal
- `src/pages/ui.astro` — komponens showcase (`/ui`)
- `src/pages/404.astro` — 404 oldal
- `src/pages/robots.txt.ts` — dinamikus robots.txt

## What NOT to touch

- `src/styles/global.css` — the `/* @inject-color-tokens */` marker is replaced at build time; do not edit the generated block
- `dist/` — build output, git-ignored

## Project rules (moved from the global Claude file, 2026-11-29)

- Spacing between elements only with `gap` (no margin/space-* stacking).
- Pre-PR checklist includes `pnpm check:contrast`.
- No staging branch: PRs go to `main`, merged only with "Squash and merge".
- Never add a custom `changelog-sections` to `release-please-config.json`.
