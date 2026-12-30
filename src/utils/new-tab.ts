// * One definition of "opens in a new tab" for Button, IconButton, StatTile and Footer.
export const NEW_TAB_ATTRS = { target: "_blank", rel: "noopener noreferrer" } as const

/** Default screen-reader hint — every component lets a non-English site override it. */
export const NEW_TAB_LABEL = "(opens in a new tab)"
