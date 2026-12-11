import {
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Play,
  Server,
  ShieldAlert,
  Terminal,
} from "lucide-react"
import {
  useCTIEvents,
  useHoneypotState,
  useLatestSession,
  useRecentTelemetry,
} from "../api/deceptionx"
import type { PageId } from "../components/AppShell"
import { PipelineStrip } from "../components/PipelineStrip"
import { StatusBadge, type BadgeTone } from "../components/StatusBadge"
import { useConsole } from "../context/ConsoleContext"
import {
  classifySignatureStage,
  formatStageLabel,
  formatTimestamp,
  isContainerRunning,
} from "../utils/format"
import { extractTechnique, formatSourceIdentity } from "../utils/privacy"

interface OverviewPageProps {
  onNavigate: (page: PageId) => void
}

function getStageTone(stage: string): BadgeTone {
  switch (stage) {
    case "discovery":
      return "info"
    case "ssh_activity":
      return "warn"
    case "http_activity":
      return "ok"
    case "ftp_activity":
      return "info"
    case "redis_activity":
      return "warn"
    default:
      return "neutral"
  }
}

export function OverviewPage({ onNavigate }: OverviewPageProps) {
  const { mode, setMode, sourceIp, maskIps, rerunAttack } = useConsole()
  const { data: sessionData, isLoading: sessionLoading } = useLatestSession()
  const sessionId = sessionData?.session_id

  const { data: ctiData, isLoading: ctiLoading } = useCTIEvents(sessionId)
  const { data: telemetryData, isLoading: telemetryLoading } =
    useRecentTelemetry(sessionId)
  const { data: honeypots = [], isLoading: hpLoading } = useHoneypotState()

  const events = ctiData?.events ?? []
  const telemetry = telemetryData?.events ?? []
  const runningCount = honeypots.filter((h) =>
    isContainerRunning(h.status)
  ).length

  const mappedTechniques = Array.from(
    new Map(
      [...events, ...telemetry]
        .map((ev) => extractTechnique(ev))
        .filter((t): t is NonNullable<typeof t> => t !== null)
        .map((t) => [t.technique_id, t])
    ).values()
  )
  const unmappedCount = events.filter((ev) => !extractTechnique(ev)).length

  const formatSourceLabel = (src: string) => {
    switch (src) {
      case "cowrie":
        return "Cowrie SSH"
      case "http-decoy":
        return "HTTP Decoy"
      case "ftp-decoy":
        return "FTP Decoy"
      case "redis-decoy":
        return "Redis Decoy"
      default:
        return src
    }
  }

  const getTelemetryStage = (source: string, eventType: string) => {
    if (eventType === "discovery" || eventType === "file_enum") return "discovery"
    if (source === "cowrie") return "ssh_activity"
    if (source === "http-decoy") return "http_activity"
    if (source === "ftp-decoy") return "ftp_activity"
    if (source === "redis-decoy") return "redis_activity"
    return "unknown"
  }

  const unifiedFeed = [
    ...events.map((ev) => ({
      key: `cti-${ev.flow_id}-${ev.signature_id}`,
      kind: "Suricata IDS",
      timestamp: ev.timestamp,
      title: ev.signature,
      detail: `SID ${ev.signature_id} · Flow ${ev.flow_id}`,
      stage: classifySignatureStage(ev.signature),
      technique: extractTechnique(ev),
    })),
    ...telemetry.map((t, idx) => ({
      key: `tel-${t.id ?? idx}-${t.timestamp}`,
      kind: formatSourceLabel(t.source),
      timestamp: t.timestamp,
      title: t.summary,
      detail: `${t.source} · ${t.event_type}`,
      stage: getTelemetryStage(t.source, t.event_type),
      technique: extractTechnique(t),
    })),
  ].sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))

  const latestTs = unifiedFeed[0]?.timestamp ?? null
  const primaryAttackerIp = events[0]?.src_ip ?? telemetry[0]?.src_ip ?? sourceIp

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-olive-strong">
            Deception Infrastructure Summary
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-umber">
            Honeynet Operations Overview
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Observe Suricata IDS telemetry, Cowrie &amp; HTTP decoy logs, MITRE
            ATT&amp;CK mappings, and live container status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (mode !== "DEMO") setMode("DEMO")
              rerunAttack()
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-cream/70 px-3.5 py-2 text-xs font-semibold text-umber hover:bg-cream transition-colors cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Re-run Attack
          </button>
          <button
            type="button"
            onClick={() => onNavigate("graph")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-umber px-3.5 py-2 text-xs font-semibold text-white hover:bg-umber-strong transition-colors cursor-pointer"
          >
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            Open Attack Graph
          </button>
        </div>
      </div>

      {/* Closed-Loop Pipeline + Replay Controls */}
      <PipelineStrip
        lastEventTimestamp={latestTs}
        hasEvents={events.length > 0 || telemetry.length > 0}
        hasRunningHoneypot={runningCount > 0}
      />

      {/* Framed KPI Grid */}
      <section
        aria-label="Key honeynet metrics"
        className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="bg-canvas p-5">
          <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
            <span>Containers Running</span>
            <Server className="h-4 w-4 text-olive" aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-umber tabular-nums">
              {hpLoading ? "—" : runningCount}
            </span>
            <span className="text-xs font-medium text-ink-muted">
              / {hpLoading ? "—" : honeypots.length} up
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-ink-muted">
            Read-only container health status
          </p>
        </div>

        <div className="bg-canvas p-5">
          <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
            <span>Suricata CTI Alerts</span>
            <ShieldAlert className="h-4 w-4 text-umber" aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-umber tabular-nums">
              {sessionLoading || ctiLoading ? "—" : events.length}
            </span>
            <span className="text-xs font-medium text-ink-muted">
              deduplicated
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-ink-muted">
            Correlated in active 30m session
          </p>
        </div>

        <div className="bg-canvas p-5">
          <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
            <span>Decoy Telemetry</span>
            <Terminal className="h-4 w-4 text-olive" aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-umber tabular-nums">
              {telemetryLoading ? "—" : telemetry.length}
            </span>
            <span className="text-xs font-medium text-ink-muted">
              SSH &amp; HTTP logs
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-ink-muted">
            Cowrie, HTTP, FTP &amp; Redis logs
          </p>
        </div>

        <div className="bg-canvas p-5">
          <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
            <span>MITRE ATT&amp;CK Mapped</span>
            <CheckCircle2 className="h-4 w-4 text-olive" aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-umber tabular-nums">
              {ctiLoading ? "—" : mappedTechniques.length}
            </span>
            <span className="text-xs font-medium text-ink-muted">
              {unmappedCount > 0
                ? `(${unmappedCount} unmapped SIDs)`
                : "techniques"}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-ink-muted">
            Deterministic signature mapping
          </p>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Correlated Activity Timeline */}
        <section className="min-w-0 lg:col-span-7 rounded-xl border border-border bg-canvas flex flex-col">
          <div className="flex items-center justify-between border-b border-border bg-canvas-subtle px-5 py-4 rounded-t-xl">
            <div>
              <h2 className="text-sm font-semibold text-umber">
                Correlated Session Activity
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Latest Suricata alerts merged with Cowrie &amp; HTTP decoy logs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("cti")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-umber hover:text-olive-strong transition-colors cursor-pointer"
            >
              View full feed
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 divide-y divide-border">
            {sessionLoading || ctiLoading || telemetryLoading ? (
              <div className="p-5 space-y-3 animate-pulse">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-12 rounded-lg bg-canvas-subtle border border-border"
                  />
                ))}
              </div>
            ) : unifiedFeed.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-10 text-center">
                <p className="text-sm font-semibold text-umber">
                  Awaiting session activity
                </p>
                <p className="mt-1 max-w-sm text-xs text-ink-muted">
                  Click Re-run Attack above to watch the 4-stage reconnaissance,
                  SSH brute-force, and web probing sequence.
                </p>
              </div>
            ) : (
              unifiedFeed.slice(0, 7).map((item) => (
                <div
                  key={item.key}
                  className="flex flex-col gap-2 px-5 py-3.5 hover:bg-canvas-subtle transition-colors sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={getStageTone(item.stage)}>
                        {formatStageLabel(item.stage)}
                      </StatusBadge>
                      <span className="rounded bg-cream px-1.5 py-0.5 font-mono text-[10px] font-semibold text-umber">
                        {item.kind}
                      </span>
                      {item.technique && (
                        <span className="font-mono text-[11px] font-semibold text-olive-strong">
                          {item.technique.technique_id}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 truncate text-sm font-medium text-ink">
                      {item.title}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-muted truncate">
                      {item.detail}
                    </p>
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <span className="font-mono text-xs text-ink-secondary tabular-nums">
                      {formatTimestamp(item.timestamp)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Right: Attacker Identity & MITRE ATT&CK Coverage */}
        <div className="min-w-0 lg:col-span-5 space-y-6">
          <section className="rounded-xl border border-border bg-canvas p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-umber">
                Observed Source Profile
              </h2>
              <StatusBadge tone="cream">
                {maskIps ? "Pseudonymized" : "Session IP"}
              </StatusBadge>
            </div>

            <div className="mt-4 rounded-lg border border-border bg-canvas-subtle p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">
                  Actor Identifier
                </span>
                <span className="font-mono text-sm font-bold text-umber">
                  {formatSourceIdentity(primaryAttackerIp, maskIps)}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
                <span className="text-xs font-medium text-ink-muted">
                  Active Session ID
                </span>
                <span className="font-mono text-[11px] text-ink-secondary truncate max-w-[200px]">
                  {sessionId ?? "Standby"}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
                <span className="text-xs font-medium text-ink-muted">
                  Targeted Decoys
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-umber">
                    SSH
                  </span>
                  <span className="rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-umber">
                    HTTP
                  </span>
                  <span className="rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-umber">
                    FTP
                  </span>
                  <span className="rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-umber">
                    Redis
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-canvas p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-umber">
                  MITRE ATT&amp;CK Mapping
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Only signatures with defensible mappings are tagged.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {mappedTechniques.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border-strong bg-canvas-subtle p-5 text-center">
                  <p className="text-xs font-semibold text-umber">
                    No mapped techniques in current slice
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    {events.length > 0
                      ? `${unmappedCount} observed signature(s) remain intentionally unmapped.`
                      : "Waiting for Suricata alerts."}
                  </p>
                </div>
              ) : (
                mappedTechniques.map((tech) => (
                  <div
                    key={tech.technique_id}
                    className="rounded-lg border border-border-strong bg-cream/45 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-umber px-2 py-0.5 font-mono text-xs font-semibold text-white">
                        {tech.technique_id}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-olive-strong">
                        {tech.tactic}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-umber">
                      {tech.technique_name}
                    </p>
                  </div>
                ))
              )}

              {unmappedCount > 0 && mappedTechniques.length > 0 && (
                <p className="text-[11px] text-ink-muted">
                  Plus{" "}
                  <span className="font-mono font-semibold text-umber">
                    {unmappedCount}
                  </span>{" "}
                  observed alert{unmappedCount === 1 ? "" : "s"} intentionally
                  kept unmapped.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
