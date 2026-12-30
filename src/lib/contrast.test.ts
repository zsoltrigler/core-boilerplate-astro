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
      dark: { ...COLORS.dark, brandPrimaryText: "#5b5fef" },
    }).map((f) => f.name)
    expect(failures).toContain("brandPrimaryText on bgBase (dark)")
    expect(failures).toContain("brandPrimaryText on bgElevated (dark)")
  })

  it("falls back to the brand color, so a missing dark text color is reported", () => {
    const failures = findContrastFailures({ ...COLORS, dark: { bgBase: "#0f172a" } })
    expect(failures.map((f) => f.name)).toContain("brandSecondaryText on bgBase (dark)")
  })
})
