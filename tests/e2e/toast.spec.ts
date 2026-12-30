import { expect, test } from "@playwright/test"
import { gotoSection } from "./helpers"

test.beforeEach(async ({ page }) => {
  await gotoSection(page, "toast")
})

test("window.toast renders a toast with the message and auto-dismisses", async ({ page }) => {
  await page.evaluate(() => {
    ;(window as unknown as { toast: (msg: string, opts?: object) => void }).toast("Saved!", {
      variant: "success",
      duration: 300,
    })
  })

  const toast = page.locator("#toast-container").getByText("Saved!")
  await expect(toast).toBeVisible()
  await expect(toast).toBeHidden({ timeout: 2000 })
})

test("supports multiple simultaneous toasts", async ({ page }) => {
  await page.evaluate(() => {
    const w = window as unknown as { toast: (msg: string, opts?: object) => void }
    w.toast("First", { duration: 5000 })
    w.toast("Second", { duration: 5000 })
  })

  await expect(page.locator("#toast-container").getByText("First")).toBeVisible()
  await expect(page.locator("#toast-container").getByText("Second")).toBeVisible()
})

test("action button fires onClick and dismisses immediately", async ({ page }) => {
  await page.evaluate(() => {
    const w = window as unknown as {
      toast: (msg: string, opts?: object) => void
      __undoClicked?: boolean
    }
    w.toast("Row deleted.", {
      duration: 10000,
      action: {
        label: "Undo",
        onClick: () => {
          w.__undoClicked = true
        },
      },
    })
  })

  const toast = page.locator("#toast-container").getByText("Row deleted.")
  await expect(toast).toBeVisible()

  await page.locator("#toast-container").getByRole("button", { name: "Undo" }).click()

  await expect(toast).toBeHidden()
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __undoClicked?: boolean }).__undoClicked)
    )
    .toBe(true)
})

test("showcase undo trigger renders an actionable toast", async ({ page }) => {
  await page.getByRole("button", { name: "Delete row" }).click()

  const toast = page.locator("#toast-container").getByText("Row deleted.")
  await expect(toast).toBeVisible()

  await page.locator("#toast-container").getByRole("button", { name: "Undo" }).click()
  await expect(toast).toBeHidden()
  await expect(page.locator("#toast-container").getByText("Delete undone.")).toBeVisible()
})

test("a second click doesn't run the action again", async ({ page }) => {
  const runs = await page.evaluate(() => {
    let count = 0
    window.toast("Once", { duration: 10_000, action: { label: "Run", onClick: () => count++ } })
    const button = document.querySelector<HTMLButtonElement>("#toast-container button")!
    button.click()
    button.click()
    return count
  })
  expect(runs).toBe(1)
})

test("a throwing action still dismisses the toast", async ({ page }) => {
  await page.evaluate(() => {
    window.toast("Boom", {
      duration: 10_000,
      action: {
        label: "Run",
        onClick: () => {
          throw new Error("expected")
        },
      },
    })
  })
  await page.locator("#toast-container").getByRole("button", { name: "Run" }).click()
  await expect(page.getByText("Boom")).toBeHidden()
})

test("the countdown pauses while the toast is hovered or focused", async ({ page }) => {
  await page.evaluate(() =>
    window.toast("Read me", { duration: 600, action: { label: "Act", onClick: () => {} } })
  )
  const toast = page.locator("#toast-container").getByText("Read me")

  await toast.hover()
  await page.waitForTimeout(1000)
  await expect(toast).toBeVisible()

  await page.locator("#toast-container").getByRole("button", { name: "Act" }).focus()
  await page.mouse.move(2, 400)
  await page.waitForTimeout(1000)
  await expect(toast).toBeVisible()

  await page.getByRole("button", { name: "Delete row" }).focus()
  await expect(toast).toBeHidden({ timeout: 3000 })
})
