import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Intentionally suppress stack-trace leakage in UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#070B14] text-slate-100 flex items-center justify-center p-6">
          <div className="glass-card rounded-2xl max-w-md w-full p-6 text-center space-y-4">
            <h2 className="text-xl font-bold text-amber-400">Protected Recovery Mode</h2>
            <p className="text-sm text-slate-300">
              An unexpected display issue occurred. Your session and data remain protected.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm"
            >
              Reload Safely
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
