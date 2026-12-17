import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router';

/**
 * Back control for inner pages that aren't in the sidebar (DESIGN.md §6 Inner pages).
 * Returns to the previous in-app page; if the page was opened directly (no in-app history), goes to `fallback`.
 * Icon-only, so it always has an accessible label and tooltip.
 *
 * <BackButton fallback="/dashboard" />
 */
export function BackButton({ fallback = '/dashboard', label = 'Go back', className }) {
  const navigate = useNavigate();

  const goBack = () => {
    // React Router stores the in-app history position in window.history.state.idx.
    const hasInAppHistory = (window.history.state?.idx ?? 0) > 0;
    if (hasInAppHistory) {navigate(-1);}
    else {navigate(fallback, { replace: true });}
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={goBack}
      aria-label={label}
      title={label}
      className={cn('-ml-2 shrink-0 text-muted-foreground hover:text-foreground', className)}
    >
      <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={1.75} />
    </Button>
  );
}
