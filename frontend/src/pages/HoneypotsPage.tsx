import { useState, type FormEvent } from "react"
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Play,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Unlock,
} from "lucide-react"
import {
  useAuditActions,
  useHoneypotState,
  useToggleHoneypot,
} from "../api/deceptionx"
import { LabConfigDialog } from "../components/LabConfigDialog"
import { StatusBadge } from "../components/StatusBadge"
import { useConsole } from "../context/ConsoleContext"
import type { HoneypotTarget } from "../types/deceptionx"
import {
  cleanContainerName,
  formatDateTime,
  isContainerRunning,
} from "../utils/format"

const REASON_PRESETS = [
  "Repeated SSH activity observed; expose Cowrie decoy for interaction capture.",
  "End of controlled evaluation window; hide decoy container.",
  "Reconnaissance probes detected on HTTP service; verify decoy exposure.",
]

export function HoneypotsPage() {
  const { mode, potctlApiKey, isAdminUnlocked, unlockAdmin, lockAdmin } =
    useConsole()
  const { data: honeypots = [], isLoading } = useHoneypotState()
  const { data: auditEntries = [], isLoading: auditLoading } = useAuditActions()

  const toggleMutation = useToggleHoneypot()

  const [adminDraft, setAdminDraft] = useState("")
  const [showAdminKey, setShowAdminKey] = useState(false)
  const [unlockNotice, setUnlockNotice] = useState("")
  const [configOpen, setConfigOpen] = useState(false)

  const [target, setTarget] = useState<HoneypotTarget>("cowrie")
  const [action, setAction] = useState<"start" | "stop">("start")
  const [reason, setReason] = useState("")
  const [validationMsg, setValidationMsg] = useState("")
  const [successMsg, setSuccessMsg] = useState("")

  const runningCount = honeypots.filter((h) =>
    isContainerRunning(h.status)
  ).length

  function handleUnlockSubmit(e: FormEvent) {
    e.preventDefault()
    setUnlockNotice("")
    const trimmed = adminDraft.trim()
    if (!trimmed) {
      setUnlockNotice("Enter privileged operator credentials to continue.")
      return
    }
    unlockAdmin(trimmed)
    setAdminDraft("")
    setShowAdminKey(false)
  }

  function handleControlSubmit(e: FormEvent) {
    e.preventDefault()
    setValidationMsg("")
    setSuccessMsg("")

    if (!isAdminUnlocked) {
      setValidationMsg("Privileged operator access is locked.")
      return
    }

    const trimmed = reason.trim()
    if (!trimmed) {
      setValidationMsg(
        "An audit reason is required before changing container exposure."
      )
      return
    }
    if (trimmed.length > 200) {
      setValidationMsg("Audit reason must be 200 characters or fewer.")
      return
    }
    if (mode === "LIVE" && !potctlApiKey.trim()) {
      setValidationMsg(
        "Configure operator read credentials in Operator Connection first."
      )
      return
    }

    toggleMutation.mutate(
      { target, action, reason: trimmed },
      {
        onSuccess: (res) => {
          setSuccessMsg(
            `Executed ${res.action} on ${res.target} (${res.status}).`
          )
          setReason("")
        },
        onError: (err) => {
          setValidationMsg(
            err.message || "Privileged action could not be completed."
          )
        },
      }
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-olive-strong">
            Deception Infrastructure
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-umber">
            Honeypot Container Status
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Live read-only container availability. Container lifecycle controls
            are restricted to high-privilege operators.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            tone={runningCount > 0 ? "ok" : "neutral"}
            icon={<Server className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {isLoading
              ? "Checking..."
              : `${runningCount} / ${honeypots.length} Running`}
          </StatusBadge>
          <StatusBadge
            tone={isAdminUnlocked ? "warn" : "cream"}
            icon={
              isAdminUnlocked ? (
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              )
            }
          >
            {isAdminUnlocked ? "Privileged Mode" : "Read-Only Access"}
          </StatusBadge>
        </div>
      </div>

      {/* Container State Grid (Read-Only for Public Visitors) */}
      <section aria-label="Honeypot containers">
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 animate-pulse">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-32 rounded-xl border border-border bg-canvas-subtle"
              />
            ))}
          </div>
        ) : honeypots.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-strong bg-canvas-subtle p-10 text-center">
            <p className="text-sm font-semibold text-umber">
              Containers in standby
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              No active container telemetry reported for this view.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {honeypots.map((hp) => {
              const name = cleanContainerName(hp.name || hp.id)
              const running = isContainerRunning(hp.status)
              const isAllowListed =
                name === "cowrie" ||
                name === "http-decoy" ||
                name === "ftp-decoy" ||
                name === "redis-decoy"

              return (
                <article
                  key={hp.id}
                  className="rounded-xl border border-border bg-canvas p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-umber">
                          {name}
                        </h2>
                        {isAllowListed && (
                          <span className="rounded bg-cream px-1.5 py-0.5 text-[10px] font-semibold text-umber">
                            Managed Decoy
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-ink-muted">
                        Node ID: {hp.id.slice(0, 12)}
                      </p>
                    </div>

                    <StatusBadge tone={running ? "ok" : "neutral"}>
                      {running ? "Running" : "Stopped"}
                    </StatusBadge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
                    <span className="font-mono text-xs text-ink-secondary">
                      {hp.status}
                    </span>

                    {isAdminUnlocked && isAllowListed ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTarget(name as HoneypotTarget)
                          setAction(running ? "stop" : "start")
                          setValidationMsg("")
                          setSuccessMsg("")
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          running
                            ? "border-border-strong bg-canvas-subtle text-umber hover:bg-cream"
                            : "border-umber bg-umber text-white hover:bg-umber-strong"
                        }`}
                      >
                        {running ? (
                          <>
                            <Square className="h-3 w-3" aria-hidden="true" />
                            Stage Stop
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" aria-hidden="true" />
                            Stage Start
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                        <ShieldCheck className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
                        View Only
                      </span>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Privileged Operator Gate + Enforcement Audit Log */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-xl border border-border bg-canvas p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-umber">
                High-Privilege Operator Access
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                {isAdminUnlocked
                  ? "Privileged container controls unlocked for this session."
                  : "Restricted to authorized operators. Public visitors have read-only visibility."}
              </p>
            </div>

            {isAdminUnlocked && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfigOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-ink-secondary hover:bg-cream hover:text-umber transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                  Connection
                </button>
                <button
                  type="button"
                  onClick={() => {
                    lockAdmin()
                    setSuccessMsg("")
                    setValidationMsg("")
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-border-strong bg-cream px-2.5 py-1 text-xs font-semibold text-umber hover:bg-sage/40 transition-colors cursor-pointer"
                >
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Lock
                </button>
              </div>
            )}
          </div>

          {!isAdminUnlocked ? (
            <form onSubmit={handleUnlockSubmit} className="mt-4 space-y-4">
              <div className="rounded-lg border border-border-strong bg-cream/45 p-3.5 text-xs text-umber">
                <p className="font-semibold flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Container Controls Locked
                </p>
                <p className="mt-1 text-ink-secondary">
                  Only high-privilege operators can start or stop honeypot
                  containers. Credentials remain strictly in memory and
                  auto-lock after 15 minutes.
                </p>
              </div>

              {unlockNotice && (
                <p className="text-xs font-medium text-status-warn-text">
                  {unlockNotice}
                </p>
              )}

              <div>
                <label
                  htmlFor="potctl-admin-key"
                  className="block text-xs font-semibold text-umber"
                >
                  Operator Admin Key
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="potctl-admin-key"
                    type={showAdminKey ? "text" : "password"}
                    value={adminDraft}
                    onChange={(e) => setAdminDraft(e.target.value)}
                    placeholder="Enter privileged operator key"
                    className="w-full rounded-lg border border-border bg-canvas py-2 pl-3 pr-10 font-mono text-xs text-ink focus:border-umber focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminKey((v) => !v)}
                    aria-label={showAdminKey ? "Hide admin key" : "Show admin key"}
                    className="absolute inset-y-0 right-1.5 my-auto flex h-7 w-7 items-center justify-center rounded text-ink-muted hover:text-umber cursor-pointer"
                  >
                    {showAdminKey ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-umber px-4 py-2.5 text-xs font-semibold text-white hover:bg-umber-strong transition-colors cursor-pointer"
              >
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                Unlock Operator Controls
              </button>
            </form>
          ) : (
            <form onSubmit={handleControlSubmit} className="mt-4 space-y-4">
              {validationMsg && (
                <p className="rounded-lg border border-status-warn-border bg-status-warn-bg p-3 text-xs font-medium text-status-warn-text">
                  {validationMsg}
                </p>
              )}

              {successMsg && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-lg border border-status-ok-border bg-status-ok-bg p-3 text-xs text-status-ok-text"
                >
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{successMsg}</span>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="potctl-target"
                    className="block text-xs font-semibold text-umber"
                  >
                    Target Honeypot
                  </label>
                  <select
                    id="potctl-target"
                    value={target}
                    onChange={(e) => setTarget(e.target.value as HoneypotTarget)}
                    className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-medium text-ink focus:border-umber focus:outline-none"
                  >
                    <option value="cowrie">cowrie (SSH)</option>
                    <option value="http-decoy">http-decoy (HTTP)</option>
                    <option value="ftp-decoy">ftp-decoy (FTP)</option>
                    <option value="redis-decoy">redis-decoy (Redis)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="potctl-action"
                    className="block text-xs font-semibold text-umber"
                  >
                    Action
                  </label>
                  <select
                    id="potctl-action"
                    value={action}
                    onChange={(e) =>
                      setAction(e.target.value as "start" | "stop")
                    }
                    className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-medium text-ink focus:border-umber focus:outline-none"
                  >
                    <option value="start">Expose (start)</option>
                    <option value="stop">Hide (stop)</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="potctl-reason"
                    className="block text-xs font-semibold text-umber"
                  >
                    Audit Reason
                  </label>
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {reason.length}/200
                  </span>
                </div>
                <textarea
                  id="potctl-reason"
                  rows={3}
                  maxLength={200}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Enter justification for audit record..."
                  className="mt-1.5 w-full rounded-lg border border-border bg-canvas p-2.5 text-xs text-ink placeholder:text-ink-muted focus:border-umber focus:outline-none"
                />

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {REASON_PRESETS.map((preset, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setReason(preset)}
                      className="rounded border border-border bg-canvas-subtle px-2 py-1 text-[11px] text-ink-secondary hover:bg-cream hover:text-umber transition-colors cursor-pointer"
                    >
                      Preset {i + 1}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={toggleMutation.isPending}
                className="w-full rounded-lg bg-umber px-4 py-2.5 text-xs font-semibold text-white hover:bg-umber-strong disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {toggleMutation.isPending
                  ? "Applying action..."
                  : `Execute ${action.toUpperCase()} on ${target}`}
              </button>
            </form>
          )}
        </section>

        {/* Append-Only Audit Log */}
        <section className="lg:col-span-7 rounded-xl border border-border bg-canvas overflow-hidden flex flex-col">
          <div className="border-b border-border bg-canvas-subtle px-5 py-4">
            <h2 className="text-sm font-semibold text-umber">
              Enforcement Audit History
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Append-only record of infrastructure exposure decisions and
              operator actions.
            </p>
          </div>

          <div className="overflow-x-auto flex-1">
            {auditLoading ? (
              <div className="p-5 text-xs text-ink-muted animate-pulse">
                Loading audit history...
              </div>
            ) : auditEntries.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-muted">
                No enforcement actions recorded for the current session.
              </div>
            ) : (
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-cream/45 text-[11px] font-semibold uppercase tracking-wider text-umber">
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Result</th>
                    <th className="px-4 py-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {auditEntries.map((row) => (
                    <tr key={row.id} className="hover:bg-canvas-subtle">
                      <td className="px-4 py-3 font-mono text-ink-muted whitespace-nowrap tabular-nums">
                        {formatDateTime(row.executed_at ?? row.timestamp)}
                      </td>
                      <td className="px-4 py-3 font-mono font-medium text-umber whitespace-nowrap">
                        {row.action_type}
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-secondary whitespace-nowrap">
                        {row.target}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge
                          tone={row.result === "Success" ? "ok" : "neutral"}
                        >
                          {row.result}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-ink-secondary min-w-[200px]">
                        {row.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>

      {isAdminUnlocked && (
        <LabConfigDialog
          open={configOpen}
          onClose={() => setConfigOpen(false)}
        />
      )}
    </div>
  )
}
