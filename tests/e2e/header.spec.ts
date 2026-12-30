import { expect, test } from "@playwright/test"

const MOBILE = { width: 390, height: 800 }
const DESKTOP = { width: 1280, height: 800 }

test("Escape closes the mobile menu and returns focus to its button", async ({ page }) => {
  await page.setViewportSize(MOBILE)
  await page.goto("/")
  const toggle = page.locator("[data-mobile-menu-toggle]")
  await toggle.click()
  await page.locator("#mobile-menu").getByRole("link").first().focus()

  await page.keyboard.press("Escape")
  await expect(page.locator("#mobile-menu")).toBeHidden()
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await expect(toggle).toBeFocused()
})

for (const [name, viewport] of [
  ["mobile", MOBILE],
  ["desktop", DESKTOP],
] as const) {
  for (const from of ["/", "/ui"]) {
    test(`Features leads to the homepage section from ${from} (${name})`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto(from)
      if (name === "mobile") await page.locator("[data-mobile-menu-toggle]").click()
      await page.getByRole("banner").getByRole("link", { name: "Features" }).click()

      await expect(page).toHaveURL(/\/#features$/)
      await expect(page.locator("#features")).toBeInViewport()
    })
  }
}
