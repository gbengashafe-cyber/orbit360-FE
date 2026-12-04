import { useMemo } from 'react';
import { Link } from 'react-router';
import { CalendarDays, CheckCircle2, Clock3, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DataPanel, EmptyState, FormField, FormSection, PageHeader, StatusBadge } from '@/components/system';

export function PerformanceBreadcrumb({ current, parent = 'Performance Management' }) {
  return (
    <nav aria-label="breadcrumb" className="pt-2 text-sm text-muted-foreground">
      <Link className="hover:text-foreground" to="/performance/dashboard">
        {parent}
      </Link>
      <span className="mx-2" aria-hidden="true">/</span>
      <span aria-current="page" className="text-foreground">{current}</span>
    </nav>
  );
}

export function PerformanceCycleSelector({ cycles = [], value, onChange, label = 'Performance cycle' }) {
  return (
    <FormField label={label}>
      <select className="h-9 w-full rounded-md border border-input bg-white px-2.5 text-sm" value={value || ''} onChange={(event) => onChange?.(event.target.value)}>
        <option value="">Select a cycle</option>
        {cycles.map((cycle) => <option key={cycle.id} value={cycle.id}>{cycle.name} · {cycle.reportingPeriod}</option>)}
      </select>
    </FormField>
  );
}

export function PerformanceSelector({ label, options = [], value, onChange, placeholder = 'Select an option' }) {
  return (
    <FormField label={label}>
      <select className="h-9 w-full rounded-md border border-input bg-white px-2.5 text-sm" value={value || ''} onChange={(event) => onChange?.(event.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </FormField>
  );
}

export function PerformanceFilterPanel({ search, onSearch, children }) {
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
      <label className="grid min-w-60 flex-1 gap-1 text-label">
        Search
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input className="pl-8" value={search || ''} onChange={(event) => onSearch?.(event.target.value)} placeholder="Search performance records" />
        </div>
      </label>
      {children}
    </div>
  );
}

export function PerformanceStatus({ status }) {
  return <StatusBadge status={status} />;
}

export function PerformanceScore({ value, label = 'Score' }) {
  const score = value == null ? '—' : `${value}%`;
  return <div><p className="text-caption text-muted-foreground">{label}</p><p className="text-2xl font-semibold tabular-nums text-foreground">{score}</p></div>;
}

export function RatingScaleDisplay({ value, scale = 5 }) {
  return <div className="flex items-center gap-1" aria-label={`${value || 0} out of ${scale}`}>
    {Array.from({ length: scale }, (_, index) => <span key={index} className={`h-2.5 w-2.5 rounded-full border ${index < value ? 'border-primary bg-primary' : 'border-border bg-gray-50'}`} />)}
  </div>;
}

export function PerformanceTable({ columns, rows, getRowKey, renderCell, onRowClick }) {
  if (!rows.length) return <EmptyState title="No performance records" description="Records matching the current filters will appear here." />;
  return <Table>
    <TableHeader><TableRow>{columns.map((column) => <TableHead key={column.key}>{column.label}</TableHead>)}</TableRow></TableHeader>
    <TableBody>{rows.map((row) => <TableRow key={getRowKey(row)} className={onRowClick ? 'cursor-pointer' : undefined} onClick={() => onRowClick?.(row)}>
      {columns.map((column) => <TableCell key={column.key}>{renderCell ? renderCell(row, column.key) : row[column.key]}</TableCell>)}
    </TableRow>)}</TableBody>
  </Table>;
}

export function ApprovalTimeline({ events = [] }) {
  return <ol className="space-y-4" aria-label="Approval timeline">
    {events.map((event) => <li key={event.id || `${event.recordId}-${event.createdAt}`} className="flex gap-3">
      <span className="mt-0.5 text-primary"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /></span>
      <div><p className="text-sm font-medium">{event.newStatus || event.action}</p><p className="text-xs text-muted-foreground">{event.comment || 'No comment recorded.'}</p><p className="mt-1 text-xs text-muted-foreground">{event.createdAt || 'Date not recorded'}</p></div>
    </li>)}
  </ol>;
}

export function EvidenceAttachmentList({ evidence = [], onRemove, readOnly = false }) {
  if (!evidence.length) return <EmptyState title="No supporting evidence" description="Supporting documents will appear here when added." />;
  return <ul className="divide-y rounded-lg border">{evidence.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
    <div><p className="text-sm font-medium">{item.fileName}</p><p className="text-xs text-muted-foreground">{item.fileType || 'File'} · {item.fileSize || 0} bytes</p>{item.description && <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>}</div>
    {!readOnly && onRemove ? <Button variant="ghost" size="sm" onClick={() => onRemove(item.id)}>Remove</Button> : null}
  </li>)}</ul>;
}

export function PerformanceComments({ value, onChange, label = 'Comments', placeholder = 'Add a comment' }) {
  return <FormField label={label}><Textarea value={value || ''} onChange={(event) => onChange?.(event.target.value)} placeholder={placeholder} /></FormField>;
}

export function ActivityHistory({ entries = [] }) {
  return <div className="space-y-3">{entries.length ? entries.map((entry) => <div key={entry.id || entry.createdAt} className="flex gap-3"><Clock3 className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden="true" /><div><p className="text-sm text-foreground">{entry.label || entry.newStatus}</p><p className="text-xs text-muted-foreground">{entry.createdAt || 'Date not recorded'} · {entry.comment || 'No additional details.'}</p></div></div>) : <EmptyState title="No activity yet" description="Changes to this record will appear here." />}</div>;
}

export function PerformancePageShell({ title, description, current, actions, children }) {
  return <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8"><div className="space-y-6"><PageHeader title={title} description={description} actions={actions}><PerformanceBreadcrumb current={current || title} /></PageHeader>{children}</div></div>;
}

export function PerformanceFormSection({ title, description, children }) {
  return <FormSection title={title} description={description}>{children}</FormSection>;
}

export function PerformanceDataPanel(props) {
  return <DataPanel {...props} />;
}

export function PerformanceDateFilter({ label = 'Date range', value, onChange }) {
  const dates = useMemo(() => value || { from: '', to: '' }, [value]);
  return <div className="grid grid-cols-2 gap-2"><FormField label={`${label} from`}><div className="relative"><CalendarDays className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" /><Input className="pl-8" type="date" value={dates.from} onChange={(event) => onChange?.({ ...dates, from: event.target.value })} /></div></FormField><FormField label={`${label} to`}><Input type="date" value={dates.to} onChange={(event) => onChange?.({ ...dates, to: event.target.value })} /></FormField></div>;
}
