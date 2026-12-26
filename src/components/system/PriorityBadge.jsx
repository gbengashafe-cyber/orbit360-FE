import { Badge } from '@/components/ui/badge';

const PRIORITIES = {
  LOW: { tone: 'neutral', label: 'Low' },
  MEDIUM: { tone: 'info', label: 'Medium' },
  HIGH: { tone: 'pending', label: 'High' },
  CRITICAL: { tone: 'danger', label: 'Critical' },
};

/** Priority or urgency, in the shared tones (DESIGN.md §7). It has no dot, so it isn't read as a status. */
export function PriorityBadge({ value }) {
  const meta = PRIORITIES[String(value ?? '').toUpperCase()];
  return <Badge variant={meta?.tone ?? 'neutral'}>{meta?.label ?? value ?? '—'}</Badge>;
}
