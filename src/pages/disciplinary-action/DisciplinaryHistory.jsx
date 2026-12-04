import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, StatusBadge, formatDate } from '@/components/system';
import { Table, TableHead, TableHeader, TableRow, TableBody, TableCell } from '@/components/ui/table';
import { ReportDocument } from './CommitteeReport';
import { disciplinaryService } from '@/api/disciplinary.service';
import { categories, resolved, today, implementationStatuses } from './implementation';

const displayDate = (value) => (value && value !== '—' ? formatDate(value) : '—');
const headers = [
  'Case Reference',
  'Employee Name',
  'Employee ID',
  'Department',
  'Misconduct Category',
  'Approved Finding Outcome',
  'Approved DC Decision',
  'Decision Description',
  'Approval Date',
  'Approved By',
  'Effective Date',
  'Implementation Status',
  'Case Status',
  'Action',
];
const fieldClass = 'block w-full rounded-md border bg-background p-2';

function Progress({ row, save }) {
  const { action } = row;
  const [form, setForm] = useState({
    ...action,
    target: row.target || '',
    status: 'In Progress',
    responsible: action.responsible || row.c.assignedHrOfficer,
    actual: action.actual || '',
    comments: action.comments || '',
    authority: action.authority || '',
  });
  const [files, setFiles] = useState([]),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const change = (key, value) => setForm({ ...form, [key]: value });
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        try {
          await save({ ...form, files });
        } catch (err) {
          setError(err.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Responsible Officer or Department
        <Input readOnly value={form.responsible} />
      </label>
      <label>
        Implementation Status
        <select className={fieldClass} value={form.status} onChange={(e) => change('status', e.target.value)}>
          {implementationStatuses
            .filter((s) => !['Not Started', 'Overdue'].includes(s))
            .map((s) => (
              <option key={s}>{s}</option>
            ))}
        </select>
      </label>
      <label>
        Target Implementation Date
        <Input type="date" required value={form.target} onChange={(e) => change('target', e.target.value)} />
      </label>
      <label>
        Actual Implementation Date
        <Input
          type="date"
          required={form.status === 'Implemented'}
          max={today()}
          value={form.actual}
          onChange={(e) => change('actual', e.target.value)}
        />
      </label>
      <label>
        Implementation Comments
        <Textarea value={form.comments} onChange={(e) => change('comments', e.target.value)} />
      </label>
      <label>
        Supporting Evidence
        <Input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files))} />
        <small>Private evidence · 50 MiB per file</small>
      </label>
      {['Not Applicable', 'Cancelled Through Authorised Process'].includes(form.status) && (
        <label>
          Authorisation reference
          <Input required value={form.authority} onChange={(e) => change('authority', e.target.value)} />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="col-span-full">
        <Button disabled={busy}>{busy ? 'Saving…' : 'Save implementation progress'}</Button>
      </div>
    </form>
  );
}

function Detail({ row, user, back, refresh }) {
  const { c } = row;
  const [modal, setModal] = useState(false),
    [date, setDate] = useState(today),
    [comments, setComments] = useState(''),
    [message, setMessage] = useState('');
  const writable = row.writable && row.final && ['APPROVED', 'PENDING_IMPLEMENTATION'].includes(c.status);
  const [report, setReport] = useState(null),
    [loading, setLoading] = useState(false);
  async function loadReport() {
    setLoading(true);
    try {
      const result = await disciplinaryService.workspace(c.id);
      const version = result.versions.find((v) => v.id === row.versionId);
      if (!version) throw Error('Report version unavailable.');
      setReport({
        reference: c.reference,
        version: version.version,
        status: version.report_status,
        createdAt: row.reviewDate,
        sections: Object.entries(version.snapshot_json).map(([title, data]) => ({ title, data, populated: data != null })),
      });
    } catch (err) {
      setMessage(err.message || 'Unable to load report.');
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="space-y-4">
      <Button variant="outline" onClick={back}>
        Back to history
      </Button>
      <Card className="space-y-2 p-5">
        <h2 className="text-section-title">
          {c.reference} · {c.employeeName}
        </h2>
        <p>
          {row.category} · {row.decision}
        </p>
        <p>{row.description}</p>
        <StatusBadge status={c.status} />
      </Card>
      {report ? (
        <ReportDocument report={report} />
      ) : (
        <Button variant="outline" disabled={loading} onClick={loadReport}>
          View read-only report · Version {row.version}
        </Button>
      )}
      {row.applicable && (
        <Card className="space-y-3 p-5">
          <h2 className="text-section-title">Sanction implementation</h2>
          <p>
            {row.decision} · {row.status}
          </p>
          <dl className="grid gap-2 sm:grid-cols-2">
            {Object.entries({
              'Responsible officer or department': row.action.responsible,
              'Target date': displayDate(row.target),
              'Actual date': displayDate(row.action.actual),
              'Implementation comments': row.action.comments,
              'Authorisation reference': row.action.authority,
              'Supporting evidence': row.action.evidence?.map((f) => f.name).join(', '),
            })
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="text-label">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
          {writable && !resolved(row.status) && (
            <Progress
              key={c.updatedAt}
              row={row}
              save={async (input) => {
                for (const file of input.files)
                  await disciplinaryService.uploadEvidence(c.id, file, {
                    evidenceCategory: 'Implementation',
                    description: row.decision,
                  });
                await disciplinaryService.implement(c.id, row.id, {
                  status: input.status.toUpperCase().replaceAll(' ', '_'),
                  target: input.target,
                  actual: input.actual || undefined,
                  comment: input.comments || undefined,
                  authority: input.authority || undefined,
                  recordVersion: row.recordVersion,
                });
                setMessage('Implementation progress saved.');
                refresh();
              }}
            />
          )}
        </Card>
      )}
      {c.closure ? (
        <Card className="p-5">
          <h2 className="text-section-title">Case closure</h2>
          <p>
            {displayDate(c.closure.date)} · {c.closure.officer}
          </p>
          <p>{c.closure.comments}</p>
        </Card>
      ) : (
        writable && (
          <div>
            <Button disabled={!row.closable} onClick={() => setModal(true)}>
              Close case
            </Button>
            {!row.closable && (
              <p className="text-sm text-muted-foreground">
                Closure requires completion or formal resolution of every applicable action.
              </p>
            )}
          </div>
        )
      )}
      <p role="status">{message}</p>
      <ConfirmDialog
        open={modal}
        onOpenChange={setModal}
        title="Close this disciplinary case?"
        confirmLabel="Close case"
        onConfirm={async () => {
          try {
            await disciplinaryService.close(c.id, date, comments);
            setModal(false);
            setMessage('Case closed.');
            refresh();
          } catch (err) {
            setMessage(err.message);
          }
        }}
      >
        <label>
          Closure date
          <Input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Closure comments
          <Textarea value={comments} onChange={(e) => setComments(e.target.value)} />
        </label>
        <p>Closing officer · {[user.firstName, user.lastName].filter(Boolean).join(' ') || user.email}</p>
        <p role="alert">{message}</p>
      </ConfirmDialog>
    </div>
  );
}

export default function DisciplinaryHistory({ user }) {
  const [params, setParams] = useSearchParams(),
    [attempt, refresh] = useState(0);
  const [filter, setFilter] = useState({
    search: '',
    employee: '',
    department: '',
    branch: '',
    decision: '',
    status: '',
    from: '',
    to: '',
    category: categories[0],
  });
  const [records, setRecords] = useState(null),
    [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setRecords(null);
    setError('');
    disciplinaryService
      .outcomes(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const mapped = data.map((r) => {
          const type = ['SANCTION', 'EXONERATED', 'DECLINED', 'REFERRAL'].indexOf(r.outcome_type);
          const status =
            implementationStatuses.find((s) => s.toUpperCase().replaceAll(' ', '_') === r.implementation_status) ||
            'Not Applicable';
          return {
            key: r.id ? String(r.id) : r.outcome_type + '-' + r.version_id + '-' + (r.decision_id || 0),
            id: r.id,
            recordVersion: r.record_version,
            versionId: r.version_id,
            version: r.version,
            writable: Boolean(r.writable),
            category: categories[type],
            decision: r.decision_name,
            description: r.custom_others_description || r.decision_description,
            reviewDate: r.approval_date,
            reviewer: r.reviewer,
            finding: r.finding_outcome,
            effective: r.effective_date,
            target: r.target_date,
            status,
            final: type === 0 || type === 1,
            applicable: type === 0 && status !== 'Not Applicable',
            action: {
              responsible: 'Assigned HR Officer',
              actual: r.actual_date,
              comments: r.comments,
              authority: r.resolution_reference,
            },
            c: {
              id: r.case_id,
              reference: r.case_reference,
              employeeName: r.employee,
              employeeId: r.staff_id,
              department: r.department,
              category: r.misconduct_category,
              branch: r.branch_snapshot,
              status: r.status,
              closure: r.closed_at ? { date: r.closed_at, comments: r.closure_comments } : null,
            },
          };
        });
        setRecords(
          mapped.map((r) => ({
            ...r,
            closable: mapped
              .filter((other) => other.c.id === r.c.id && other.applicable)
              .every((other) => resolved(other.status)),
          })),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Unable to load disciplinary history.');
      });
    return () => controller.abort();
  }, [user, attempt]);
  if (error)
    return (
      <p role="alert">
        {error} <Button onClick={() => refresh((n) => n + 1)}>Retry</Button>
      </p>
    );
  if (!records) return <p role="status">Loading disciplinary history…</p>;
  const update = (key, value) => setFilter({ ...filter, [key]: value });
  if (params.has('case')) {
    const row = records.find((r) => r.c.reference === params.get('case') && r.key === params.get('record'));
    return row ? (
      <Detail
        key={row.c.reference + row.key}
        row={row}
        user={user}
        back={() => setParams({})}
        refresh={() => refresh((n) => n + 1)}
      />
    ) : (
      <div>
        <p>Record unavailable in your history scope.</p>
        <Button onClick={() => setParams({})}>Back to history</Button>
      </div>
    );
  }
  const options = {
    employee: (r) => r.c.employeeName + ' · ' + r.c.employeeId,
    department: (r) => r.c.department,
    branch: (r) => r.c.branch,
    decision: (r) => r.decision,
    status: (r) => r.status,
  };
  const visible = records.filter((r) => {
    const day = r.reviewDate?.slice(0, 10);
    return (
      r.category === filter.category &&
      Object.entries(options).every(([k, select]) => !filter[k] || select(r) === filter[k]) &&
      (!filter.from || day >= filter.from) &&
      (!filter.to || day <= filter.to) &&
      [r.c.reference, r.c.employeeName, r.c.employeeId, r.c.category, r.description, r.decision]
        .join(' ')
        .toLowerCase()
        .includes(filter.search.trim().toLowerCase())
    );
  });
  const approved = filter.category !== categories[2],
    final = approved && filter.category !== categories[3];
  return (
    <Card className="space-y-4 p-5">
      <label className="font-medium">
        History category
        <select className={fieldClass} value={filter.category} onChange={(e) => update('category', e.target.value)}>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>
          Search history
          <Input
            value={filter.search}
            onChange={(e) => update('search', e.target.value)}
            placeholder="Case, employee or decision"
          />
        </label>
        {Object.entries(options).map(([key, select]) => (
          <label key={key}>
            {key === 'status' ? 'Implementation status' : key[0].toUpperCase() + key.slice(1)}
            <select className={fieldClass} value={filter[key]} onChange={(e) => update(key, e.target.value)}>
              <option value="">All</option>
              {[...new Set(records.map(select))].sort().map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        {['from', 'to'].map((k) => (
          <label key={k}>
            Review date {k}
            <Input type="date" value={filter[k]} onChange={(e) => update(k, e.target.value)} />
          </label>
        ))}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            {headers.map((h, i) => (
              <TableHead key={h}>
                {!approved && i === 8
                  ? 'Decline Date'
                  : !approved && i === 9
                    ? 'Declined By'
                    : !final && i === 5
                      ? 'Reported Finding Outcome'
                      : !final && i === 6
                        ? 'Recommended DC Decision'
                        : h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((r) => (
            <TableRow key={r.c.reference + r.key}>
              {[
                r.c.reference,
                r.c.employeeName,
                r.c.employeeId,
                r.c.department,
                r.c.category,
                r.finding,
                r.decision,
                r.description,
                displayDate(r.reviewDate),
                r.reviewer,
                displayDate(r.effective),
                r.status,
              ].map((v, i) => (
                <TableCell key={headers[i]}>{v || '—'}</TableCell>
              ))}
              <TableCell>
                <StatusBadge status={r.c.status} />
              </TableCell>
              <TableCell>
                <Button variant="outline" onClick={() => setParams({ case: r.c.reference, record: r.key })}>
                  View record
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!visible.length && <p>No matching records in this category.</p>}
    </Card>
  );
}
