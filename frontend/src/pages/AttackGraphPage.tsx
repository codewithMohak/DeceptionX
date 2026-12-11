import { useMemo, useState } from "react"
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"
import { X } from "lucide-react"
import { useAttackGraph, useLatestSession } from "../api/deceptionx"
import { StatusBadge, type BadgeTone } from "../components/StatusBadge"
import type { AttackGraphNode } from "../types/deceptionx"
import { formatStageLabel } from "../utils/format"

function getStageTone(type: string): BadgeTone {
  switch (type) {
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

function getStageAccentHex(type: string): string {
  switch (type) {
    case "discovery":
      return "#3b5761"
    case "ssh_activity":
      return "#855218"
    case "http_activity":
      return "#6d7041"
    default:
      return "#654d3e"
  }
}

export function AttackGraphPage() {
  const { data: sessionData, isLoading: sessionLoading } = useLatestSession()
  const sessionId = sessionData?.session_id

  const { data: graphData, isLoading: graphLoading } = useAttackGraph(sessionId)

  const [selectedId, setSelectedId] = useState<string | null>(null)

  const rawNodes = useMemo(() => graphData?.nodes ?? [], [graphData?.nodes])
  const rawEdges = useMemo(() => graphData?.edges ?? [], [graphData?.edges])

  const selectedNode: AttackGraphNode | null = useMemo(() => {
    if (!rawNodes.length) return null
    if (selectedId) {
      const found = rawNodes.find((n) => n.id === selectedId)
      if (found) return found
    }
    return rawNodes[rawNodes.length - 1] ?? null
  }, [rawNodes, selectedId])

  const flowNodes: Node[] = useMemo(
    () =>
      rawNodes.map((node, index) => {
        const isSelected = selectedNode?.id === node.id
        const accent = getStageAccentHex(node.type)
        return {
          id: node.id,
          position: {
            x: (index % 2) * 290 + 40,
            y: index * 125 + 24,
          },
          data: {
            label: (
              <div className="text-left">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: accent }}
                  >
                    {formatStageLabel(node.type)}
                  </span>
                  {node.technique_id && (
                    <span className="rounded bg-[#f5eecd] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#654d3e]">
                      {node.technique_id}
                    </span>
                  )}
                </div>
                <div className="mt-1 text-xs font-semibold text-[#241b15] leading-snug line-clamp-2">
                  {node.label}
                </div>
              </div>
            ),
          },
          style: {
            width: 245,
            borderRadius: "10px",
            padding: "10px 12px",
            background: isSelected ? "#f5eecd" : "#ffffff",
            border: isSelected
              ? "2px solid #654d3e"
              : "1px solid #c5c598",
            borderLeft: `4px solid ${accent}`,
            boxShadow: isSelected
              ? "0 6px 18px rgba(101, 77, 62, 0.14)"
              : "0 2px 6px rgba(101, 77, 62, 0.05)",
          },
        }
      }),
    [rawNodes, selectedNode]
  )

  const flowEdges: Edge[] = useMemo(
    () =>
      rawEdges.map((edge) => ({
        ...edge,
        animated: true,
        style: { stroke: "#8d9059", strokeWidth: 2 },
      })),
    [rawEdges]
  )

  const isLoading = sessionLoading || graphLoading

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-olive-strong">
            Session Progression
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-umber">
            Attack Graph
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Sequential event chain built from correlated Suricata alerts and
            MITRE ATT&amp;CK stage classification.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="info">Discovery</StatusBadge>
          <StatusBadge tone="warn">SSH Activity</StatusBadge>
          <StatusBadge tone="ok">HTTP Activity</StatusBadge>
        </div>
      </div>

      {/* Keyboard-accessible node strip */}
      {rawNodes.length > 0 && (
        <div
          role="group"
          aria-label="Attack sequence steps"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-canvas-subtle p-3"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mr-1">
            Sequence:
          </span>
          {rawNodes.map((n, idx) => {
            const active = selectedNode?.id === n.id
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelectedId(n.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "border-umber bg-umber text-white"
                    : "border-border bg-canvas text-umber hover:bg-cream"
                }`}
              >
                <span className="font-mono text-[11px] opacity-80">
                  #{idx + 1}
                </span>
                <span className="truncate max-w-[160px]">
                  {n.technique_id ? `${n.technique_id} ${n.technique_name}` : formatStageLabel(n.type)}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Main Graph + Inspector Container */}
      <section className="rounded-xl border border-border bg-canvas overflow-hidden flex flex-col lg:flex-row min-h-[540px]">
        <div className="flex-1 min-h-[420px] lg:min-h-[540px] relative bg-canvas-subtle">
          {isLoading ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <p className="text-sm font-medium text-ink-muted animate-pulse">
                Building attack graph...
              </p>
            </div>
          ) : flowNodes.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
              <p className="text-sm font-semibold text-umber">
                No attack graph nodes recorded for this session
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Nodes appear automatically once Suricata alerts are correlated.
              </p>
            </div>
          ) : (
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              fitView
              fitViewOptions={{ padding: 0.25 }}
              onNodeClick={(_, node) => setSelectedId(node.id)}
            >
              <Background color="#c5c598" gap={24} size={1.25} />
              <Controls />
              <MiniMap
                nodeColor={(node) =>
                  node.id === selectedNode?.id ? "#654d3e" : "#c5c598"
                }
                maskColor="rgba(245, 238, 205, 0.45)"
                style={{
                  backgroundColor: "#ffffff",
                  border: "1px solid #e5e1cf",
                  borderRadius: "8px",
                }}
              />
            </ReactFlow>
          )}
        </div>

        {/* Node Inspector Pane */}
        {selectedNode && (
          <aside
            aria-label="Selected graph node details"
            className="w-full lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-border bg-canvas flex flex-col"
          >
            <div className="flex items-center justify-between border-b border-border bg-cream/40 px-4 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-umber">
                  Node Inspector
                </h2>
                <p className="font-mono text-[11px] text-ink-muted">
                  {selectedNode.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Reset node selection"
                className="rounded-md p-1 text-ink-muted hover:bg-cream hover:text-umber cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 space-y-5 text-xs">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Stage Classification
                </span>
                <div className="mt-1.5">
                  <StatusBadge tone={getStageTone(selectedNode.type)}>
                    {formatStageLabel(selectedNode.type)}
                  </StatusBadge>
                </div>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Graph Label
                </span>
                <p className="mt-1.5 rounded-lg border border-border bg-canvas-subtle p-3 text-sm font-semibold text-umber">
                  {selectedNode.label}
                </p>
              </div>

              {selectedNode.signature && (
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Suricata Signature
                  </span>
                  <p className="mt-1.5 font-mono text-xs text-ink-secondary break-words">
                    {selectedNode.signature}
                  </p>
                </div>
              )}

              <div className="border-t border-border pt-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  MITRE ATT&amp;CK Context
                </span>
                {selectedNode.technique_id ? (
                  <div className="mt-2 rounded-lg border border-border-strong bg-cream/45 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-umber px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                        {selectedNode.technique_id}
                      </span>
                      <span className="text-[11px] font-semibold text-olive-strong">
                        {selectedNode.tactic}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-umber">
                      {selectedNode.technique_name}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-ink-muted">
                    No defensible ATT&amp;CK technique mapped for this signature.
                  </p>
                )}
              </div>
            </div>
          </aside>
        )}
      </section>
    </div>
  )
}
