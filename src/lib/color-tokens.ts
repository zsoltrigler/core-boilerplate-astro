// * One resolution of COLORS into the two palettes the site actually renders —
//   used by astro.config.mjs (CSS tokens) and scripts/contrast-check.mjs, so the
//   checked colors can't drift from the shipped ones.
import type { COLORS } from "../config"

type Colors = typeof COLORS
type Palette = Record<string, string>

// * Brand color used as *text* has its own token: a color that works behind white
//   text is too dark to read on a dark background. Unset → the brand color itself.
const BRAND_TEXT = {
  brandPrimaryText: "brandPrimary",
  brandSecondaryText: "brandSecondary",
  brandAccentText: "brandAccent",
} as const

/** `light` is the full base palette; `dark` holds only what `.dark` overrides. */
export function resolveColors(colors: Colors): { light: Palette; dark?: Palette } {
  const { dark, ...base } = colors
  const light: Palette = { ...base }
  const darkOverrides: Palette | undefined = dark && ({ ...dark } as Palette)

  for (const [text, brand] of Object.entries(BRAND_TEXT)) {
    light[text] ??= light[brand]
    // * A dark brand override without its own text color is also the text color.
    if (darkOverrides?.[brand]) darkOverrides[text] ??= darkOverrides[brand]
  }

  return { light, dark: darkOverrides }
}
