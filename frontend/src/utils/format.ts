export function formatTimestamp(iso?: string | null): string {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}

export function classifySignatureStage(
  signature: string
): "discovery" | "ssh_activity" | "http_activity" | "unknown" {
  const lower = signature.toLowerCase()
  if (lower.includes("nmap") || lower.includes("scan")) return "discovery"
  if (lower.includes("ssh")) return "ssh_activity"
  if (lower.includes("http")) return "http_activity"
  return "unknown"
}

export function formatStageLabel(stage: string): string {
  switch (stage) {
    case "discovery":
      return "Discovery"
    case "ssh_activity":
      return "SSH Activity"
    case "http_activity":
      return "HTTP Activity"
    case "ftp_activity":
      return "FTP Activity"
    case "redis_activity":
      return "Redis Activity"
    default:
      return "Unclassified"
  }
}

export function cleanContainerName(name: string): string {
  return name.replace(/^\//, "")
}

export function isContainerRunning(status: string): boolean {
  return status.trim().toLowerCase().startsWith("up")
}
