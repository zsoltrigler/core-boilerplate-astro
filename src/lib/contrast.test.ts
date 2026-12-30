import { describe, expect, it } from "vitest"
import { findContrastFailures } from "../../scripts/contrast-check.mjs"
import { COLORS } from "../config"

describe("contrast check", () => {
  it("passes for the shipped palette", () => {
    expect(findContrastFailures(COLORS)).toEqual([])
  })

  it("catches brand text that is unreadable on dark backgrounds", () => {
    const failures = findContrastFailures({
      ...COLORS,
      // dup-ok: tesztadat, a javítás előtti olvashatatlan sötét márkaszín
      dark: { ...COLORS.dark, brandPrimaryText: "#5b5fef" },
    }).map((f) => f.name)
    expect(failures).toContain("brandPrimaryText on bgBase (dark)")
    expect(failures).toContain("brandPrimaryText on bgElevated (dark)")
  })

  it("falls back to the brand color, so a missing dark text color is reported", () => {
    const failures = findContrastFailures({ ...COLORS, dark: { bgBase: COLORS.dark!.bgBase } })
    expect(failures.map((f) => f.name)).toContain("brandSecondaryText on bgBase (dark)")
  })
})
