import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  DEFAULT_CTI_API_URL,
  DEFAULT_POTCTL_API_KEY,
  DEFAULT_POTCTL_API_URL,
  DEFAULT_SOURCE_IP,
} from "../config"
import {
  DEMO_AUDIT_LOG,
  DEMO_CONTAINERS,
  DEMO_CTI_EVENTS,
} from "../data/demoScenario"
import type {
  AppMode,
  AuditEntry,
  HoneypotContainer,
  HoneypotTarget,
} from "../types/deceptionx"

interface ConsoleContextValue {
  mode: AppMode
  setMode: (mode: AppMode) => void
  sourceIp: string
  setSourceIp: (ip: string) => void
  selectedSessionId: string | null
  setSelectedSessionId: (id: string | null) => void
  ctiApiUrl: string
  setCtiApiUrl: (url: string) => void
  potctlApiUrl: string
  setPotctlApiUrl: (url: string) => void
  potctlApiKey: string
  setPotctlApiKey: (key: string) => void
  // In-memory only privileged admin key (never persisted to storage or env)
  adminKey: string
  isAdminUnlocked: boolean
  unlockAdmin: (key: string) => void
  lockAdmin: () => void
  maskIps: boolean
  setMaskIps: (mask: boolean) => void
  // Attack replay progression (1..DEMO_CTI_EVENTS.length)
  replayIndex: number
  isReplaying: boolean
  setIsReplaying: (playing: boolean) => void
  setReplayIndex: (index: number) => void
  rerunAttack: () => void
  // Demo container state & audit log
  demoContainers: HoneypotContainer[]
  auditLog: AuditEntry[]
  appendAuditEntry: (entry: Omit<AuditEntry, "id" | "timestamp">) => void
  toggleDemoContainer: (
    target: HoneypotTarget,
    action: "start" | "stop",
    reason: string
  ) => void
}

const ConsoleContext = createContext<ConsoleContextValue | null>(null)

export function ConsoleProvider({ children }: { children: ReactNode }) {
  // Default to Interactive Demo Replay so any internet visitor/recruiter
  // can explore and re-run the attack immediately with zero backend errors.
  const [mode, setMode] = useState<AppMode>("DEMO")
  const [sourceIp, setSourceIp] = useState<string>(DEFAULT_SOURCE_IP)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null
  )
  const [ctiApiUrl, setCtiApiUrl] = useState<string>(DEFAULT_CTI_API_URL)
  const [potctlApiUrl, setPotctlApiUrl] = useState<string>(
    DEFAULT_POTCTL_API_URL
  )
  const [potctlApiKey, setPotctlApiKey] = useState<string>(
    DEFAULT_POTCTL_API_KEY
  )
  const [adminKey, setAdminKey] = useState<string>("")
  const [maskIps, setMaskIps] = useState<boolean>(true)

  const [replayIndex, setReplayIndex] = useState<number>(DEMO_CTI_EVENTS.length)
  const [isReplaying, setIsReplaying] = useState<boolean>(false)

  const [demoContainers, setDemoContainers] =
    useState<HoneypotContainer[]>(DEMO_CONTAINERS)
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(DEMO_AUDIT_LOG)

  const isAdminUnlocked = adminKey.length > 0

  const unlockAdmin = useCallback((key: string) => {
    setAdminKey(key.trim())
  }, [])

  const lockAdmin = useCallback(() => {
    setAdminKey("")
  }, [])

  // Auto-lock privileged operator session after 15 minutes
  useEffect(() => {
    if (!adminKey) return
    const timer = window.setTimeout(() => {
      setAdminKey("")
    }, 15 * 60 * 1000)
    return () => window.clearTimeout(timer)
  }, [adminKey])

  useEffect(() => {
    if (!isReplaying) return
    const timer = window.setInterval(() => {
      setReplayIndex((prev) => {
        if (prev >= DEMO_CTI_EVENTS.length) {
          setIsReplaying(false)
          return prev
        }
        return prev + 1
      })
    }, 1400)
    return () => window.clearInterval(timer)
  }, [isReplaying])

  const rerunAttack = useCallback(() => {
    setReplayIndex(1)
    setIsReplaying(true)
  }, [])

  const appendAuditEntry = useCallback(
    (entry: Omit<AuditEntry, "id" | "timestamp">) => {
      setAuditLog((prev) => [
        {
          ...entry,
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ])
    },
    []
  )

  const toggleDemoContainer = useCallback(
    (target: HoneypotTarget, action: "start" | "stop", reason: string) => {
      const portMap: Record<HoneypotTarget, string> = {
        cowrie: "SSH · 2222",
        "http-decoy": "HTTP · 8080",
        "ftp-decoy": "FTP · 2121",
        "redis-decoy": "Redis · 6379",
      }
      setDemoContainers((prev) =>
        prev.map((c) => {
          const clean = c.name.replace(/^\//, "")
          if (clean !== target) return c
          return {
            ...c,
            status:
              action === "start"
                ? `Up Less than a minute (${portMap[target]})`
                : "Exited (0) Just now",
          }
        })
      )
      appendAuditEntry({
        action_type: `container.${action}`,
        target,
        actor: "privileged-operator",
        reason,
        result: "Success",
      })
    },
    [appendAuditEntry]
  )

  const value = useMemo<ConsoleContextValue>(
    () => ({
      mode,
      setMode,
      sourceIp,
      setSourceIp,
      selectedSessionId,
      setSelectedSessionId,
      ctiApiUrl,
      setCtiApiUrl,
      potctlApiUrl,
      setPotctlApiUrl,
      potctlApiKey,
      setPotctlApiKey,
      adminKey,
      isAdminUnlocked,
      unlockAdmin,
      lockAdmin,
      maskIps,
      setMaskIps,
      replayIndex,
      isReplaying,
      setIsReplaying,
      setReplayIndex,
      rerunAttack,
      demoContainers,
      auditLog,
      appendAuditEntry,
      toggleDemoContainer,
    }),
    [
      mode,
      sourceIp,
      selectedSessionId,
      ctiApiUrl,
      potctlApiUrl,
      potctlApiKey,
      adminKey,
      isAdminUnlocked,
      unlockAdmin,
      lockAdmin,
      maskIps,
      replayIndex,
      isReplaying,
      rerunAttack,
      demoContainers,
      auditLog,
      appendAuditEntry,
      toggleDemoContainer,
    ]
  )

  return (
    <ConsoleContext.Provider value={value}>{children}</ConsoleContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useConsole() {
  const ctx = useContext(ConsoleContext)
  if (!ctx) {
    throw new Error("useConsole must be used within a ConsoleProvider")
  }
  return ctx
}
