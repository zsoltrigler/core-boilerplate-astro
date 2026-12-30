import { expect, test, type Page } from "@playwright/test"
import { gotoSection } from "./helpers"

const send = (page: Page, type: string, id: string) =>
  page.evaluate(
    ([t, i]) => document.dispatchEvent(new CustomEvent(t, { detail: { id: i } })),
    [type, id]
  )

test.beforeEach(async ({ page }) => {
  await gotoSection(page, "modal")
})

test("Modal and Drawer are named by their heading", async ({ page }) => {
  await send(page, "modal:open", "modal-default")
  await expect(page.getByRole("dialog", { name: "Confirm action" })).toBeVisible()
  await page.keyboard.press("Escape")
  await send(page, "drawer:open", "drawer-right")
  await expect(page.getByRole("dialog", { name: "Right Drawer" })).toBeVisible()
})

test("scroll stays locked until the last stacked dialog closes", async ({ page }) => {
  const html = page.locator("html")
  await send(page, "modal:open", "modal-default")
  await send(page, "drawer:open", "drawer-right")

  await send(page, "drawer:close", "drawer-right")
  await expect(page.locator("#drawer-right")).toBeHidden()
  await expect(html).toHaveClass(/overflow-hidden/)

  await send(page, "modal:close", "modal-default")
  await expect(html).not.toHaveClass(/overflow-hidden/)
})

test("focus returns to the button that opened the dialog", async ({ page }) => {
  for (const [kind, id] of [
    ["modal", "modal-default"],
    ["drawer", "drawer-right"],
  ]) {
    const trigger = page.locator(`[data-${kind}-open="${id}"]`).first()
    await trigger.click()
    await expect(page.locator(`#${id}`)).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(trigger).toBeFocused()
  }
})

test("a drag that starts inside and ends on the backdrop doesn't close", async ({ page }) => {
  for (const [kind, id] of [
    ["modal", "modal-default"],
    ["drawer", "drawer-right"],
  ]) {
    await send(page, `${kind}:open`, id)
    const dialog = page.locator(`#${id}`)
    const heading = dialog.getByRole("heading")
    await expect(dialog).toBeVisible()
    await page.waitForTimeout(400) // * Drawer slide-in.
    const box = (await heading.boundingBox())!
    await page.mouse.move(box.x + 5, box.y + 5)
    await page.mouse.down()
    await page.mouse.move(2, 2, { steps: 4 })
    await page.mouse.up()
    await expect(dialog).toBeVisible()

    await page.mouse.click(2, 2)
    await expect(dialog).toBeHidden()
  }
})

test("Escape closes a Dropdown first, the Modal only on the next press", async ({ page }) => {
  await send(page, "modal:open", "modal-lg")
  const modal = page.locator("#modal-lg")
  const trigger = modal.getByRole("button", { name: "Visibility" })
  await trigger.click()
  await expect(modal.getByRole("menuitem", { name: "Public" })).toBeVisible()

  await page.keyboard.press("Escape")
  await expect(modal.getByRole("menuitem", { name: "Public" })).toBeHidden()
  await expect(modal).toBeVisible()
  await expect(trigger).toBeFocused()

  await page.keyboard.press("Escape")
  await expect(modal).toBeHidden()
})

test("a toast raised over an open Modal is visible and its action works", async ({ page }) => {
  await send(page, "modal:open", "modal-default")
  await page.evaluate(() => {
    window.toast("Draft saved.", {
      duration: 10_000,
      action: { label: "Undo", onClick: () => (document.title = "undone") },
    })
  })

  // * A real click: fails if the backdrop covers the toast or the page makes it inert.
  await page.locator("#modal-default").getByRole("button", { name: "Undo" }).click()
  await expect(page).toHaveTitle("undone")
  await expect(page.locator("#modal-default")).toBeVisible()
})

test("a toast survives the dialog closing", async ({ page }) => {
  await send(page, "modal:open", "modal-default")
  await page.evaluate(() => window.toast("Still here", { duration: 10_000 }))
  await send(page, "modal:close", "modal-default")
  await expect(page.getByText("Still here")).toBeVisible()
})
