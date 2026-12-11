import type { CTIEvent, MitreTechnique, TelemetryEvent } from "../types/deceptionx"

/**
 * Deterministic cyrb53 hash for pseudonymizing attacker source IP addresses
 * in UI views and public demonstrations.
 */
function cyrb53(str: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

export function maskIP(ip?: string | null): string {
  if (!ip) return "UNKNOWN"
  const hash = cyrb53(ip).toString(16).toUpperCase().substring(0, 4)
  return `ATTACKER-${hash}`
}

export function formatSourceIdentity(
  ip: string | undefined | null,
  maskEnabled: boolean
): string {
  if (!ip) return "UNKNOWN"
  return maskEnabled ? maskIP(ip) : ip
}

/**
 * Normalizes MITRE ATT&CK metadata whether returned flat from SQLite
 * (`GET /cti/{session_id}`) or nested (`POST /cti/test`).
 */
export function extractTechnique(
  event: CTIEvent | TelemetryEvent
): MitreTechnique | null {
  if ("technique" in event && event.technique?.technique_id) {
    return event.technique
  }
  if (event.technique_id && event.technique_name && event.tactic) {
    return {
      technique_id: event.technique_id,
      technique_name: event.technique_name,
      tactic: event.tactic,
    }
  }
  return null
}
