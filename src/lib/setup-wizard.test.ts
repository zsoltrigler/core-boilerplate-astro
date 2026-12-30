import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { applySetup, readField } from "../../scripts/setup-wizard.mjs"

const config = readFileSync(new URL("../config.ts", import.meta.url), "utf8")
// dup-ok: tesztadat, a palettában nem szereplő szín, hogy a csere látható legyen
const NEW_COLOR = "#123456"

describe("applySetup", () => {
  it.each([
    'Say "hello"',
    "Zsolt's site",
    `Both "kinds" of 'quotes'`,
    "Árvíztűrő tükörfúrógép — ő, ű",
    "Cost $& $1 $$ \\ back`tick` ${x}",
  ])("keeps %s intact and readable on the next run", (value) => {
    const updated = applySetup(config, { name: value, description: value })
    expect(readField(updated, "name")).toBe(value)
    expect(readField(updated, "description")).toBe(value)
    // * A second run over the already-written file must work too.
    expect(readField(applySetup(updated, { name: "Again" }), "name")).toBe("Again")
    // * The rest of the file is untouched.
    expect(updated.split("\n")).toHaveLength(config.split("\n").length)
  })

  it("replaces only the light brandPrimary and the site lang", () => {
    const updated = applySetup(config, { brandPrimary: NEW_COLOR, lang: "hu" })
    expect(readField(updated, "brandPrimary")).toBe(NEW_COLOR)
    expect(readField(updated, "lang")).toBe("hu")
    // * Only one line differs for each of the two fields — the dark override stays.
    const changed = updated.split("\n").filter((line, i) => line !== config.split("\n")[i])
    expect(changed).toHaveLength(2)
  })

  it("changes nothing when a field is missing", () => {
    expect(() => applySetup("export const SITE = {}", { name: "x" })).toThrow(/nothing was changed/)
  })
})
