import { describe, expect, it } from "vitest"
import { testPortFor } from "../../scripts/test-server.mjs"

describe("testPortFor", () => {
  it("is the dev server's port + 1", () => {
    expect(testPortFor("astro dev")).toBe(4322)
    expect(testPortFor("astro dev --port 4351 --host")).toBe(4352)
    expect(testPortFor("astro dev --port=4361")).toBe(4362)
  })

  it("lets PREVIEW_PORT override it", () => {
    expect(testPortFor("astro dev --port 4330", "4399")).toBe(4399)
  })
})
