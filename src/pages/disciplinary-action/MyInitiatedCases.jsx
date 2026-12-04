import { useEffect, useState } from 'react';
import { disciplinaryService } from '@/api';
import { Link } from 'react-router';
import {
  ConfirmDialog,
  DataPanel,
  RowActions,
  StatCard,
  StatusBadge,
  TablePagination,
  getStatusLabel,
} from '@/components/system';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableHead, TableCell, TableRow } from '@/components/ui/table';
import { DISCIPLINARY_ROUTES } from './disciplinary-action.routes';
import { useNavigate } from 'react-router';

const columns = {
  reference: 'Case Reference',
  employeeName: 'Employee Name',
  employeeId: 'Employee ID',
  department: 'Department',
  title: 'Incident Title',
  category: 'Misconduct Category',
  severity: 'Severity',
  initiated: 'Date Initiated',
  dateSubmitted: 'Date Submitted',
  status: 'Current Status',
  updated: 'Last Updated',
};
const groups = ['Draft Cases', 'Submitted Cases', 'Cases in Progress', 'Concluded Cases'];
function group(status) {
  if (status === 'DRAFT') return groups[0];
  if (status === 'SUBMITTED') return groups[1];
  return ['CLOSED', 'APPROVED', 'DECLINED'].includes(status) ? groups[3] : groups[2];
}
function present(c) {
  return {
    ...c,
    reference: c.reference || c.case_reference,
    employeeName: c.employeeName || [c.employee_snapshot?.first_name, c.employee_snapshot?.last_name].filter(Boolean).join(' '),
    employeeId: c.employeeId || c.employee_id,
    department: c.department || c.initiating_department_snapshot,
    title: c.title || c.incident_title,
    category: c.category || c.misconduct_category,
    severity: c.severity || c.preliminary_severity,
    initiated: c.initiated || c.created_at?.slice(0, 10),
    dateSubmitted: c.dateSubmitted || c.submitted_at?.slice(0, 10),
    updated: c.updated || c.updated_at?.slice(0, 10) || c.submitted_at?.slice(0, 10),
  };
}
function Fields({ source, keys }) {
  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      {Object.entries(keys).map(([key, label]) => (
        <div key={key}>
          <dt className="text-label text-muted-foreground">{label}</dt>
          <dd className="whitespace-pre-wrap break-words">{source?.[key] || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
const labels = (names) => Object.fromEntries(names.map((name) => [name, name]));
function Detail({ record: c, mode, close, canViewOutcome }) {
  const form = c.form;
  return (
    <Dialog open onOpenChange={close}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-auto">
        <DialogTitle>
          {mode} · {c.reference}
        </DialogTitle>
        <DialogDescription>Initiator view</DialogDescription>
        {mode !== 'Track Status' && mode !== 'View Permitted Case Timeline' && (
          <>
            <h3>Original submission</h3>
            <Fields
              source={c}
              keys={{ initiatedBy: 'Initiated by', initiated: 'Date initiated', dateSubmitted: 'Date submitted' }}
            />
            <h3>Employee information</h3>
            <Fields
              source={c}
              keys={{
                employeeName: 'Employee',
                employeeId: 'Employee ID',
                department: 'Department',
                branch: 'Branch',
                designation: 'Designation',
              }}
            />
            <h3>Incident information</h3>
            <Fields
              source={c}
              keys={{ title: 'Incident title', category: 'Misconduct category', severity: 'Preliminary severity' }}
            />
            {form && (
              <Fields
                source={form}
                keys={labels([
                  'subcategory',
                  'Incident Date',
                  'Incident Time',
                  'Incident Location',
                  'Date Incident Was Discovered',
                  'Detailed Incident Description',
                  'financial',
                  'Estimated Financial Loss',
                  'Potential Financial Exposure',
                  'Currency',
                  'Additional Financial Information',
                  'Relevant email content',
                ])}
              />
            )}
            {form?.policies?.map((p) => (
              <Fields
                key={p.id}
                source={p}
                keys={labels([
                  'Relevant Policy Name',
                  'Policy Reference Number',
                  'Policy Clause or Section',
                  'Description of Alleged Policy Violation',
                ])}
              />
            ))}
            {form?.witnesses?.map((w) => (
              <Fields
                key={w.id}
                source={w}
                keys={labels(['Witness Name', 'Department', 'Designation', 'Witness Statement or Summary'])}
              />
            ))}
            <h3>Original attachments</h3>
            {form?.attachments?.length ? (
              form.attachments.map((a) => (
                <Fields
                  key={a.id}
                  source={a}
                  keys={{
                    name: 'File name',
                    type: 'Type',
                    bytes: 'Bytes',
                    'Evidence Category': 'Evidence category',
                    'Evidence Description': 'Description',
                  }}
                />
              ))
            ) : (
              <p>No attachment details recorded.</p>
            )}
            {group(c.status) === groups[3] && (
              <p>Outcome: {canViewOutcome && c.outcome ? c.outcome : 'No outcome available to this account.'}</p>
            )}
          </>
        )}
        <h3>Submission history</h3>
        <ul>
          {(c.history || [{ label: c.dateSubmitted ? 'Submitted' : 'Draft created', date: c.dateSubmitted || c.initiated }]).map(
            (h, i) => (
              <li key={i}>
                {h.label} · {h.date}
              </li>
            ),
          )}
        </ul>
        <h3>Permitted workflow timeline</h3>
        <ol>
          {c.dateSubmitted && <li>{c.dateSubmitted} · Submitted</li>}
          <li>
            Current stage · <StatusBadge status={c.status} />
          </li>
        </ol>
      </DialogContent>
    </Dialog>
  );
}
export default function MyInitiatedCases({ user }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [revision, reload] = useState(0);
  const [filters, setFilters] = useState({}),
    [page, setPage] = useState(1),
    [action, setAction] = useState(null),
    [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    disciplinaryService.list({ page: 1, rows: 100 }).then((result) => {
      if (active) { setData((result?.data || []).map(present)); setError(''); }
    }).catch(() => active && setError('Unable to load your initiated cases.'));
    return () => { active = false; };
  }, [revision]);
  const all = data || [];
  const filtered = all
    .filter(
      (c) =>
        ['reference', 'employeeName'].every((k) =>
          (c[k] || '').toLowerCase().includes((filters[k] || '').trim().toLowerCase()),
        ) &&
        ['status', 'severity', 'department', 'category'].every((k) => !filters[k] || c[k] === filters[k]) &&
        (!filters.from || c.initiated >= filters.from) &&
        (!filters.to || c.initiated <= filters.to),
    )
    .sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / 10)));
  function filter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }
  const draftPath = (id) => DISCIPLINARY_ROUTES.initiate + '?draft=' + encodeURIComponent(id);
  function actions(c) {
    const names =
      c.status === 'DRAFT'
        ? ['View', 'Edit', 'Submit', 'Delete Draft']
        : c.status === 'SUBMITTED'
          ? ['View Case', 'View Permitted Case Timeline']
          : group(c.status) === groups[3]
            ? ['View Case Summary']
            : ['View Case', 'Track Status'];
    return names.map((name) => ({
      label: name,
      destructive: name === 'Delete Draft',
      onSelect: () => (name === 'Edit' ? navigate(draftPath(c.id)) : setAction({ name, c })),
    }));
  }
  const confirming = ['Submit', 'Delete Draft'].includes(action?.name);
  function confirm() {
    if (action.name !== 'Submit') { setNotice('Draft deletion is not available through the backend yet.'); setAction(null); return; }
    disciplinaryService.submit(action.c.id)
      .then(() => setNotice('Case submitted.'))
      .catch((err) => setNotice(err?.message || 'Unable to submit case.'))
      .finally(() => { setAction(null); reload((x) => x + 1); });
  }
  return (
    <div className="space-y-5">
      {data && !error && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {groups.map((g) => (
            <StatCard key={g} label={g} value={filtered.filter((c) => group(c.status) === g).length} />
          ))}
        </div>
      )}
      <div className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        {['reference', 'employeeName', 'department', 'category', 'severity', 'status', 'from', 'to'].map((k) => (
          <label className="grid gap-1 text-label" key={k}>
            {columns[k] || (k === 'from' ? 'Initiated from' : 'Initiated through')}
            {['reference', 'employeeName', 'from', 'to'].includes(k) ? (
              <Input
                type={['from', 'to'].includes(k) ? 'date' : 'search'}
                value={filters[k] || ''}
                onChange={(e) => filter(k, e.target.value)}
              />
            ) : (
              <select
                className="rounded-md border bg-card p-2"
                value={filters[k] || ''}
                onChange={(e) => filter(k, e.target.value)}
              >
                <option value="">All</option>
                {[...new Set(all.map((c) => c[k]).filter(Boolean))].sort().map((v) => (
                  <option key={v} value={v}>
                    {k === 'status' ? getStatusLabel(v) : v}
                  </option>
                ))}
              </select>
            )}
          </label>
        ))}
        <Button
          variant="secondary"
          onClick={() => {
            setFilters({});
            setPage(1);
          }}
        >
          Clear filters
        </Button>
      </div>
      {notice && <p role="status">{notice}</p>}
      <DataPanel
        title="Initiated cases"
        count={filtered.length}
        loading={!data && !error}
        error={error}
        onRetry={() => reload((x) => x + 1)}
        isEmpty={!filtered.length}
        empty={{
          title: 'No matching cases',
          description: 'Cases you initiate appear here. Clear the filters to see your full list.',
          action: <Link to={DISCIPLINARY_ROUTES.initiate}>Initiate a case</Link>,
        }}
        footer={<TablePagination page={current} pageSize={10} total={filtered.length} onPageChange={setPage} />}
      >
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
            {filtered.slice((current - 1) * 10, current * 10).map((c) => (
              <TableRow key={c.id}>
                {Object.keys(columns).map((k) => (
                  <TableCell key={k}>{k === 'status' ? <StatusBadge status={c.status} /> : c[k] || '—'}</TableCell>
                ))}
                <TableCell>
                  <RowActions ariaLabel={'Actions for ' + c.reference} items={actions(c)} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataPanel>
      {confirming ? (
        <ConfirmDialog
          open
          onOpenChange={() => setAction(null)}
          title={action.name + '?'}
          description={
            action.name === 'Submit'
              ? 'Send this case to the HR Officer and lock the submission.'
              : 'Permanently remove this draft from this session.'
          }
          confirmLabel={action.name}
          destructive={action.name === 'Delete Draft'}
          onConfirm={confirm}
        />
      ) : (
        action && (
          <Detail
            record={action.c}
            mode={action.name}
            close={() => setAction(null)}
            canViewOutcome={user.permissions?.includes('VIEW_DISCIPLINARY_OUTCOME')}
          />
        )
      )}
    </div>
  );
}
