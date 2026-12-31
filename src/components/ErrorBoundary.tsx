import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function getFriendlyMessage(error: Error | null): string {
  if (!error) {
    return 'Something unexpected happened while loading your habits.';
  }

  if (error.message.includes('Quota exceeded')) {
    return 'Daily cloud sync quota has been reached. It resets at midnight Pacific time.';
  }

  if (error.message.includes('Missing or insufficient permissions')) {
    return 'Could not access your synced habits. Please try signing in again.';
  }

  return 'Something unexpected happened while loading your habits.';
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: getFriendlyMessage(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Daymark boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#F7F5F0] px-4 text-[#242522]">
          <div className="w-full max-w-[420px] rounded-2xl border border-[#E6E2D8] bg-[#FFFEFC] p-6 text-center shadow-sm">
            <h1 className="font-serif text-xl font-semibold text-[#242522]">
              Daymark paused
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#5E5F57]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#426B55] px-5 py-2.5 text-sm font-medium text-[#FFFEFC] transition-colors hover:bg-[#355845]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Reload app</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
