import { StatusBadge, formatCurrency, formatDate, formatDateTime } from '@/components/system';

export const TYPE_RENDERERS = {
  string: (v) => (v === null || v === undefined || v === '' ? '—' : v),
  number: (v) => (v != null ? v : '—'),
  currency: (v) => formatCurrency(v),
  percentage: (v) => (v != null ? `${v}%` : '—'),
  date: (v) => formatDate(v),
  timestamp: (v) => formatDateTime(v),
  badge: (v) => <StatusBadge status={v} />,
  node: (v) => v,
};
