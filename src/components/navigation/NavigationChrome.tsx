import { ArrowLeft, ChevronRight } from 'lucide-react';

interface PageNavigationBarProps {
  canGoBack: boolean;
  onBack: () => void;
  onHome: () => void;
}

export function PageNavigationBar({ canGoBack, onBack, onHome }: PageNavigationBarProps) {
  return (
    <div className="mx-auto mb-6 flex max-w-[960px] items-center justify-between gap-3" aria-label="Page navigation">
      <button onClick={onBack} className="flex min-h-11 items-center gap-2 text-sm text-ui-body hover:text-ui-accent">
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
