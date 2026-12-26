import { cn } from '@/lib/utils';

/**
 * Read-only labelled values in a details dialog or panel. Empty values show "—"; `wide` items take the full row.
 *
 * <DetailList items={[{ label: 'Dates', value: formatDateRange(from, to) }, { label: 'Reason', value: reason, wide: true }]} />
 */
export function DetailList({ items, className }) {
  return (
    <dl className={cn('grid gap-4 sm:grid-cols-2', className)}>
      {items.filter(Boolean).map(({ label, value, wide }) => (
        <div key={label} className={cn('min-w-0', wide && 'sm:col-span-2')}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm text-foreground">
            {value === null || value === undefined || value === '' ? '—' : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
