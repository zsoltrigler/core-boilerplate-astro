// @ts-check
/* eslint-disable no-console */
import { hex } from "wcag-contrast"
import { COLORS } from "../src/config.ts"
import { resolveColors } from "../src/lib/color-tokens.ts"

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Logs a warning locally; throws in CI to block the build.
 * @param {string} msg
 */
function warnOrThrow(msg) {
  if (process.env.CI) throw new Error(msg)
  console.warn(msg)
}

// ── Contrast pairs ────────────────────────────────────────────────────────────
// * All pairs enforce WCAG AA minimum: 4.5:1 for normal text.
// * Status colors as text on bgBase also validates the inverse (e.g. white text
//   on a status-colored button background) because contrast is symmetric.

const BACKGROUNDS = ["bgBase", "bgSurface", "bgElevated"]
const BRAND_TEXT = ["brandPrimaryText", "brandSecondaryText", "brandAccentText"]
const STATUS = ["statusSuccess", "statusWarning", "statusError", "statusInfo"]

/** Alpha-blends two hex colors, the way opacity and `color/10` utilities render.
 * @param {string} top
 * @param {string} under
 * @param {number} alpha
 */
function blend(top, under, alpha) {
  const channels = (/** @type {string} */ color) => {
    const h = color.slice(1)
    const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  }
  const [a, b] = [channels(top), channels(under)]
  return `#${a
    .map((v, i) =>
      Math.round(v * alpha + b[i] * (1 - alpha))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`
}

/** @param {Record<string, string>} c - a full palette @param {boolean} isDark */
function pairsFor(c, isDark) {
  const theme = isDark ? "dark" : "light"
  /** @type {{ name: string, fg: string, bg: string }[]} */
  const pairs = []
  const add = (/** @type {string} */ name, /** @type {string} */ fg, /** @type {string} */ bg) =>
    pairs.push({ name: `${name} (${theme})`, fg, bg })

  for (const bg of BACKGROUNDS) {
    for (const fg of ["textBase", "textMuted", ...BRAND_TEXT]) add(`${fg} on ${bg}`, c[fg], c[bg])

    // * Tinted chips (Badge primary, StatTile icon): brand text on brand/10.
    add(
      `brandPrimaryText on brandPrimary/10 over ${bg}`,
      c.brandPrimaryText,
      blend(c.brandPrimary, c[bg], 0.1)
    )

    // * Primary Button/IconButton hover: the whole button drops to opacity-90.
    add(
      `textInverted on hovered brandPrimary over ${bg}`,
      blend(c.textInverted, c[bg], 0.9),
      blend(c.brandPrimary, c[bg], 0.9)
    )
  }

  for (const bg of ["brandPrimary", "brandSecondary", "brandAccent"]) {
    add(`textInverted on ${bg}`, c.textInverted, c[bg])
  }

  // * Button/IconButton's danger variant: textInverted in light mode, the dark
  //   background color in dark mode (a bright red needs dark text).
  add(
    `${isDark ? "bgBase" : "textInverted"} on statusError`,
    isDark ? c.bgBase : c.textInverted,
    c.statusError
  )

  for (const fg of STATUS) add(`${fg} on bgBase`, c[fg], c.bgBase)

  return pairs
}

/** Every pair below 4.5:1. Dark pairs only exist when COLORS.dark does —
 * single-theme templates omit it.
 * @param {typeof COLORS} colors
 */
export function findContrastFailures(colors) {
  const { light, dark } = resolveColors(colors)
  const pairs = [...pairsFor(light, false), ...(dark ? pairsFor({ ...light, ...dark }, true) : [])]
  return pairs
    .map((pair) => ({ ...pair, ratio: hex(pair.fg, pair.bg) }))
    .filter((pair) => pair.ratio < 4.5)
}

// ── Runner ────────────────────────────────────────────────────────────────────

export function runContrastChecks() {
  for (const { name, ratio } of findContrastFailures(COLORS)) {
    warnOrThrow(
      `[contrast] FAIL "${name}": ${ratio.toFixed(2)}:1 (min 4.5:1) — fix COLORS in src/config.ts`
    )
  }
}

// * Allows direct execution: pnpm check:contrast
if (process.argv[1].endsWith("contrast-check.mjs")) {
  runContrastChecks()
}
