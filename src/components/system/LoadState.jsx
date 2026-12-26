import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { describeLoadError, isAccessDenied } from '@/utils/load-error';
import { Link } from 'react-router';

/**
 * A failed load (DESIGN.md §6 Empty, loading and error states): the cause and a retry. A refused request (403) says
 * "Access denied" and has no retry, because trying again can't help. `error` is the rejected request or a message.
 *
 * <LoadError title="Couldn't load loan totals" error={error} onRetry={reload} />
 */
export function LoadError({ error, onRetry, title = "Couldn't load this list", className }) {
  const denied = isAccessDenied(error);
  return (
    <div className={cn('flex flex-col items-center gap-2 px-6 py-10 text-center', className)} role="alert">
      <p className="text-[15px] font-semibold text-foreground">{denied ? 'Access denied' : title}</p>
      <p className="max-w-[48ch] text-sm text-gray-600">{describeLoadError(error)}</p>
      {onRetry && !denied ? (
        <Button variant="secondary" size="sm" className="mt-2" onClick={() => onRetry()}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/**
 * The whole page when the user may not open it. Use only once their permissions are known; if the profile itself failed
 * to load, show `LoadError` instead.
 *
 * <AccessDenied description="Your account is not authorized to view corporate HR analytics." />
 */
export function AccessDenied({ title = 'Access denied', description = "You don't have permission to view this page." }) {
  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col items-center gap-2 rounded-lg border bg-card px-6 py-10 text-center">
        <h1 className="text-[15px] font-semibold text-foreground">{title}</h1>
        <p className="max-w-[48ch] text-sm text-gray-600">{description}</p>
        <Button asChild variant="secondary" size="sm" className="mt-2">
          <Link to="/dashboard">Go to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
