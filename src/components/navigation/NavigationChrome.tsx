import { ArrowLeft, ChevronRight } from 'lucide-react';

interface PageNavigationBarProps {
  canGoBack: boolean;
  onBack: () => void;
  onHome: () => void;
}

export function PageNavigationBar({ canGoBack, onBack, onHome }: PageNavigationBarProps) {
  return (
    <div className="mb-[24px] flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-ui-line bg-ui-panel py-2 px-2" aria-label="Page navigation">
      <button onClick={onBack} className="glass-panel flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs text-ui-body hover:text-ui-ink">
        <ArrowLeft className="size-4" /> {canGoBack ? 'Back' : 'Back to Home'}
      </button>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-ui-muted">
        <button onClick={onHome} className="hover:text-ui-accent">Home</button>
        <ChevronRight className="size-3" aria-hidden="true" />
        <span aria-current="page" className="font-medium text-ui-body">Sign In</span>
      </nav>
    </div>
  );
}
