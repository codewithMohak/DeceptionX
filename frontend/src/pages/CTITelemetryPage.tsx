import { useMemo, useState } from "react"
import { ChevronDown, ChevronRight, Search, Shield, Terminal } from "lucide-react"
import {
  useCTIEvents,
  useLatestSession,
  useRecentTelemetry,
} from "../api/deceptionx"
import { StatusBadge, type BadgeTone } from "../components/StatusBadge"
import { useConsole } from "../context/ConsoleContext"
import {
  classifySignatureStage,
  formatDateTime,
  formatStageLabel,
} from "../utils/format"
import { extractTechnique, formatSourceIdentity } from "../utils/privacy"

type ActiveTab = "cti" | "telemetry"
type StageFilter = "all" | "discovery" | "ssh_activity" | "http_activity" | "unknown"
type TelemetrySourceFilter =
  | "all"
  | "cowrie"
  | "http-decoy"
  | "ftp-decoy"
  | "redis-decoy"

function stageTone(stage: string): BadgeTone {
  switch (stage) {
    case "discovery":
      return "info"
    case "ssh_activity":
      return "warn"
    case "http_activity":
      return "ok"
    default:
      return "neutral"
  }
}

export function CTITelemetryPage() {
  const { maskIps } = useConsole()
  const { data: sessionData, isLoading: sessionLoading } = useLatestSession()
  const sessionId = sessionData?.session_id

  const { data: ctiData, isLoading: ctiLoading } = useCTIEvents(sessionId)

  const { data: telemetryData, isLoading: telemetryLoading } =
    useRecentTelemetry(sessionId)

  const [tab, setTab] = useState<ActiveTab>("cti")
  const [search, setSearch] = useState("")
  const [stageFilter, setStageFilter] = useState<StageFilter>("all")
  const [sourceFilter, setSourceFilter] = useState<TelemetrySourceFilter>("all")
  const [expandedKey, setExpandedKey] = useState<string | null>(null)

  const ctiEvents = useMemo(() => ctiData?.events ?? [], [ctiData?.events])
  const telemetryEvents = useMemo(
    () => telemetryData?.events ?? [],
    [telemetryData?.events]
  )

  const filteredCti = useMemo(() => {
    const q = search.trim().toLowerCase()
    return ctiEvents.filter((ev) => {
      const stage = classifySignatureStage(ev.signature)
      if (stageFilter !== "all" && stage !== stageFilter) return false
      if (!q) return true
      const tech = extractTechnique(ev)
      return (
        ev.signature.toLowerCase().includes(q) ||
        String(ev.signature_id).includes(q) ||
        ev.evidence.toLowerCase().includes(q) ||
        (tech?.technique_id.toLowerCase().includes(q) ?? false) ||
        (tech?.technique_name.toLowerCase().includes(q) ?? false)
      )
    })
  }, [ctiEvents, search, stageFilter])

  const filteredTelemetry = useMemo(() => {
    const q = search.trim().toLowerCase()
    return telemetryEvents.filter((ev) => {
      if (sourceFilter !== "all" && ev.source !== sourceFilter) return false
      if (!q) return true
      return (
        ev.summary.toLowerCase().includes(q) ||
        ev.source.toLowerCase().includes(q) ||
        ev.event_type.toLowerCase().includes(q)
      )
    })
  }, [telemetryEvents, search, sourceFilter])

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-olive-strong">
            Intelligence &amp; Honeypot Logs
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-umber">
            CTI Alerts &amp; Decoy Telemetry
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Inspect deduplicated Suricata IDS alerts and normalized Cowrie /
            HTTP decoy activity for the active session.
          </p>
        </div>

        {/* Tab Switcher */}
        <div
          role="tablist"
          aria-label="Telemetry stream view"
          className="inline-flex rounded-lg border border-border bg-canvas-subtle p-1 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "cti"}
            onClick={() => setTab("cti")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "cti"
                ? "bg-cream text-umber border border-border-strong"
                : "text-ink-muted hover:text-umber border border-transparent"
            }`}
          >
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            Suricata CTI ({ctiEvents.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "telemetry"}
            onClick={() => setTab("telemetry")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "telemetry"
                ? "bg-cream text-umber border border-border-strong"
                : "text-ink-muted hover:text-umber border border-transparent"
            }`}
          >
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            Decoy Telemetry ({telemetryEvents.length})
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-canvas-subtle p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="cti-search" className="sr-only">
            Search alerts, SIDs, commands, or MITRE techniques
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="cti-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === "cti"
                ? "Filter by signature, SID, T1595, or evidence..."
                : "Filter by command, path, username, or source..."
            }
            className="w-full rounded-lg border border-border bg-canvas py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-umber focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === "cti" ? (
            <>
              {(
                [
                  ["all", "All Stages"],
                  ["discovery", "Discovery"],
                  ["ssh_activity", "SSH"],
                  ["http_activity", "HTTP"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStageFilter(val)}
                  aria-pressed={stageFilter === val}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    stageFilter === val
                      ? "border-umber bg-umber text-white"
                      : "border-border bg-canvas text-ink-secondary hover:bg-cream"
                  }`}
                >
                  {label}
                </button>
              ))}
            </>
          ) : (
            <>
              {(
                [
                  ["all", "All Sources"],
                  ["cowrie", "Cowrie SSH"],
                  ["http-decoy", "HTTP Decoy"],
                  ["ftp-decoy", "FTP Decoy"],
                  ["redis-decoy", "Redis Decoy"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setSourceFilter(val)}
                  aria-pressed={sourceFilter === val}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    sourceFilter === val
                      ? "border-umber bg-umber text-white"
                      : "border-border bg-canvas text-ink-secondary hover:bg-cream"
                  }`}
                >
                  {label}
                </button>
              ))}
            </>
          )}

          {(search || stageFilter !== "all" || sourceFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("")
                setStageFilter("all")
                setSourceFilter("all")
              }}
              className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-umber hover:bg-cream cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* CTI Alerts Panel */}
      {tab === "cti" && (
        <section className="rounded-xl border border-border bg-canvas overflow-hidden">
          {sessionLoading || ctiLoading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-14 rounded-lg bg-canvas-subtle border border-border"
                />
              ))}
            </div>
          ) : filteredCti.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-umber">
                No matching CTI alerts
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {ctiEvents.length === 0
                  ? "No Suricata alerts have been correlated for this session yet."
                  : "Adjust your search query or stage filter to view alerts."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredCti.map((ev) => {
                const key = `${ev.flow_id}-${ev.signature_id}`
                const isExpanded = expandedKey === key
                const stage = classifySignatureStage(ev.signature)
                const tech = extractTechnique(ev)

                return (
                  <div key={key} className="transition-colors hover:bg-canvas-subtle/60">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedKey(isExpanded ? null : key)
                      }
                      aria-expanded={isExpanded}
                      className="flex w-full flex-col gap-3 p-4 text-left sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span className="mt-0.5 text-ink-muted shrink-0">
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded border border-border-strong bg-cream px-2 py-0.5 font-mono text-[11px] font-semibold text-umber">
                              SID {ev.signature_id}
                            </span>
                            <StatusBadge tone={stageTone(stage)}>
                              {formatStageLabel(stage)}
                            </StatusBadge>
                            {tech ? (
                              <StatusBadge tone="cream">
                                {tech.technique_id} · {tech.technique_name}
                              </StatusBadge>
                            ) : (
                              <StatusBadge tone="neutral">Unmapped</StatusBadge>
                            )}
                          </div>
                          <p className="mt-1.5 text-sm font-semibold text-ink break-words">
                            {ev.signature}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 pl-7 sm:pl-0 shrink-0 text-xs text-ink-muted">
                        <span className="font-mono font-medium text-umber">
                          {formatSourceIdentity(ev.src_ip, maskIps)}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatDateTime(ev.timestamp)}
                        </span>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-border bg-canvas-subtle px-5 py-4 pl-11">
                        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                          <div>
                            <dt className="font-semibold uppercase tracking-wider text-[10px] text-ink-muted">
                              Flow ID
                            </dt>
                            <dd className="mt-1 font-mono text-ink tabular-nums">
                              {ev.flow_id}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold uppercase tracking-wider text-[10px] text-ink-muted">
                              MITRE Tactic
                            </dt>
                            <dd className="mt-1 font-medium text-umber">
                              {tech?.tactic ?? "None (not mapped)"}
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="font-semibold uppercase tracking-wider text-[10px] text-ink-muted">
                              Evidence Summary
                            </dt>
                            <dd className="mt-1 font-mono text-ink-secondary break-all">
                              {ev.evidence}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Honeypot Telemetry Panel */}
      {tab === "telemetry" && (
        <section className="rounded-xl border border-border bg-canvas overflow-hidden">
          {telemetryLoading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-12 rounded-lg bg-canvas-subtle border border-border"
                />
              ))}
            </div>
          ) : filteredTelemetry.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-umber">
                No decoy telemetry matching filters
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Cowrie SSH logins/commands and HTTP decoy requests appear here
                once ingested.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-cream/45 text-[11px] font-semibold uppercase tracking-wider text-umber">
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Event Type</th>
                    <th className="px-4 py-3">MITRE ATT&amp;CK</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Observed Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredTelemetry.map((ev, idx) => {
                    const tech = extractTechnique(ev)
                    return (
                      <tr
                        key={`${ev.id ?? idx}-${ev.timestamp}`}
                        className="hover:bg-canvas-subtle transition-colors"
                      >
                        <td className="px-4 py-3 font-mono text-ink-muted whitespace-nowrap tabular-nums">
                          {formatDateTime(ev.timestamp)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusBadge
                            tone={
                              ev.source === "cowrie"
                                ? "warn"
                                : ev.source === "http-decoy"
                                  ? "ok"
                                  : ev.source === "ftp-decoy"
                                    ? "info"
                                    : "cream"
                            }
                          >
                            {ev.source}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 font-mono text-ink-secondary whitespace-nowrap">
                          {ev.event_type}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {tech ? (
                            <StatusBadge tone="cream">
                              {tech.technique_id} · {tech.technique_name}
                            </StatusBadge>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono font-medium text-umber whitespace-nowrap">
                          {formatSourceIdentity(ev.src_ip, maskIps)}
                        </td>
                        <td className="px-4 py-3 font-mono text-ink break-all">
                          {ev.summary}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
