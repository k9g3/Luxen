import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('LUXEN ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'Something went wrong while synchronizing with LUXEN.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string') {
          friendlyMessage = parsed.error.includes('Missing or insufficient permissions')
            ? 'Access restricted by LUXEN security rules. Please verify your session or permissions.'
            : parsed.error;
        }
      } catch {
        friendlyMessage = this.state.message || friendlyMessage;
      }

      return (
        <div className="min-h-screen bg-[#050816] text-[#F1F5FF] flex items-center justify-center p-6">
          <div className="max-w-md w-full luxen-glass-elevated rounded-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2563EB]/25 to-[#9333EA]/25 border border-[#38BDF8]/35 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-[#38BDF8]" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#F1F5FF]">
              Connection Interrupted
            </h1>
            <p className="text-sm text-[#8B9BB8] leading-relaxed">{friendlyMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-[0_0_20px_rgba(99,102,241,0.38)] hover:brightness-110 transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload LUXEN</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
