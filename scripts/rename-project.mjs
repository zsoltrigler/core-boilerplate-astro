// @ts-check
/* eslint-disable no-console */
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { createInterface } from "node:readline/promises"
import { fileURLToPath } from "node:url"

const rootDir = fileURLToPath(new URL("..", import.meta.url))
const packageJsonPath = fileURLToPath(new URL("../package.json", import.meta.url))
const manifestPath = fileURLToPath(new URL("../.release-please-manifest.json", import.meta.url))
const changelogPath = fileURLToPath(new URL("../CHANGELOG.md", import.meta.url))

// ! Deliberately rejects scoped npm names (@org/name) — this boilerplate's
//   package.json name is a site-name-style identifier, not a published/scoped
//   package, so scoping was never a supported input.
const projectNamePattern = /^[a-z0-9][a-z0-9-]*$/
const semverPattern = /^\d+\.\d+\.\d+$/

/** @param {string[]} args @returns {string | null} */
function git(args) {
  try {
    return execFileSync("git", args, { cwd: rootDir, encoding: "utf-8" }).trim()
  } catch {
    return null
  }
}

/** Detects how this checkout was initialised, since release-please anchors
 * its version bump to a `<package-name>-v<version>` git tag — if that tag
 * doesn't exist under the *current* package name, it falls back to the
 * oldest reachable commit and folds the entire inherited history into one
 * release. This only matters when git history + old tags are present.
 */
function detectInitMode() {
  if (!existsSync(`${rootDir}/.git`)) {
    return { hasGit: false, hasHistory: false, oldTagPrefixes: [] }
  }

  const revCount = git(["rev-list", "--count", "HEAD"])
  const hasHistory = revCount !== null && Number(revCount) > 1

  // ! `--merged HEAD` matters: plain `git tag -l` lists every tag in the repo's
  //   object database, including ones unreachable from the current branch (e.g.
  //   left over from a fetch into an unrelated branch). Scoping to HEAD's own
  //   history avoids treating an unrelated stale tag as "inherited history".
  const allTags = git(["tag", "-l", "--merged", "HEAD"])?.split("\n").filter(Boolean) ?? []
  const tagPattern = /^(.+)-v\d+\.\d+\.\d+$/
  const oldTagPrefixes = [
    ...new Set(allTags.map((t) => t.match(tagPattern)?.[1]).filter((p) => p !== undefined)),
  ]

  return { hasGit: true, hasHistory, oldTagPrefixes }
}

/** What a reset would overwrite: changelog entries and a different recorded version.
 * @param {Record<string, string> | undefined} manifest
 * @param {string} startVersion
 */
function resetLosses(manifest, startVersion) {
  /** @type {string[]} */
  const losses = []
  const changelog = existsSync(changelogPath) ? readFileSync(changelogPath, "utf-8") : ""
  if (changelog.replace(/^# Changelog\s*/, "").trim()) {
    losses.push("CHANGELOG.md has entries, they will be deleted")
  }
  const versions = Object.values(manifest ?? {}).filter((v) => v !== startVersion)
  if (versions.length > 0) {
    losses.push(`release version ${versions.join(", ")} will be reset to ${startVersion}`)
  }
  return losses
}

/** Writes every file or none: originals are restored if any write fails.
 * @param {[string, string][]} writes
 */
function writeAll(writes) {
  const originals = writes.map(([path]) =>
    existsSync(path) ? readFileSync(path, "utf-8") : undefined
  )
  try {
    for (const [path, content] of writes) writeFileSync(path, content)
  } catch (error) {
    writes.forEach(([path], i) => {
      const original = originals[i]
      if (original !== undefined) writeFileSync(path, original)
    })
    throw error
  }
}

async function main() {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const lines = rl[Symbol.asyncIterator]()
  /** @param {string} question @param {string} fallback */
  const ask = async (question, fallback) => {
    process.stdout.write(`${question} (${fallback}): `)
    const { value, done } = await lines.next()
    const answer = done ? "" : value.trim()
    return answer || fallback
  }

  console.log("\nCore Boilerplate project renamer\n")

  const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8"))
  const currentName = packageJson.name

  let newName
  for (;;) {
    newName = await ask("New project name (npm-safe, e.g. my-project)", currentName)
    if (newName === currentName || projectNamePattern.test(newName)) break
    console.log(`  ✗ "${newName}" isn't a valid package name — lowercase, digits, hyphens only`)
  }

  if (newName === currentName) {
    rl.close()
    console.log(`\nThe project is already called "${currentName}" — nothing was changed.`)
    return
  }

  let startVersion
  for (;;) {
    startVersion = await ask("Starting version", "0.1.0")
    if (semverPattern.test(startVersion)) break
    console.log(`  ✗ "${startVersion}" isn't a valid semver, e.g. 0.1.0`)
  }

  // * Everything is asked before anything is written, so cancelling (or Ctrl+C)
  //   leaves the project untouched.
  const manifest = existsSync(manifestPath)
    ? JSON.parse(readFileSync(manifestPath, "utf-8"))
    : undefined
  const losses = resetLosses(manifest, startVersion)
  if (losses.length > 0) {
    console.log("\nRenaming resets the release history:")
    for (const loss of losses) console.log(`  - ${loss}`)
    const answer = await ask('Type "yes" to continue', "no")
    if (answer !== "yes") {
      rl.close()
      console.log("\nCancelled — nothing was changed.")
      return
    }
  }

  rl.close()

  const { hasGit, hasHistory, oldTagPrefixes } = detectInitMode()
  const inheritedHistory = hasGit && hasHistory && oldTagPrefixes.length > 0
  const staleNameTags = oldTagPrefixes.filter((p) => p !== newName)

  console.log("\nDetected:")
  console.log(
    `  git history:        ${hasGit ? (hasHistory ? "multiple commits" : "single/no commit") : "no"}`
  )
  console.log(
    `  inherited old tags:  ${oldTagPrefixes.length ? oldTagPrefixes.join(", ") : "none"}`
  )

  packageJson.name = newName
  /** @type {[string, string][]} */
  const writes = [[packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`]]
  // * Manifest reset to the new starting version; the inherited changelog is dropped.
  if (manifest) {
    for (const key of Object.keys(manifest)) manifest[key] = startVersion
    writes.push([manifestPath, `${JSON.stringify(manifest, null, 2)}\n`])
  }
  writes.push([changelogPath, "# Changelog\n"])
  writeAll(writes)

  console.log(`\n✓ package.json: "${currentName}" → "${newName}"`)
  if (manifest) console.log(`✓ .release-please-manifest.json reset to ${startVersion}`)
  console.log("✓ CHANGELOG.md cleared")

  // * The dangerous case: history + tags under an old package name survive in this
  //   checkout, but no tag exists yet under the new name — release-please has
  //   nothing to anchor to and will fold the whole inherited history into one release.
  let tagCreated = false
  if (inheritedHistory && staleNameTags.length > 0) {
    const newTag = `${newName}-v${startVersion}`
    const existingNewTag = git(["tag", "-l", newTag])
    if (!existingNewTag) {
      const created = git(["tag", newTag, "HEAD"])
      tagCreated = created !== null
      if (tagCreated) {
        console.log(`✓ Created anchor tag "${newTag}" on HEAD`)
      } else {
        console.log(`✗ Failed to create tag "${newTag}" — create it manually: git tag ${newTag}`)
      }
    } else {
      console.log(`  Tag "${newTag}" already exists — left untouched`)
    }
  }

  console.log("\nSummary")
  console.log("───────")
  if (!hasGit) {
    console.log("No git repository detected — nothing tag-related to do.")
    console.log("Run `git init` yourself if you want version control from the start.")
  } else if (!inheritedHistory || staleNameTags.length === 0) {
    console.log("Fresh git history (or no inherited tags) — no anchor tag needed.")
  } else {
    console.log(
      `This checkout carries inherited history and tags from "${oldTagPrefixes.join(", ")}".`
    )
    if (tagCreated) {
      console.log(
        `A "${newName}-v${startVersion}" tag was created on HEAD so release-please anchors correctly.`
      )
    }
    console.log(
      "\n⚠ If you already pushed commits from this checkout under the old name/manifest,\n" +
        "  release-please may already be tracking the wrong state remotely. Push this tag\n" +
        "  (`git push origin " +
        `${newName}-v${startVersion}` +
        "`) before your next push, and if a bad\n" +
        "  release/PR was already created and merged, it needs to be reverted by hand —\n" +
        "  this script only fixes local state."
    )
  }
  console.log("")
}

main()
