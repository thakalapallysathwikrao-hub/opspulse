import { Loader2 } from 'lucide-react';

const LoadingState = ({ label = 'Loading data...', minHeight = 'min-h-[260px]' }) => (
  <div className={`flex flex-col items-center justify-center gap-3 ${minHeight} text-slate-500`}>
    <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
    <p className="text-sm font-medium">{label}</p>
  </div>
);

export default LoadingState;
