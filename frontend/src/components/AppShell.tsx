import { useState, type ReactNode } from "react"
import {
  Activity,
  Eye,
  EyeOff,
  GitBranch,
  LayoutDashboard,
  Lock,
  Menu,
  Server,
  Shield,
  X,
} from "lucide-react"
import { useAgentHealth, useLatestSession, useSessions } from "../api/deceptionx"
import { useConsole } from "../context/ConsoleContext"
import { formatSourceIdentity } from "../utils/privacy"
import { StatusBadge } from "./StatusBadge"

export type PageId = "overview" | "cti" | "graph" | "honeypots"

interface AppShellProps {
  activePage: PageId
  onNavigate: (page: PageId) => void
  children: ReactNode
}

const NAV_ITEMS: Array<{
  id: PageId
  label: string
  hint: string
  icon: typeof LayoutDashboard
}> = [
  {
    id: "overview",
    label: "Overview",
    hint: "Pipeline & summary",
    icon: LayoutDashboard,
  },
  {
    id: "cti",
    label: "CTI & Telemetry",
    hint: "Suricata, Cowrie & HTTP",
    icon: Activity,
  },
  {
    id: "graph",
    label: "Attack Graph",
    hint: "Session progression",
    icon: GitBranch,
  },
  {
    id: "honeypots",
    label: "Honeypots",
    hint: "Container status",
    icon: Server,
  },
]

export function AppShell({ activePage, onNavigate, children }: AppShellProps) {
  const {
    mode,
    setMode,
    sourceIp,
    selectedSessionId,
    setSelectedSessionId,
    isAdminUnlocked,
    lockAdmin,
    maskIps,
    setMaskIps,
  } = useConsole()
  const { data: healthData } = useAgentHealth()
  const { data: sessionData } = useLatestSession()
  const { data: sessions = [] } = useSessions()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const sessionId = sessionData?.session_id
  const activeActorDisplay = sourceIp.trim() || sessions[0]?.src_ip || ""
  const isOnline = mode === "DEMO" || healthData?.status === "ok"

  function handleSelectPage(page: PageId) {
    onNavigate(page)
    setMobileMenuOpen(false)
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between px-2 py-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-strong bg-cream text-umber">
              <Shield className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-umber">
                DeceptionX
              </span>
              <span className="block text-[11px] font-medium text-ink-muted">
                Adaptive Honeynet
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-cream hover:text-umber lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary" className="mt-6 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activePage === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                aria-current={isActive ? "page" : undefined}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? "bg-cream text-umber border border-border-strong"
                    : "text-ink-secondary hover:bg-cream/45 hover:text-umber border border-transparent"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? "text-umber"
                      : "text-ink-muted group-hover:text-olive-strong"
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold leading-tight">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-ink-muted truncate mt-0.5">
                    {item.hint}
                  </div>
                </div>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Bottom Scope Card */}
      <div className="space-y-3">
        <div className="rounded-xl border border-border bg-canvas p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Target Scope
            </span>
            <StatusBadge tone={isOnline ? "ok" : "neutral"}>
              {mode === "DEMO"
                ? "Interactive"
                : isOnline
                  ? "Live"
                  : "Standby"}
            </StatusBadge>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-md bg-canvas-subtle px-2.5 py-1.5 border border-border">
            <span className="font-mono text-xs font-medium text-umber truncate">
              {activeActorDisplay
                ? formatSourceIdentity(activeActorDisplay, maskIps)
                : "Session Standby"}
            </span>
            <button
              type="button"
              onClick={() => setMaskIps(!maskIps)}
              aria-label={maskIps ? "Reveal session IP" : "Mask session IP"}
              title={maskIps ? "Reveal IP" : "Pseudonymize IP"}
              className="rounded p-1 text-ink-muted hover:bg-cream hover:text-umber cursor-pointer"
            >
              {maskIps ? (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {isAdminUnlocked && (
            <button
              type="button"
              onClick={lockAdmin}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-status-warn-border bg-status-warn-bg px-3 py-1.5 text-xs font-semibold text-status-warn-text hover:bg-cream transition-colors cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Lock Privileged Mode
            </button>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-canvas text-ink flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-border bg-canvas-subtle sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-ink/30"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false)
          }}
        >
          <aside className="w-72 max-w-[85vw] bg-canvas-subtle border-r border-border h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 border-b border-border bg-canvas/95 backdrop-blur-xs px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="rounded-lg border border-border p-2 text-umber hover:bg-cream lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <span className="text-sm font-bold tracking-tight text-umber sm:hidden">
                DeceptionX
              </span>
              <div className="hidden sm:flex items-center gap-2 text-xs text-ink-muted">
                <span className="font-semibold text-umber">Session</span>
                <span aria-hidden="true">/</span>
                {mode === "LIVE" && sessions.length > 1 ? (
                  <select
                    aria-label="Select observed attacker session"
                    value={selectedSessionId ?? sessionId ?? ""}
                    onChange={(e) =>
                      setSelectedSessionId(e.target.value || null)
                    }
                    className="rounded-md border border-border bg-canvas-subtle px-2 py-1 font-mono text-xs text-ink-secondary focus:border-umber focus:outline-none max-w-xs"
                  >
                    {sessions.map((s) => (
                      <option key={s.session_id} value={s.session_id}>
                        {s.session_id} ({s.event_count})
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-mono truncate max-w-xs text-ink-secondary">
                    {sessionId ?? "Interactive Session"}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Console telemetry mode"
              className="inline-flex rounded-lg border border-border bg-canvas-subtle p-0.5"
            >
              <button
                type="button"
                onClick={() => setMode("DEMO")}
                aria-pressed={mode === "DEMO"}
                className={`rounded-md px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  mode === "DEMO"
                    ? "bg-cream text-umber border border-border-strong"
                    : "text-ink-muted hover:text-umber border border-transparent"
                }`}
              >
                <span className="sm:hidden">Demo</span>
                <span className="hidden sm:inline">Interactive Demo</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("LIVE")}
                aria-pressed={mode === "LIVE"}
                className={`rounded-md px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  mode === "LIVE"
                    ? "bg-umber text-white border border-umber"
                    : "text-ink-muted hover:text-umber border border-transparent"
                }`}
              >
                <span className="sm:hidden">Live</span>
                <span className="hidden sm:inline">Live Feed</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full min-w-0 max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
