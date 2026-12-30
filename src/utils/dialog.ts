// * Shared behaviour of Modal and Drawer (both native <dialog> + showModal()):
//   opening, closing, backdrop click, body scroll lock and focus return.
//   The native element handles the focus trap and Escape.

/** Fired on document after a Modal/Drawer opens or closes (Toast re-hosts itself on it). */
export const DIALOG_CHANGE_EVENT = "dialogstack:change"

const OPEN_DIALOGS = "dialog[data-modal][open], dialog[data-drawer][open]"

/** Where focus goes on close. An opener inside a Dropdown panel is hidden by then,
 *  so the Dropdown's trigger stands in for it. */
function returnTarget(opener: Element | null): HTMLElement | null {
  if (!(opener instanceof HTMLElement)) return null
  const dropdown = opener.closest("[data-dropdown-menu]")?.closest("[data-dropdown]")
  return dropdown
    ? dropdown.querySelector<HTMLElement>("[data-dropdown-trigger] :is(button, a, [role='button'])")
    : opener
}

/** Wires every `dialog[data-<kind>]` plus its data-<kind>-open / -close controls and
 *  `<kind>:open` / `<kind>:close` events. Call once per kind. */
export function initDialogs(kind: "modal" | "drawer") {
  const selector = `dialog[data-${kind}]`
  const openers = new WeakMap<HTMLDialogElement, HTMLElement | null>()
  const find = (id: string) => {
    const el = document.getElementById(id)
    return el instanceof HTMLDialogElement && el.matches(selector) ? el : null
  }
  const changed = () => document.dispatchEvent(new CustomEvent(DIALOG_CHANGE_EVENT))

  function open(id: string, opener: Element | null = document.activeElement) {
    const dialog = find(id)
    if (!dialog || dialog.open) return

    openers.set(dialog, returnTarget(opener))
    dialog.showModal()
    // ! showModal() does not lock body scroll by itself.
    document.documentElement.classList.add("overflow-hidden")
    changed()
  }

  document.querySelectorAll<HTMLElement>(`[data-${kind}-open]`).forEach((trigger) => {
    // * The trigger is passed explicitly: Safari doesn't focus a button on click.
    trigger.addEventListener("click", () =>
      open(trigger.getAttribute(`data-${kind}-open`)!, trigger)
    )
  })

  document.querySelectorAll<HTMLDialogElement>(selector).forEach((dialog) => {
    dialog.querySelectorAll(`[data-${kind}-close]`).forEach((button) => {
      button.addEventListener("click", () => dialog.close())
    })

    // ! Backdrop click targets the <dialog> itself. It counts only if the press
    //   started there too — a drag from inside the panel must not close it.
    let pressedOnBackdrop = false
    dialog.addEventListener("pointerdown", (e) => {
      pressedOnBackdrop = e.target === dialog
    })
    dialog.addEventListener("click", (e) => {
      if (pressedOnBackdrop && e.target === dialog) dialog.close()
      pressedOnBackdrop = false
    })

    // * "close" fires however the dialog closes (button, backdrop, Escape).
    dialog.addEventListener("close", () => {
      // * Another Modal/Drawer may still be open underneath — keep the lock then.
      if (!document.querySelector(OPEN_DIALOGS)) {
        document.documentElement.classList.remove("overflow-hidden")
      }
      changed()
      const target = openers.get(dialog)
      openers.delete(dialog)
      if (target?.isConnected) target.focus({ preventScroll: true })
    })

    if (dialog.hasAttribute("data-open-on-load")) open(dialog.id, null)
  })

  // * Programmatic API: document.dispatchEvent(new CustomEvent("modal:open", { detail: { id } }))
  document.addEventListener(`${kind}:open`, (e) =>
    open((e as CustomEvent<{ id: string }>).detail.id)
  )
  document.addEventListener(`${kind}:close`, (e) =>
    find((e as CustomEvent<{ id: string }>).detail.id)?.close()
  )
}
