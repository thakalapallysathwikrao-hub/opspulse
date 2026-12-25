import { AlertTriangle, RefreshCw } from 'lucide-react';

const ErrorBanner = ({ message, onRetry }) => (
  <div className="rounded-xl border border-red-200 bg-red-50/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div className="flex items-start gap-3">
      <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
      <div>
        <h4 className="text-sm font-semibold text-red-900">Unable to load data</h4>
        <p className="text-sm text-red-700 mt-0.5">{message}</p>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors shrink-0"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry
      </button>
    )}
  </div>
);

export default ErrorBanner;
