// @ts-check
/* eslint-disable no-console */
import { readFileSync, renameSync, writeFileSync } from "node:fs"
import { createInterface } from "node:readline/promises"
import { fileURLToPath } from "node:url"
import { hexColorPattern } from "./validate-config.mjs"

const configPath = fileURLToPath(new URL("../src/config.ts", import.meta.url))

// * A JS string literal in either quote style — Prettier switches to single quotes
//   when the value holds more double than single quotes.
const LITERAL = `"(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*'`

/** Each field's pattern captures (1) everything before the value and (2) the value.
 * Names are anchored to a line start so `brandPrimary` never matches a longer key.
 * @type {Record<string, RegExp>}
 */
const FIELDS = {
  name: new RegExp(`(\\bname:\\s*)(${LITERAL})(?=,\\s*\\n\\s*description:)`),
  description: new RegExp(`(\\bdescription:\\s*)(PLACEHOLDER_DESCRIPTION|${LITERAL})(?=,)`),
  lang: new RegExp(`(^\\s*lang:\\s*)(${LITERAL})(?=,)`, "m"),
  brandPrimary: new RegExp(`(^\\s*brandPrimary:\\s*)(${LITERAL})(?=,)`, "m"),
}

/** @type {Record<string, string>} */
const ESCAPES = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f" }

/** Reads a field's current value, or undefined when it is missing or still a placeholder.
 * @param {string} source
 * @param {string} field
 * @returns {string | undefined}
 */
export function readField(source, field) {
  const literal = source.match(FIELDS[field])?.[2]
  if (!literal || !/^["']/.test(literal)) return undefined
  return literal
    .slice(1, -1)
    .replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_, /** @type {string} */ esc) =>
      esc.length > 1 ? String.fromCharCode(parseInt(esc.slice(1), 16)) : (ESCAPES[esc] ?? esc)
    )
}

/** Serialises a value the way Prettier would, so the written file stays formatted.
 * @param {string} value
 */
function toLiteral(value) {
  const json = JSON.stringify(value)
  const doubles = value.split('"').length - 1
  const singles = value.split("'").length - 1
  if (doubles <= singles) return json
  return `'${json.slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`
}

/** Returns the source with the given fields replaced. Throws — changing nothing —
 * when a field can't be found.
 * @param {string} source
 * @param {Record<string, string>} values
 */
export function applySetup(source, values) {
  return Object.entries(values).reduce((result, [field, value]) => {
    if (!FIELDS[field].test(result)) {
      throw new Error(`Can't find "${field}" in src/config.ts — nothing was changed.`)
    }
    // ! Replacement function: a "$" in the value must not be read as a pattern.
    return result.replace(FIELDS[field], (_, prefix) => prefix + toLiteral(value))
  }, source)
}

/** @param {string} value */
const isLanguageCode = (value) => /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(value)

async function main() {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  // ! rl.question() called repeatedly is unreliable once stdin isn't a real TTY
  //   (e.g. piped input in a test) — only the first call resolves, the rest hang
  //   indefinitely. Pulling lines directly from the interface's async iterator
  //   works correctly for both piped and interactive input.
  const lines = rl[Symbol.asyncIterator]()
  /** @param {string} question @param {string} fallback */
  const ask = async (question, fallback) => {
    process.stdout.write(`${question} (${fallback}): `)
    const { value, done } = await lines.next()
    const answer = done ? "" : value.trim()
    return answer || fallback
  }

  console.log("\nCore Boilerplate setup wizard — press Enter to accept the default in ()\n")

  const source = readFileSync(configPath, "utf-8")

  /** Asks until the answer passes; the current value always does.
   * @param {string} question
   * @param {string} current
   * @param {(value: string) => boolean} isValid
   * @param {string} hint
   */
  const askValid = async (question, current, isValid, hint) => {
    for (;;) {
      const answer = await ask(question, current)
      if (answer === current || isValid(answer)) return answer
      console.log(`  ✗ "${answer}" ${hint}`)
    }
  }

  const name = await ask("Site name", readField(source, "name") ?? "Core Boilerplate")
  const description = await ask(
    "Site description (one sentence, used for SEO)",
    readField(source, "description") ?? "A production-ready Astro site."
  )
  const lang = await askValid(
    'Language code (e.g. "en", "hu", "de")',
    readField(source, "lang") ?? "en",
    isLanguageCode,
    "isn't a language code — try again, e.g. en or pt-BR"
  )
  const brandPrimary = await askValid(
    "Brand primary color (hex)",
    readField(source, "brandPrimary") ?? "#4f46e5",
    (value) => hexColorPattern.test(value),
    "isn't a valid hex color — try again, e.g. #4f46e5"
  )

  rl.close()

  const updated = applySetup(source, { name, description, lang, brandPrimary })
  // * Write-then-rename, so an interrupted run can't leave a half-written config.
  writeFileSync(`${configPath}.tmp`, updated)
  renameSync(`${configPath}.tmp`, configPath)

  console.log("\n✓ src/config.ts updated.\n")
  console.log("Still to do by hand (see README.md → After cloning):")
  console.log("  2. Replace public/og-default.jpg (1200×630px JPG or PNG)")
  console.log("  3. Replace the favicon (public/favicon.svg + .ico/.png variants)")
  console.log(
    "  4. Delete src/pages/ui.astro and src/components/showcase/ when done referencing them\n"
  )
}

// * Only when executed directly — the tests import applySetup.
if (process.argv[1]?.endsWith("setup-wizard.mjs")) main()
