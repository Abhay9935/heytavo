import { ArrowLeft, ChevronRight } from 'lucide-react';

interface PageNavigationBarProps {
  canGoBack: boolean;
  onBack: () => void;
  onHome: () => void;
}

export function PageNavigationBar({ canGoBack, onBack, onHome }: PageNavigationBarProps) {
  return (
    <div className="mb-[24px] flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-slate-950/55 py-2 backdrop-blur-xl" aria-label="Page navigation">
      <button onClick={onBack} className="glass-panel flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs text-slate-300 hover:text-white">
        <ArrowLeft className="size-4" /> {canGoBack ? 'Back' : 'Back to Home'}
      </button>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-slate-400">
        <button onClick={onHome} className="hover:text-violet-200">Home</button>
        <ChevronRight className="size-3" aria-hidden="true" />
        <span aria-current="page" className="font-medium text-slate-200">Sign In</span>
      </nav>
    </div>
  );
}
