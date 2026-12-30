// * Lighthouse CI configuration — enforces SEO and best-practices at 100.
// * Run locally: pnpm exec lhci autorun
// ! Only categories that are reliably 1.0 in headless CI are asserted.
//   Performance varies too much on shared runners; accessibility false-positives
//   on CSS custom properties. Both are validated on Vercel preview instead.
// ! No `preset` key here on purpose — any lhci preset (e.g. "lighthouse:no-pwa")
//   brings its own per-audit assertions (heading-order, image-delivery-insight,
//   uses-responsive-images, etc.), all independent of the "categories:*" keys
//   below. Setting "categories:performance"/"categories:accessibility" to
//   "off" only silences the rollup score, not those inherited per-audit
//   checks — so a preset would re-introduce the exact flakiness this file
//   exists to avoid. Without a preset, only the assertions listed below run.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- lhci config is CommonJS
const { TEST_PORT } = require("./scripts/test-server.mjs")

module.exports = {
  ci: {
    collect: {
      // * Use the Astro dev server rather than serving a built output directory
      //   or `astro preview`. Both of those depend on the configured adapter/
      //   output mode (`static` vs `server` with Vercel/Cloudflare/Node/etc.) —
      //   a template that adds a server adapter would have no dist/index.html,
      //   or `astro preview` would behave differently per adapter. `astro dev`
      //   is available identically regardless of adapter, since this check only
      //   audits SEO/best-practices, not performance.
      // * scripts/test-server.mjs starts a second dev server on the test port (dev + 1),
      //   next to a running one, and refuses a port that is already taken.
      startServerCommand: "node scripts/test-server.mjs dev",
      startServerReadyPattern: "Test server ready at",
      startServerReadyTimeout: 30000,
      // * Only test the production homepage. 404 and /ui are developer-facing
      //   pages with intentional noindex — they skew SEO scores.
      url: [`http://localhost:${TEST_PORT}/`],
      numberOfRuns: 1,
    },
    assert: {
      assertions: {
        "categories:best-practices": ["error", { minScore: 1 }],
        "categories:seo": ["error", { minScore: 1 }],
      },
    },
    upload: {
      target: "temporary-public-storage",
    },
  },
}
