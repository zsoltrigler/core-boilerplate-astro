import { execFileSync } from "node:child_process"
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

const script = fileURLToPath(new URL("../../scripts/rename-project.mjs", import.meta.url))

describe("rename-project", () => {
  let root: string
  const files = {
    "package.json": `${JSON.stringify({ name: "old-name", version: "2.0.0" }, null, 2)}\n`,
    ".release-please-manifest.json": `${JSON.stringify({ ".": "2.0.0" }, null, 2)}\n`,
    "CHANGELOG.md": "# Changelog\n\n## 2.0.0\n\n- something\n",
  }
  const read = (name: string) => readFileSync(join(root, name), "utf8")
  const run = (...answers: string[]) =>
    execFileSync("node", [join(root, "scripts", "rename-project.mjs")], {
      input: answers.map((a) => `${a}\n`).join(""),
      encoding: "utf8",
    })
  const expectUntouched = () => {
    for (const [name, content] of Object.entries(files)) expect(read(name)).toBe(content)
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "rename-"))
    mkdirSync(join(root, "scripts"))
    copyFileSync(script, join(root, "scripts", "rename-project.mjs"))
    for (const [name, content] of Object.entries(files)) writeFileSync(join(root, name), content)
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it("changes nothing when the name stays the same", () => {
    expect(run("")).toContain("nothing was changed")
    expectUntouched()
  })

  it.each([["no"], [""], []])("changes nothing without an explicit yes (%s)", (...answer) => {
    expect(run("new-name", "0.1.0", ...answer)).toContain("Cancelled")
    expectUntouched()
  })

  it("changes nothing when input ends before the confirmation", () => {
    run("new-name")
    expectUntouched()
  })

  it("renames and resets after a yes", () => {
    const output = run("new-name", "0.1.0", "yes")
    expect(output).toContain("release version 2.0.0 will be reset to 0.1.0")
    expect(JSON.parse(read("package.json")).name).toBe("new-name")
    expect(JSON.parse(read(".release-please-manifest.json"))["."]).toBe("0.1.0")
    expect(read("CHANGELOG.md")).toBe("# Changelog\n")
  })
})
