import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      let friendlyDetail = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.error) {
          friendlyDetail = `${parsed.error} (${parsed.operationType} on ${parsed.path || 'workspace'})`;
        }
      } catch {
        // Keep raw message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--fs-bg-app)] p-6">
          <div className="w-full max-w-md rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-6">
            <div className="flex items-center gap-3 text-[var(--fs-danger)]">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h1 className="font-display text-lg font-semibold text-[var(--fs-text-primary)]">
                Workspace error encountered
              </h1>
            </div>
            <p className="mt-3 text-sm text-[var(--fs-text-secondary)] leading-relaxed break-words">
              {friendlyDetail}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[var(--fs-accent)] px-4 py-2 text-sm font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
