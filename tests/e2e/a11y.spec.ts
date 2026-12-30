import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

// * axe over every page in both themes, plus the states that only exist after an
//   interaction. Color and naming rules don't depend on the browser engine.
const violations = async (page: Page) => {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze()
  return result.violations.map(
    (v) =>
      `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} (${n.failureSummary})`).join(" | ")}`
  )
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, { tag: "@layout" }, () => {
    test.beforeEach(async ({ page }) => {
      // * Reduced motion: colors settle at once instead of mid-transition.
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" })
      await page.addInitScript((value) => localStorage.setItem("theme", value), theme)
    })

    for (const path of ["/", "/ui/", "/404"]) {
      test(`${path} has no WCAG A/AA violations`, async ({ page }) => {
        await page.goto(path)
        await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /^(?!.*dark)/)
        expect(await violations(page)).toEqual([])
      })
    }

    test("hovered brand text and buttons keep their contrast", async ({ page }) => {
      await page.goto("/")
      for (const target of [
        page.getByRole("link", { name: "Browse components" }),
        page.locator("header a[href='/']"),
      ]) {
        await target.hover()
        await page.waitForTimeout(300)
        expect(await violations(page)).toEqual([])
      }
    })

    test("open Modal, Dropdown and pill Tabs have no violations", async ({ page }) => {
      await page.goto("/ui")
      await page.getByRole("tab", { name: "Weekly" }).click()
      await page.getByRole("button", { name: "Actions" }).click()
      expect(await violations(page)).toEqual([])
      await page.keyboard.press("Escape")
      await page.click('[data-modal-open="modal-default"]')
      expect(await violations(page)).toEqual([])
    })
  })
}
