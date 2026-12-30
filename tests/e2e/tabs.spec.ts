import { expect, test } from "@playwright/test"
import { gotoSection } from "./helpers"

test.beforeEach(async ({ page }) => {
  await gotoSection(page, "tabs")
})

test("clicking a tab activates it and shows its panel", async ({ page }) => {
  const overviewTab = page.getByRole("tab", { name: "Overview" })
  const usageTab = page.getByRole("tab", { name: "Usage" })

  await expect(overviewTab).toHaveAttribute("aria-selected", "true")
  await expect(usageTab).toHaveAttribute("aria-selected", "false")

  await usageTab.click()
  await expect(usageTab).toHaveAttribute("aria-selected", "true")
  await expect(overviewTab).toHaveAttribute("aria-selected", "false")

  const usagePanel = page.locator("#panel-usage")
  await expect(usagePanel).toBeVisible()
})

test("ArrowRight/ArrowLeft move focus and activate the neighboring tab", async ({ page }) => {
  const overviewTab = page.getByRole("tab", { name: "Overview" })
  const usageTab = page.getByRole("tab", { name: "Usage" })
  const propsTab = page.getByRole("tab", { name: "Props" })

  await overviewTab.focus()
  await page.keyboard.press("ArrowRight")
  await expect(usageTab).toBeFocused()
  await expect(usageTab).toHaveAttribute("aria-selected", "true")

  await page.keyboard.press("ArrowRight")
  await expect(propsTab).toBeFocused()

  await page.keyboard.press("ArrowLeft")
  await expect(usageTab).toBeFocused()
})

test("Home/End jump to the first/last tab", async ({ page }) => {
  const overviewTab = page.getByRole("tab", { name: "Overview" })
  const propsTab = page.getByRole("tab", { name: "Props" })

  await overviewTab.focus()
  await page.keyboard.press("End")
  await expect(propsTab).toBeFocused()

  await page.keyboard.press("Home")
  await expect(overviewTab).toBeFocused()
})

test("only the selected tab is in the Tab order", async ({ page }) => {
  const tablist = page.getByRole("tablist").first()
  await expect(tablist.locator("[tabindex='0']")).toHaveText("Overview")
  await tablist.getByRole("tab", { name: "Overview" }).focus()
  await page.keyboard.press("ArrowRight")
  await expect(tablist.locator("[tabindex='0']")).toHaveText("Usage")
  await expect(tablist.locator("[tabindex='-1']")).toHaveCount(2)
})

test("Home/End don't scroll the page", async ({ page }) => {
  await page.getByRole("tab", { name: "Overview" }).focus()
  const before = await page.evaluate(() => window.scrollY)
  await page.keyboard.press("End")
  await page.keyboard.press("Home")
  await page.waitForTimeout(400) // * Smooth scrolling would still be under way.
  expect(await page.evaluate(() => window.scrollY)).toBe(before)
})

test("instances with identical tab ids work independently", async ({ page }) => {
  const twins = page.getByTestId("twin-tabs")
  await twins.getByRole("tab", { name: "Second B" }).click()

  await expect(twins.getByRole("tab", { name: "First A" })).toHaveAttribute("aria-selected", "true")
  await expect(twins.getByRole("tabpanel")).toHaveCount(2)
  const ids = await page.locator("[id]").evaluateAll((els) => els.map((el) => el.id))
  expect(ids.filter((id) => /^(tab|panel)-/.test(id))).toEqual([
    ...new Set(ids.filter((id) => /^(tab|panel)-/.test(id))),
  ])
})
