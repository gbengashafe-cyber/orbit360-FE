import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { Bar, BarChart, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableHead, TableHeader, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { StatCard, formatDate, getStatusLabel } from '@/components/system';
import { DISCIPLINARY_ROUTES as routes } from './disciplinary-action.routes';
import { columns, dimensions, filterCases, summarize, exportContent, cell } from './reporting-data';

import { disciplinaryService } from '@/api/disciplinary.service';

const display = (r, k) =>
  k === 'status'
    ? getStatusLabel(r.status)
    : ['closed', 'submitted'].includes(k) && r[k]
      ? formatDate(r[k])
      : cell(r, k) === ''
        ? '—'
        : cell(r, k);
function Facts({ row }) {
  return (
    <dl className="grid grid-cols-2 gap-2">
      {Object.entries(columns).map(([k, label]) => (
        <div key={k}>
          <dt className="text-xs">{label}</dt>
          <dd>{display(row, k)}</dd>
        </div>
      ))}
    </dl>
  );
}
function Chart({ title, data }) {
  const monthly = title.startsWith('Monthly'),
    days = title === 'Case Resolution Time';
  return (
    <Card className="min-w-0 p-4">
      <h2 className="text-card-title">{title}</h2>
      {!data.length ? (
        <p>No matching observations.</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={monthly ? 220 : Math.max(150, data.length * 30)}>
            {monthly ? (
              <LineChart data={data}>
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line type="linear" dataKey="value" name="Cases" stroke="var(--chart-1, currentColor)" />
              </LineChart>
            ) : (
              <BarChart data={data} layout="vertical">
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" name={days ? 'Calendar days' : 'Count'} fill="currentColor" className="text-primary" />
              </BarChart>
            )}
          </ResponsiveContainer>
          <details>
            <summary>Chart values</summary>
            {data.map((d) => (
              <p key={d.name}>
                {d.name} · {d.value}
              </p>
            ))}
          </details>
        </>
      )}
    </Card>
  );
}
export default function Analytics({ user }) {
  const [rows, setRows] = useState(null),
    [error, setError] = useState(''),
    [attempt, retry] = useState(0),
    [filters, setFilters] = useState({}),
    [detail, setDetail] = useState('');
  useEffect(() => {
    setRows(null);
    setError('');
    const controller = new AbortController();
    disciplinaryService
      .analytics(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setRows(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Unable to load the scoped disciplinary report.');
      });
    return () => controller.abort();
  }, [user, attempt]);
  if (error)
    return (
      <div role="alert">
        {error} <Button onClick={() => retry((n) => n + 1)}>Retry</Button>
      </div>
    );
  if (!rows) return <p role="status">Loading disciplinary report…</p>;
  const selected = filterCases(rows, filters),
    { metrics, charts } = summarize(selected);
  function set(k, v) {
    setFilters({ ...filters, [k]: v });
    setDetail('');
  }
  function download(excel) {
    try {
      const current = selected;
      const blob = new Blob([exportContent(current, excel)], { type: excel ? 'application/xml' : 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob),
        a = document.createElement('a');
      a.href = url;
      a.download = 'Disciplinary-report.' + (excel ? 'xml' : 'csv');
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('Unable to export the authorised report.');
    }
  }
  return (
    <div className="space-y-5">
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        {['from', 'to'].map((k) => (
          <label key={k}>
            Submission date {k}
            <Input type="date" value={filters[k] || ''} onChange={(e) => set(k, e.target.value)} />
          </label>
        ))}
        {Object.entries(dimensions).map(([k, label]) => (
          <label key={k}>
            {label}
            <select
              className="block w-full rounded-md border bg-background p-2"
              value={filters[k] || ''}
              onChange={(e) => set(k, e.target.value)}
            >
              <option value="">All</option>
              {[...new Set(rows.flatMap((r) => r[k]))].sort().map((v) => (
                <option key={v} value={v}>
                  {k === 'status' ? getStatusLabel(v) : v}
                </option>
              ))}
            </select>
          </label>
        ))}
        <Button
          variant="outline"
          onClick={() => {
            setFilters({});
            setDetail('');
          }}
        >
          Clear filters
        </Button>
      </Card>
      {filters.from > filters.to && <p role="alert">The end date must be on or after the start date.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map(([label, value, hint]) => (
          <StatCard key={label} label={label} value={value} hint={hint} />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => download(false)}>
          Export CSV
        </Button>
        <Button variant="outline" onClick={() => download(true)}>
          Export Excel
        </Button>
        <Button variant="outline" onClick={() => window.print()}>
          Print report
        </Button>
      </div>
      {!selected.length ? (
        <p role="status">No cases match the selected filters within your reporting scope.</p>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {charts.map(([title, data]) => (
              <Chart key={title} title={title} data={data} />
            ))}
          </div>
          <Card className="p-4">
            <h2 className="text-section-title">Detailed case report</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  {Object.values(columns).map((label) => (
                    <TableHead key={label}>{label}</TableHead>
                  ))}
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selected.map((r) => (
                  <TableRow key={r.reference}>
                    {Object.keys(columns).map((k) => (
                      <TableCell key={k}>{display(r, k)}</TableCell>
                    ))}
                    <TableCell>
                      {r.manage ? (
                        <Link className="underline" to={routes.manage + '?case=' + encodeURIComponent(r.reference)}>
                          View case
                        </Link>
                      ) : (
                        <Button variant="outline" onClick={() => setDetail(r.reference)}>
                          View case summary
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {selected.some((r) => r.reference === detail) && <Facts row={selected.find((r) => r.reference === detail)} />}
          </Card>
        </>
      )}
      {createPortal(
        <article className="disciplinary-analytics-print hidden">
          <style>
            {
              '@media print {body > :not(.disciplinary-analytics-print){display:none!important}.disciplinary-analytics-print{display:block!important}.disciplinary-analytics-print section{break-inside:avoid;margin-bottom:1em}}'
            }
          </style>
          <h1>Disciplinary Reports and Analytics</h1>
          <p>
            {Object.entries(filters)
              .filter(([, v]) => v)
              .map(([k, v]) => (dimensions[k] || 'Submission date ' + k) + ' · ' + v)
              .join(' | ') || 'All cases within authorised scope'}
          </p>
          {metrics.map(([label, value, hint]) => (
            <p key={label}>
              <strong>
                {label} · {value}
              </strong>{' '}
              — {hint}
            </p>
          ))}
          {charts.map(([title, data]) => (
            <section key={title}>
              <h2>{title}</h2>
              <p>{data.map((d) => d.name + ' · ' + d.value).join(' | ') || 'No matching observations.'}</p>
            </section>
          ))}
          {selected.map((r) => (
            <section key={r.reference}>
              <h2>{r.reference}</h2>
              <Facts row={r} />
            </section>
          ))}
        </article>,
        document.body,
      )}
    </div>
  );
}
