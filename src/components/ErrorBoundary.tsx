import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#05070C] text-[#F8FAFC] flex items-center justify-center px-6 py-16">
          <div className="max-w-lg w-full bg-[#0C111D] border border-white/10 rounded-2xl p-8">
            <p className="text-xs font-mono tracking-wider text-[#60A5FA] mb-3">
              ANKIT WEB STUDIO
            </p>
            <h1 className="text-2xl font-display font-semibold mb-3">
              Something interrupted this view
            </h1>
            <p className="text-sm text-[#94A3B8] leading-relaxed mb-6">
              Please refresh the page to restore your session. If the issue
              persists, contact us directly on WhatsApp at +91 8440895870.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#2563EB] text-[#F8FAFC] hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
