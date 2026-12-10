import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('CHEETAH XPRESS ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#090805] text-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0D1B2A] border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-bold text-[#FFD13E]">CHEETAH XPRESS</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Yon erè teknik rive pandan chajman paj la. Tanpri rechaje paj la oswa kontakte sipò nou an.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="px-4 py-2.5 bg-[#FFD13E] text-[#090805] font-semibold text-sm rounded-lg hover:bg-[#F5C324] transition-colors"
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
