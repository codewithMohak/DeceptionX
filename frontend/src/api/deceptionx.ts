import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useConsole } from "../context/ConsoleContext"
import {
  DEMO_ATTACK_GRAPH,
  DEMO_CTI_EVENTS,
  DEMO_SESSION_ID,
  DEMO_SOURCE_IP,
  getDemoReplaySlice,
} from "../data/demoScenario"
import type {
  AgentHealth,
  AttackGraphResponse,
  AuditEntry,
  CTIEvent,
  HoneypotContainer,
  SessionSummary,
  TelemetryEvent,
  ToggleRequest,
  ToggleResponse,
} from "../types/deceptionx"

const POLL_INTERVAL_MS = 4000

async function safeFetchJson<T>(
  url: string,
  init?: RequestInit
): Promise<T | null> {
  try {
    const res = await fetch(url, init)
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export function useAgentHealth() {
  const { mode, ctiApiUrl } = useConsole()
  return useQuery<AgentHealth>({
    queryKey: ["agent-health", mode, ctiApiUrl],
    queryFn: async () => {
      if (mode === "DEMO") {
        return { status: "ok", service: "interactive-sandbox" }
      }
      const res = await safeFetchJson<AgentHealth>(`${ctiApiUrl}/health`)
      return res ?? { status: "standby", service: "live-showcase" }
    },
    refetchInterval: mode === "LIVE" ? 10000 : false,
    retry: false,
  })
}

export function useSessions() {
  const { mode, ctiApiUrl } = useConsole()
  return useQuery<SessionSummary[]>({
    queryKey: ["cti-sessions", mode, ctiApiUrl],
    queryFn: async () => {
      const demoFallback: SessionSummary[] = [
        {
          session_id: DEMO_SESSION_ID,
          src_ip: DEMO_SOURCE_IP,
          last_seen:
            DEMO_CTI_EVENTS[DEMO_CTI_EVENTS.length - 1]?.timestamp ?? "",
          event_count: DEMO_CTI_EVENTS.length,
        },
      ]
      if (mode === "DEMO") {
        return demoFallback
      }
      const res = await safeFetchJson<{ sessions: SessionSummary[] }>(
        `${ctiApiUrl}/sessions`
      )
      if (!res) {
        // Backend unreachable (e.g. public static deploy): keep Live Feed populated cleanly
        return demoFallback
      }
      return res.sessions ?? []
    },
    refetchInterval: mode === "LIVE" ? POLL_INTERVAL_MS : false,
    retry: false,
  })
}

export function useLatestSession() {
  const { mode, ctiApiUrl, sourceIp, selectedSessionId } = useConsole()
  return useQuery<{ session_id: string } | null>({
    queryKey: [
      "latest-session",
      mode,
      ctiApiUrl,
      sourceIp,
      selectedSessionId,
    ],
    queryFn: async () => {
      if (mode === "DEMO") {
        return { session_id: DEMO_SESSION_ID }
      }
      if (selectedSessionId) {
        return { session_id: selectedSessionId }
      }
      if (sourceIp.trim()) {
        const specific = await safeFetchJson<{ session_id: string }>(
          `${ctiApiUrl}/sessions/latest/${encodeURIComponent(sourceIp.trim())}`
        )
        if (specific?.session_id) return specific
      }
      const list = await safeFetchJson<{ sessions: SessionSummary[] }>(
        `${ctiApiUrl}/sessions?limit=1`
      )
      if (!list) {
        return { session_id: DEMO_SESSION_ID }
      }
      const first = list.sessions?.[0]
      return first ? { session_id: first.session_id } : null
    },
    refetchInterval: mode === "LIVE" ? POLL_INTERVAL_MS : false,
    retry: false,
  })
}

export function useCTIEvents(sessionId?: string | null) {
  const { mode, ctiApiUrl, replayIndex } = useConsole()
  return useQuery<{ session_id: string | null; events: CTIEvent[] }>({
    queryKey: [
      "cti-events",
      mode,
      ctiApiUrl,
      sessionId,
      mode === "DEMO" ? replayIndex : "live",
    ],
    queryFn: async () => {
      if (mode === "DEMO") {
        const { events } = getDemoReplaySlice(replayIndex)
        return { session_id: DEMO_SESSION_ID, events }
      }
      if (!sessionId) {
        const recent = await safeFetchJson<{
          session_id: string | null
          events: CTIEvent[]
        }>(`${ctiApiUrl}/cti/recent?limit=50`)
        return recent ?? { session_id: DEMO_SESSION_ID, events: DEMO_CTI_EVENTS }
      }
      const res = await safeFetchJson<{
        session_id: string | null
        events: CTIEvent[]
      }>(`${ctiApiUrl}/cti/${encodeURIComponent(sessionId)}`)
      if (!res) {
        return { session_id: DEMO_SESSION_ID, events: DEMO_CTI_EVENTS }
      }
      if (res.events.length === 0) {
        const recent = await safeFetchJson<{
          session_id: string | null
          events: CTIEvent[]
        }>(`${ctiApiUrl}/cti/recent?limit=50`)
        if (recent && recent.events.length > 0) {
          return recent
        }
      }
      return res
    },
    enabled: mode === "DEMO" || Boolean(sessionId),
    refetchInterval: mode === "LIVE" ? POLL_INTERVAL_MS : false,
    retry: false,
  })
}

export function useRecentTelemetry(sessionId?: string | null) {
  const { mode, ctiApiUrl, replayIndex } = useConsole()
  return useQuery<{ events: TelemetryEvent[] }>({
    queryKey: [
      "telemetry-events",
      mode,
      ctiApiUrl,
      sessionId,
      mode === "DEMO" ? replayIndex : "live",
    ],
    queryFn: async () => {
      if (mode === "DEMO") {
        const { telemetry } = getDemoReplaySlice(replayIndex)
        return { events: telemetry }
      }
      if (sessionId) {
        const sessionRes = await safeFetchJson<{ events: TelemetryEvent[] }>(
          `${ctiApiUrl}/telemetry/${encodeURIComponent(sessionId)}`
        )
        if (sessionRes && sessionRes.events.length > 0) {
          return sessionRes
        }
      }
      const recentRes = await safeFetchJson<{ events: TelemetryEvent[] }>(
        `${ctiApiUrl}/telemetry/recent?limit=50`
      )
      if (!recentRes) {
        const { telemetry } = getDemoReplaySlice(DEMO_CTI_EVENTS.length)
        return { events: telemetry }
      }
      return recentRes
    },
    refetchInterval: mode === "LIVE" ? POLL_INTERVAL_MS : false,
    retry: false,
  })
}

export function useAttackGraph(sessionId?: string | null) {
  const { mode, ctiApiUrl, replayIndex } = useConsole()
  return useQuery<AttackGraphResponse>({
    queryKey: [
      "attack-graph",
      mode,
      ctiApiUrl,
      sessionId,
      mode === "DEMO" ? replayIndex : "live",
    ],
    queryFn: async () => {
      if (mode === "DEMO") {
        const nodes = DEMO_ATTACK_GRAPH.nodes.slice(0, replayIndex)
        const nodeIds = new Set(nodes.map((n) => n.id))
        const edges = DEMO_ATTACK_GRAPH.edges.filter(
          (e) => nodeIds.has(e.source) && nodeIds.has(e.target)
        )
        return {
          session_id: DEMO_SESSION_ID,
          nodes,
          edges,
        }
      }
      if (!sessionId) return { session_id: "", nodes: [], edges: [] }
      const res = await safeFetchJson<AttackGraphResponse>(
        `${ctiApiUrl}/graph/${encodeURIComponent(sessionId)}`
      )
      if (!res) return DEMO_ATTACK_GRAPH
      if (res.nodes.length === 0) {
        const recent = await safeFetchJson<{
          session_id: string | null
          events: CTIEvent[]
        }>(`${ctiApiUrl}/cti/recent?limit=1`)
        const fallbackSession = recent?.session_id
        if (fallbackSession && fallbackSession !== sessionId) {
          const fallbackGraph = await safeFetchJson<AttackGraphResponse>(
            `${ctiApiUrl}/graph/${encodeURIComponent(fallbackSession)}`
          )
          if (fallbackGraph && fallbackGraph.nodes.length > 0) {
            return fallbackGraph
          }
        }
      }
      return res
    },
    enabled: mode === "DEMO" || Boolean(sessionId),
    refetchInterval: mode === "LIVE" ? POLL_INTERVAL_MS : false,
    retry: false,
  })
}

export function useHoneypotState() {
  const { mode, potctlApiUrl, potctlApiKey, demoContainers } = useConsole()
  return useQuery<HoneypotContainer[]>({
    queryKey: [
      "honeypot-state",
      mode,
      potctlApiUrl,
      potctlApiKey,
      mode === "DEMO" ? demoContainers : "live",
    ],
    queryFn: async () => {
      if (mode === "DEMO" || !potctlApiKey.trim()) {
        return demoContainers
      }
      const res = await safeFetchJson<HoneypotContainer[]>(
        `${potctlApiUrl}/state`,
        {
          headers: {
            "X-API-Key": potctlApiKey,
          },
        }
      )
      return res ?? demoContainers
    },
    refetchInterval: mode === "LIVE" ? POLL_INTERVAL_MS : false,
    retry: false,
  })
}

export function useAuditActions() {
  const { mode, potctlApiUrl, potctlApiKey, auditLog } = useConsole()
  return useQuery<AuditEntry[]>({
    queryKey: ["potctl-actions", mode, potctlApiUrl, potctlApiKey, auditLog],
    queryFn: async () => {
      if (mode === "DEMO" || !potctlApiKey.trim()) {
        return auditLog
      }
      const res = await safeFetchJson<{ actions: AuditEntry[] }>(
        `${potctlApiUrl}/actions`,
        {
          headers: {
            "X-API-Key": potctlApiKey,
          },
        }
      )
      return res?.actions ?? auditLog
    },
    refetchInterval: mode === "LIVE" ? POLL_INTERVAL_MS : false,
    retry: false,
  })
}

export function useToggleHoneypot() {
  const queryClient = useQueryClient()
  const {
    mode,
    potctlApiUrl,
    potctlApiKey,
    adminKey,
    lockAdmin,
    toggleDemoContainer,
    appendAuditEntry,
  } = useConsole()

  return useMutation<ToggleResponse, Error, ToggleRequest>({
    mutationFn: async (payload) => {
      if (mode === "DEMO") {
        toggleDemoContainer(payload.target, payload.action, payload.reason)
        return {
          status: "success",
          target: payload.target,
          action: payload.action,
        }
      }
      const res = await fetch(`${potctlApiUrl}/toggle`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": potctlApiKey,
          "X-Admin-Key": adminKey,
        },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        if (res.status === 403) {
          lockAdmin()
        }
        appendAuditEntry({
          action_type: `container.${payload.action}`,
          target: payload.target,
          actor: "privileged-operator",
          reason: payload.reason,
          result: "Failure",
        })
        throw new Error(
          res.status === 403
            ? "Privileged credentials rejected. Please unlock again."
            : "Control request could not be completed."
        )
      }
      const data = (await res.json()) as ToggleResponse
      appendAuditEntry({
        action_type: `container.${payload.action}`,
        target: payload.target,
        actor: "privileged-operator",
        reason: payload.reason,
        result: "Success",
      })
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["honeypot-state"] })
      void queryClient.invalidateQueries({ queryKey: ["potctl-actions"] })
    },
  })
}
