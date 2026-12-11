import { useEffect, useRef, useState, type FormEvent } from "react"
import { Eye, EyeOff, X } from "lucide-react"
import { useConsole } from "../context/ConsoleContext"

interface LabConfigDialogProps {
  open: boolean
  onClose: () => void
}

export function LabConfigDialog({ open, onClose }: LabConfigDialogProps) {
  const {
    sourceIp,
    setSourceIp,
    ctiApiUrl,
    setCtiApiUrl,
    potctlApiUrl,
    setPotctlApiUrl,
    potctlApiKey,
    setPotctlApiKey,
  } = useConsole()

  const [draftIp, setDraftIp] = useState(sourceIp)
  const [draftCtiUrl, setDraftCtiUrl] = useState(ctiApiUrl)
  const [draftPotctlUrl, setDraftPotctlUrl] = useState(potctlApiUrl)
  const [draftApiKey, setDraftApiKey] = useState(potctlApiKey)
  const [showKey, setShowKey] = useState(false)
  const [notice, setNotice] = useState("")

  const dialogRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement as HTMLElement | null
    setDraftIp(sourceIp)
    setDraftCtiUrl(ctiApiUrl)
    setDraftPotctlUrl(potctlApiUrl)
    setDraftApiKey(potctlApiKey)
    setNotice("")
    const id = window.setTimeout(() => inputRef.current?.focus(), 20)
    return () => {
      window.clearTimeout(id)
      previousFocusRef.current?.focus()
    }
  }, [open, sourceIp, ctiApiUrl, potctlApiUrl, potctlApiKey])

  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose()
        return
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, onClose])

  if (!open) return null

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!draftCtiUrl.trim() || !draftPotctlUrl.trim()) {
      setNotice("Both telemetry and control endpoints are required.")
      return
    }
    setSourceIp(draftIp.trim())
    setCtiApiUrl(draftCtiUrl.trim().replace(/\/+$/, ""))
    setPotctlApiUrl(draftPotctlUrl.trim().replace(/\/+$/, ""))
    setPotctlApiKey(draftApiKey.trim())
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lab-config-title"
        className="w-full max-w-lg rounded-xl border border-border-strong bg-canvas shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border bg-cream/45 px-5 py-4 rounded-t-xl">
          <div>
            <h2
              id="lab-config-title"
              className="text-base font-semibold text-umber"
            >
              Operator Connection Settings
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Privileged session configuration for live lab environments.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close operator connection dialog"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-cream hover:text-umber transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {notice && (
            <p className="rounded-lg border border-status-warn-border bg-status-warn-bg px-3 py-2 text-xs font-medium text-status-warn-text">
              {notice}
            </p>
          )}

          <div>
            <label
              htmlFor="cfg-source-ip"
              className="block text-xs font-semibold text-umber"
            >
              Filter Session Source IP (optional)
            </label>
            <input
              ref={inputRef}
              id="cfg-source-ip"
              type="text"
              value={draftIp}
              onChange={(e) => setDraftIp(e.target.value)}
              placeholder="Leave blank to auto-select latest session"
              className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-muted focus:border-umber focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cfg-cti-url"
                className="block text-xs font-semibold text-umber"
              >
                Telemetry Endpoint
              </label>
              <input
                id="cfg-cti-url"
                type="text"
                value={draftCtiUrl}
                onChange={(e) => setDraftCtiUrl(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-ink focus:border-umber focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cfg-potctl-url"
                className="block text-xs font-semibold text-umber"
              >
                Control Plane Endpoint
              </label>
              <input
                id="cfg-potctl-url"
                type="text"
                value={draftPotctlUrl}
                onChange={(e) => setDraftPotctlUrl(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-ink focus:border-umber focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="cfg-api-key"
              className="block text-xs font-semibold text-umber"
            >
              Control Plane Read Key
            </label>
            <div className="relative mt-1.5">
              <input
                id="cfg-api-key"
                type={showKey ? "text" : "password"}
                value={draftApiKey}
                onChange={(e) => setDraftApiKey(e.target.value)}
                placeholder="Enter operator read key"
                className="w-full rounded-lg border border-border bg-canvas py-2 pl-3 pr-10 font-mono text-xs text-ink focus:border-umber focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? "Hide key" : "Show key"}
                className="absolute inset-y-0 right-1.5 my-auto flex h-7 w-7 items-center justify-center rounded text-ink-muted hover:text-umber cursor-pointer"
              >
                {showKey ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border bg-canvas px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-canvas-subtle transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-umber px-4 py-2 text-xs font-semibold text-white hover:bg-umber-strong transition-colors cursor-pointer"
            >
              Apply Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
