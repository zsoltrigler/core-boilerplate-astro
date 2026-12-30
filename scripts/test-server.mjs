// @ts-check
/* eslint-disable no-console */
import { spawn, spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { connect } from "node:net"
import { fileURLToPath } from "node:url"
import { setTimeout as sleep } from "node:timers/promises"

// * The one place that decides which port the automated checks use and how their server
//   starts — playwright.config.ts and .lighthouserc.cjs both import it.
// * The test port is the dev server's port + 1, so tests never touch (or silently reuse)
//   a running dev server, and a project that changes its `dev` port moves both.
//   PREVIEW_PORT overrides it.
//
//   node scripts/test-server.mjs preview [--build]  → the built site (Playwright)
//   node scripts/test-server.mjs dev                → a second dev server (Lighthouse)
//   node scripts/test-server.mjs port               → prints the port

const ASTRO_DEFAULT_PORT = 4321

/** @param {string} devScript the package.json "dev" script */
export function testPortFor(devScript, override = "") {
  if (override) return Number(override)
  const port = /(?:--port|-p)[ =](\d+)/.exec(devScript)?.[1]
  return Number(port ?? ASTRO_DEFAULT_PORT) + 1
}

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"))
export const TEST_PORT = testPortFor(pkg.scripts?.dev ?? "", process.env.PREVIEW_PORT)

/**
 * Whether anything is listening — checked on both loopback addresses, since a server
 * bound to only one of them would still answer "localhost".
 * @param {number} port
 */
export async function isPortBusy(port) {
  const probe = (/** @type {string} */ host) =>
    new Promise((resolve) => {
      const socket = connect({ port, host })
      socket.once("connect", () => {
        socket.destroy()
        resolve(true)
      })
      socket.once("error", () => resolve(false))
    })
  return (await Promise.all([probe("127.0.0.1"), probe("::1")])).some(Boolean)
}

/** @param {string[]} args */
const astroArgs = (args) => ["exec", "astro", ...args]

/** @param {"preview" | "dev"} mode @param {boolean} build */
async function serve(mode, build) {
  // ! Refuse a taken port: whatever answers there is not the project under test.
  if (await isPortBusy(TEST_PORT)) {
    console.error(
      `Port ${TEST_PORT} is already in use. Stop that server, or set PREVIEW_PORT to a free port.`
    )
    process.exit(1)
  }

  if (build) {
    const result = spawnSync("pnpm", astroArgs(["build"]), { stdio: "inherit" })
    if (result.status !== 0) process.exit(result.status ?? 1)
  }
  if (mode === "dev") {
    // * The toolbar adds a "Learn more" link that fails Lighthouse's link-text audit.
    spawnSync("pnpm", astroArgs(["preferences", "disable", "devToolbar"]), { stdio: "inherit" })
  }

  // ! --ignore-lock: runs in the foreground next to a running dev/preview server of this
  //   project, and never daemonizes (which Astro 7 otherwise does under AI agents).
  const server = spawn("pnpm", astroArgs([mode, "--ignore-lock", "--port", String(TEST_PORT)]), {
    stdio: "inherit",
  })
  server.on("exit", (code) => process.exit(code ?? 0))
  for (const signal of /** @type {const} */ (["SIGINT", "SIGTERM"])) {
    process.on(signal, () => server.kill(signal))
  }

  while (!(await isPortBusy(TEST_PORT))) await sleep(200)
  console.log(`Test server ready at http://localhost:${TEST_PORT}`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, flag] = process.argv.slice(2)
  if (mode === "port") console.log(TEST_PORT)
  // ! No top-level await: .lighthouserc.cjs require()s this module.
  else if (mode === "preview" || mode === "dev") void serve(mode, flag === "--build")
  else {
    console.error("Usage: node scripts/test-server.mjs <preview [--build] | dev | port>")
    process.exit(1)
  }
}
