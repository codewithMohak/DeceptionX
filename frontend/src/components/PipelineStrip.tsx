import { Pause, Play, RotateCcw } from "lucide-react"
import { useConsole } from "../context/ConsoleContext"
import { DEMO_CTI_EVENTS } from "../data/demoScenario"
import { formatTimestamp } from "../utils/format"

interface PipelineStripProps {
  lastEventTimestamp?: string | null
  hasEvents: boolean
  hasRunningHoneypot: boolean
}

const PIPELINE_STEPS = [
  { id: "attacker", label: "Attacker Traffic", sub: "SSH / HTTP Probes" },
  { id: "suricata", label: "Suricata IDS", sub: "Network Alerts" },
  { id: "perception", label: "Perception", sub: "Session & MITRE Map" },
  { id: "agent", label: "Decision Agent", sub: "Policy Gate" },
  { id: "potctl", label: "Control Plane", sub: "Container Enforcement" },
]

export function PipelineStrip({
  lastEventTimestamp,
  hasEvents,
  hasRunningHoneypot,
}: PipelineStripProps) {
  const {
    mode,
    setMode,
    replayIndex,
    isReplaying,
    setIsReplaying,
    setReplayIndex,
    rerunAttack,
  } = useConsole()

  const totalSteps = DEMO_CTI_EVENTS.length

  function handleRerunAttack() {
    if (mode !== "DEMO") {
      setMode("DEMO")
    }
    rerunAttack()
  }

  return (
    <section
      aria-label="DeceptionX closed-loop pipeline"
      className="rounded-xl border border-border bg-canvas p-4 sm:p-5"
    >
      <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
              hasEvents || hasRunningHoneypot
                ? "bg-olive ring-4 ring-olive/20"
                : "bg-sage"
            }`}
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-umber">
                {mode === "DEMO"
                  ? "Interactive Attack Replay"
                  : "Live Telemetry Pipeline"}
              </h2>
              <span className="rounded bg-cream px-2 py-0.5 font-mono text-[11px] font-medium text-umber">
                {mode === "DEMO"
                  ? `Stage ${replayIndex}/${totalSteps}`
                  : hasEvents
                    ? "Active Stream"
                    : "Standby"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">
              Last observed event:{" "}
              <span className="font-mono text-ink-secondary tabular-nums">
                {lastEventTimestamp
                  ? formatTimestamp(lastEventTimestamp)
                  : "Awaiting telemetry"}
              </span>
            </p>
          </div>
        </div>

        {/* Closed-loop architecture chain */}
        <div className="w-full min-w-0 overflow-x-auto pb-1 lg:w-auto lg:pb-0">
          <ol className="flex w-max items-center gap-1.5">
            {PIPELINE_STEPS.map((step, idx) => {
              const active =
                step.id === "potctl"
                  ? hasRunningHoneypot
                  : hasEvents || idx === 0
              return (
                <li key={step.id} className="flex items-center gap-1.5 shrink-0">
                  <div
                    className={`rounded-lg border px-2.5 py-1.5 transition-colors ${
                      active
                        ? "border-border-strong bg-cream/65 text-umber"
                        : "border-border bg-canvas-subtle text-ink-muted"
                    }`}
                  >
                    <div className="text-[11px] font-semibold leading-tight">
                      {step.label}
                    </div>
                    <div className="text-[10px] text-ink-muted leading-tight mt-0.5">
                      {step.sub}
                    </div>
                  </div>
                  {idx < PIPELINE_STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="text-xs font-mono text-olive-strong px-0.5"
                    >
                      →
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      </div>

      {/* Attack Replay Controls (always available to public visitors) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {mode === "DEMO" && isReplaying ? (
            <button
              type="button"
              onClick={() => setIsReplaying(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-cream px-3 py-1.5 text-xs font-semibold text-umber hover:bg-sage/35 transition-colors cursor-pointer"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              Pause Attack
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRerunAttack}
              className="inline-flex items-center gap-1.5 rounded-lg bg-umber px-3 py-1.5 text-xs font-semibold text-white hover:bg-umber-strong transition-colors cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Re-run Attack
            </button>
          )}

          {mode === "DEMO" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setIsReplaying(false)
                  setReplayIndex(totalSteps)
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-canvas-subtle transition-colors cursor-pointer"
              >
                Show All Stages
              </button>
              <button
                type="button"
                onClick={rerunAttack}
                aria-label="Restart attack replay from stage 1"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-umber hover:bg-canvas-subtle transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            </>
          )}
        </div>

        {mode === "DEMO" && (
          <div
            role="group"
            aria-label="Attack stage selector"
            className="flex items-center gap-1.5"
          >
            {DEMO_CTI_EVENTS.map((ev, index) => {
              const stepNum = index + 1
              const isCurrent = replayIndex === stepNum
              const isReached = replayIndex >= stepNum
              return (
                <button
                  key={ev.signature_id}
                  type="button"
                  onClick={() => {
                    setIsReplaying(false)
                    setReplayIndex(stepNum)
                  }}
                  aria-label={`Jump to stage ${stepNum}: ${ev.signature}`}
                  className={`h-7 min-w-7 rounded-md border px-2 font-mono text-xs font-medium transition-colors cursor-pointer ${
                    isCurrent
                      ? "border-umber bg-umber text-white"
                      : isReached
                        ? "border-border-strong bg-cream text-umber hover:bg-sage/40"
                        : "border-border bg-canvas-subtle text-ink-muted hover:border-border-strong"
                  }`}
                >
                  {stepNum}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
