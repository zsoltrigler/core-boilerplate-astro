import { expect, test } from "@playwright/test"
import { gotoSection } from "./helpers"

test.beforeEach(async ({ page }) => {
  await gotoSection(page, "radio")
})

test("radios sharing a name select one at a time, by click and arrow keys", async ({ page }) => {
  const free = page.getByRole("radio", { name: "Free" })
  const pro = page.getByRole("radio", { name: "Pro" })
  await expect(free).toBeChecked()

  await page.locator("label", { hasText: "Pro" }).click()
  await expect(pro).toBeChecked()
  await expect(free).not.toBeChecked()

  await pro.focus()
  await page.keyboard.press("ArrowUp")
  await expect(free).toBeChecked()
  await expect(page.getByRole("radio", { name: "Enterprise" })).toBeDisabled()
})

test("the error is linked to its radio", async ({ page }) => {
  const consent = page.getByRole("radio", { name: "I accept the terms" })
  await expect(consent).toHaveAttribute("aria-invalid", "true")
  await expect(consent).toHaveAccessibleDescription("Please accept the terms to continue.")
})
