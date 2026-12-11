import type { ReactNode } from "react"

export type BadgeTone = "ok" | "warn" | "info" | "danger" | "neutral" | "cream"

const TONE_CLASSES: Record<BadgeTone, string> = {
  ok: "bg-status-ok-bg text-status-ok-text border-status-ok-border",
  warn: "bg-status-warn-bg text-status-warn-text border-status-warn-border",
  info: "bg-status-info-bg text-status-info-text border-status-info-border",
  danger: "bg-status-danger-bg text-status-danger-text border-status-danger-border",
  neutral: "bg-canvas-subtle text-ink-secondary border-border",
  cream: "bg-cream text-umber border-border-strong",
}

interface StatusBadgeProps {
  tone?: BadgeTone
  children: ReactNode
  icon?: ReactNode
  className?: string
}

export function StatusBadge({
  tone = "neutral",
  children,
  icon,
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium leading-5 ${TONE_CLASSES[tone]} ${className}`}
    >
      {icon}
      <span>{children}</span>
    </span>
  )
}
