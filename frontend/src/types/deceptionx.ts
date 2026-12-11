export type AppMode = "LIVE" | "DEMO"

export type HoneypotTarget = "cowrie" | "http-decoy" | "ftp-decoy" | "redis-decoy"

export interface MitreTechnique {
  technique_id: string
  technique_name: string
  tactic: string
}

export interface CTIEvent {
  id?: number
  session_id: string
  timestamp: string
  src_ip: string
  flow_id: number
  signature_id: number
  signature: string
  evidence: string
  fingerprint?: string | null
  technique_id?: string | null
  technique_name?: string | null
  tactic?: string | null
  technique?: MitreTechnique | null
}

export interface TelemetryEvent {
  id?: number
  session_id: string
  timestamp: string
  src_ip: string
  source: "cowrie" | "http-decoy" | "ftp-decoy" | "redis-decoy" | string
  event_type: string
  summary: string
  technique_id?: string | null
  technique_name?: string | null
  tactic?: string | null
}

export interface AttackGraphNode {
  id: string
  label: string
  type: "discovery" | "ssh_activity" | "http_activity" | "unknown" | string
  technique_id?: string | null
  technique_name?: string | null
  tactic?: string | null
  signature?: string | null
}

export interface AttackGraphEdge {
  id: string
  source: string
  target: string
}

export interface AttackGraphResponse {
  session_id: string
  nodes: AttackGraphNode[]
  edges: AttackGraphEdge[]
}

export interface HoneypotContainer {
  id: string
  name: string
  status: string
}

export interface ToggleRequest {
  target: HoneypotTarget
  action: "start" | "stop"
  reason: string
}

export interface ToggleResponse {
  status: string
  target: string
  action: string
}

export interface AuditEntry {
  id: string | number
  timestamp?: string
  executed_at?: string
  action_type: string
  target: string
  actor: string
  reason: string
  result: "Success" | "Failure" | string
}

export interface SessionSummary {
  session_id: string
  src_ip: string
  last_seen: string
  event_count: number
}

export interface AgentHealth {
  status: string
  service: string
}
