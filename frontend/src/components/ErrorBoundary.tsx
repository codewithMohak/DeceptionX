import { Component, type ErrorInfo, type ReactNode } from "react"

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("DeceptionX UI Error:", error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas p-6 flex items-center justify-center">
          <div className="max-w-md w-full rounded-xl border border-border-strong bg-canvas p-6 space-y-3 text-center">
            <h1 className="text-base font-bold text-umber">
              DeceptionX Console
            </h1>
            <p className="text-xs text-ink-secondary">
              The view encountered an unexpected state and needs a refresh.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-umber px-4 py-2 text-xs font-semibold text-white hover:bg-umber-strong cursor-pointer"
            >
              Reload Console
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
