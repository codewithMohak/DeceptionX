import { Suspense, lazy, useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AppShell, type PageId } from "./components/AppShell"
import { ErrorBoundary } from "./components/ErrorBoundary"
import { ConsoleProvider } from "./context/ConsoleContext"
import { CTITelemetryPage } from "./pages/CTITelemetryPage"
import { HoneypotsPage } from "./pages/HoneypotsPage"
import { OverviewPage } from "./pages/OverviewPage"

const AttackGraphPage = lazy(() =>
  import("./pages/AttackGraphPage").then((m) => ({
    default: m.AttackGraphPage,
  }))
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 1500,
    },
  },
})

function ConsoleRouter() {
  const [activePage, setActivePage] = useState<PageId>("overview")

  return (
    <AppShell activePage={activePage} onNavigate={setActivePage}>
      {activePage === "overview" && (
        <OverviewPage onNavigate={setActivePage} />
      )}
      {activePage === "cti" && <CTITelemetryPage />}
      {activePage === "graph" && (
        <Suspense
          fallback={
            <div className="rounded-xl border border-border bg-canvas-subtle p-10 text-center text-xs font-medium text-ink-muted">
              Loading attack graph canvas...
            </div>
          }
        >
          <AttackGraphPage />
        </Suspense>
      )}
      {activePage === "honeypots" && <HoneypotsPage />}
    </AppShell>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ConsoleProvider>
          <ConsoleRouter />
        </ConsoleProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
