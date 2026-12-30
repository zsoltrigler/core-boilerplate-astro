// * The global toast API registered by components/ui/Toast.astro.
interface ToastOptions {
  variant?: "info" | "success" | "warning" | "error"
  duration?: number
  /** Renders a button inside the toast — e.g. "Undo". Clicking it runs onClick once and dismisses the toast. */
  action?: {
    label: string
    onClick: () => void
  }
}

interface Window {
  toast: (message: string, options?: ToastOptions) => void
}
