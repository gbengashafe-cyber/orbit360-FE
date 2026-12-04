import {historyRows} from './implementation';
import ReturnedReports from './ReturnedReports';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { DISCIPLINARY_ROUTES } from './disciplinary-action.routes';
import { InvestigationReport } from './Investigation';
import { DecisionsTable } from './CommitteeDecisions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { Table, TableHead, TableHeader, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  ConfirmDialog,
  DataPanel,
  StatCard,
  StatusBadge,
  TablePagination,
  formatDate,
  formatDateTime,
  getStatusLabel,
} from '@/components/system';
import { allowedActions, applyCaseAction, officers, timeline } from './disciplinary-action.mock';
import { disciplinaryService } from '@/api/disciplinary.service';

const stages = {
  SUBMITTED: 'New Cases',
  UNASSIGNED: 'Unassigned Cases',
  UNDER_REVIEW: 'Under Review',
  UNDER_INVESTIGATION: 'Under Investigation',
  DC_SCHEDULED: 'DC Scheduled',
  REPORT_IN_DRAFT: 'Report in Draft',
  PENDING_APPROVAL: 'Pending Approval',
  RESUBMITTED: 'Resubmitted',
  RETURNED_FOR_EDIT: 'Returned for Edit',
  APPROVED: 'Approved',
  CLOSED: 'Closed',
  PENDING_IMPLEMENTATION:'Pending Implementation',
  DECLINED:'Declined',
};
const columns = {
  reference: 'Case Reference',
  employeeName: 'Employee Name',
  employeeId: 'Employee ID',
  department: 'Department',
  category: 'Misconduct Category',
  severity: 'Preliminary Severity',
  origin: 'Initiating Department',
  dateSubmitted: 'Date Submitted',
  assignedHrOfficer: 'Assigned HR Officer',
  days: 'Days Open',
  status: 'Status',
};
const tabNames = [
  'Case Overview',
  'Original Allegations',
  'Supporting Evidence',
  'Witness Information',
  'Investigation and Findings',
  'DC Hearing',
  'DC Decisions',
  'Approval History',
  'Case Timeline',
  'Internal HR Notes',
];
const supportsFile = ['Add Supplementary Evidence', 'Add Internal HR Note'];
const needsText = [
  'Schedule DC Hearing',
  'Request Additional Information',
  'Record Investigation Findings',
  'Record DC Decisions',
  'Add Investigation Note',
  'Add Internal HR Note',
];
function Fields({ entries }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {Object.entries(entries)
        .filter(([k, v]) => k !== 'id' && v != null && typeof v !== 'object')
        .map(([k, v]) => (
          <div key={k}>
            <dt className="text-label text-muted-foreground">{k}</dt>
            <dd className="whitespace-pre-wrap break-words">{String(v) || '—'}</dd>
          </div>
        ))}
    </dl>
  );
}
function Events({ items }) {
  return items.length ? (
    <ol className="space-y-3">
      {items.map((e, i) => (
        <li className="border-l pl-3" key={i}>
          <strong>{e.label}</strong>
          <p>
            {formatDateTime(e.date)} {e.author && ' · ' + e.author}
          </p>
          <p className="whitespace-pre-wrap">{e.description}</p>
          {e.hearingSnapshot && <details>
            <summary>Hearing record at this point</summary>
            <Fields entries={e.hearingSnapshot}/>
            {e.hearingSnapshot.members?.map(m => <p key={m.employeeId}>{m.employeeName} · {m.role}</p>)}
            {e.hearingSnapshot.notice && <Fields entries={e.hearingSnapshot.notice}/>}
            {e.hearingSnapshot.attachments?.map((a,index) => <p key={index}>{a.name} · {a.size} bytes</p>)}
          </details>}
          {e.attachment && (
            <p>
              {e.attachment.name} · {e.attachment.size.toLocaleString()} bytes
            </p>
          )}
        </li>
      ))}
    </ol>
  ) : (
    <p>No entries recorded.</p>
  );
}
function Workspace({ c, user, role, back, changed }) {
  const navigate = useNavigate();

  const [tab, setTab] = useState(location.pathname===DISCIPLINARY_ROUTES.decisions?'DC Decisions':tabNames[0]),
    [action, setAction] = useState(''),
    [input, setInput] = useState({}),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const form = c.form || {},
    events = timeline(c),
    actions = allowedActions(c, user, role);
  function begin(value) {
    if (value==='Submit Report for Approval' || (value==='Preview Completed Report' && role==='hr-officer' && (c.submittedReports?.length || c.dcDecisions?.ready))) {
      navigate(DISCIPLINARY_ROUTES.reportReview+'?case='+encodeURIComponent(c.reference));
      return;
    }
    if(value==='Record DC Decisions'){
      navigate(DISCIPLINARY_ROUTES.decisions+'?case='+encodeURIComponent(c.reference));
      return;
    }
    if(value==='Record Investigation Findings'){
      navigate(DISCIPLINARY_ROUTES.investigation+'?case='+encodeURIComponent(c.reference));
      return;
    }
    if (['Schedule DC Hearing','Complete DC Hearing'].includes(value)) {
      navigate(DISCIPLINARY_ROUTES.hearing+'?case='+encodeURIComponent(c.reference));
      return;
    }
    setAction(value);
    setInput({});
    setError('');
  }
  function save() {
    try {
      applyCaseAction(user, role, c.id, action, input);
      setAction('');
      setMessage('Case updated.');
      changed();
    } catch (e) {
      setError(e.message);
    }
  }
  const findings = events.filter((e) => /findings recorded|Investigation note|information requested/i.test(e.label));
  const evidence = events.filter((e) => e.label === 'Evidence added');
  const approvals = events.filter((e) => /Report (submitted|returned|resubmitted|approved|declined)/i.test(e.label));
  const overview = {
    'Case reference': c.reference,
    Employee: c.employeeName,
    'Staff ID': c.employeeId,
    Department: c.department,
    'HR officer': c.assignedHrOfficer || 'Unassigned',
    'Date submitted': formatDate(c.dateSubmitted),
  };
  const report = (
    <div className="space-y-4">
      <Fields
        entries={{
          ...overview,
          'Incident title': form['Incident Title'],
          Allegation: form['Detailed Incident Description'],
          Findings: c.findings || 'No findings recorded',
          Decision: c.decision || c.outcome || 'No decision recorded',
          'Hearing venue': c.venue,
        }}
      />
      <h3>Investigation record</h3>
      {c.dcDecisions && role==='hr-officer' && <DecisionsTable rows={c.dcDecisions.rows}/>}
      <Events items={findings} />
      {c.investigation && (role==='hr-officer'||['PENDING_HR_APPROVAL','RESUBMITTED'].includes(c.status)) && <InvestigationReport c={c} user={user} role={role} readOnly/>}
    </div>
  );
  const content = [
    <Fields key="overview" entries={overview} />,
    <>
      <Fields entries={form} />
      {form.policies?.map((p) => (
        <Fields key={p.id} entries={p} />
      ))}
    </>,
    <>
      <h3>Original attachments</h3>
      {form.attachments?.length ? (
        form.attachments.map((a) => <Fields key={a.id} entries={a} />)
      ) : (
        <p>No original attachments recorded.</p>
      )}
      <h3>Supplementary evidence</h3>
      <Events items={evidence} />
    </>,
    form.witnesses?.length ? form.witnesses.map((w) => <Fields key={w.id} entries={w} />) : <p>No witnesses recorded.</p>,
    <div key="investigation"><Events items={findings}/>{(role==='hr-officer'||(['PENDING_HR_APPROVAL','RESUBMITTED'].includes(c.status)&&c.investigation?.ready)) && <Button variant="link" onClick={()=>navigate(DISCIPLINARY_ROUTES.investigation+'?case='+encodeURIComponent(c.reference))}>Open investigation report</Button>}</div>,
    c.hearingDate ? (
      <Fields entries={{ Date: formatDate(c.hearingDate), Time: c.hearingTime, Venue: c.venue, Status: c.hearingStatus }} />
    ) : (
      <p>No hearing scheduled.</p>
    ),
    <p key="decision">{c.decision || c.outcome || 'No committee decision recorded.'}</p>,
    <Events key="approval" items={approvals} />,
    <Events key="timeline" items={events} />,
    <Events key="notes" items={events.filter((e) => e.label === 'Internal HR note added')} />,
  ];
  return (
    <section className="space-y-4">
      <Button variant="link" onClick={back}>
        Back to case list
      </Button>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-section-title">
          {c.reference} · {c.employeeName}
        </h2>
        <StatusBadge status={c.status} />
        {role === 'hr-manager' && <span>Read-only oversight</span>}
      </div>
      {historyRows(c).map(row=><Button key={row.key} variant="outline" onClick={()=>navigate(DISCIPLINARY_ROUTES.history+'?'+new URLSearchParams({case:c.reference,record:row.key}))}>{row.decision} · View history</Button>)}
      {role==='hr-officer' && c.reportNotifications?.at(-1)?.recipient===user.email.toLowerCase() && <p role="status">{c.reportNotifications.at(-1).message}</p>}
      {c.notification && role === 'hr-officer' && c.status === 'SUBMITTED' && <p>{c.notification}</p>}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex h-auto flex-wrap justify-start">
          {tabNames.map((t) => (
            <TabsTrigger key={t} value={t}>
              {t}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabNames.map((t, i) => (
          <TabsContent key={t} value={t}>
            <Card className="space-y-3 p-5">{content[i]}</Card>
          </TabsContent>
        ))}
      </Tabs>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button key={a} variant="secondary" onClick={() => begin(a)}>
            {a}
          </Button>
        ))}
        {['AWAITING_REPORT', 'PENDING_HR_APPROVAL', 'RESUBMITTED', 'RETURNED_FOR_EDIT', 'PENDING_IMPLEMENTATION', 'APPROVED', 'DECLINED', 'CLOSED'].includes(c.status) && (
          <Button variant="secondary" onClick={() => begin('Preview Completed Report')}>
            Preview Completed Report
          </Button>
        )}
      </div>
      <p role="status">{message}</p>
      <ConfirmDialog
        open={!!action}
        onOpenChange={() => setAction('')}
        title={action}
        confirmLabel={action === 'Preview Completed Report' ? 'Done' : 'Confirm'}
        onConfirm={action === 'Preview Completed Report' ? () => {setAction('');} : save}
      >
        <div className="max-h-[58vh] space-y-3 overflow-auto">
          {action === 'Preview Completed Report' ? (
            report
          ) : (
            <>
              {action === 'Assign HR Officer' && (
                <label>
                  HR Officer
                  <select
                    className="block w-full rounded-md border p-2"
                    value={input.officer || ''}
                    onChange={(e) => setInput({ ...input, officer: e.target.value })}
                  >
                    <option value="">Select an officer</option>
                    {Object.entries(officers).map(([email, name]) => (
                      <option key={email} value={email}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {action === 'Schedule DC Hearing' &&
                ['date', 'time'].map((type) => (
                  <label key={type}>
                    Hearing {type}
                    <Input type={type} onChange={(e) => setInput({ ...input, [type]: e.target.value })} />
                  </label>
                ))}
              {needsText.includes(action) && (
                <label>
                  {action === 'Schedule DC Hearing' ? 'Venue' : 'Description'}
                  <Textarea
                    value={input.description || ''}
                    onChange={(e) => setInput({ ...input, description: e.target.value })}
                  />
                </label>
              )}
              {supportsFile.includes(action) && (
                <label>
                  {action === 'Add Internal HR Note' ? 'Optional attachment' : 'Evidence file'} · local metadata, 50 MiB maximum
                  <Input
                    type="file"
                    onChange={(e) => {
                      const f = e.target.files[0];
                      setInput({ ...input, attachment: f && { name: f.name, type: f.type, size: f.size } });
                    }}
                  />
                </label>
              )}
              {!needsText.includes(action) && !supportsFile.includes(action) && action !== 'Assign HR Officer' && (
                <p>Apply this action to {c.reference}?</p>
              )}
              {error && (
                <p role="alert" className="text-status-danger">
                  {error}
                </p>
              )}
            </>
          )}
        </div>
      </ConfirmDialog>
    </section>
  );
}
export default function CaseManagement({ user, role }) {
  const [params, setParams] = useSearchParams(),
    [, refresh] = useState(0);
  const [liveCases, setLiveCases] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [revision, reload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setLoadError('');
    setLiveCases(null);
    disciplinaryService.list({ page: 1, rows: 100 }, { signal: controller.signal })
      .then(response => { if (!controller.signal.aborted) setLiveCases(response.data); })
      .catch(() => { if (!controller.signal.aborted) setLoadError('Unable to load the live disciplinary queue.'); });
    return () => controller.abort();
  }, [revision]);
  async function advance(id, status) {
    setBusy(true);
    setActionError('');
    try {
      await disciplinaryService.transition(id, status);
      reload(n => n + 1);
    } catch (error) {
      setActionError(error.response?.data?.message || 'Unable to update this case. Refresh and try again.');
    } finally {
      setBusy(false);
    }
  }
  const [search, setSearch] = useState(''),
    [stage, setStage] = useState(''),
    [department, setDepartment] = useState(''),
    [page, setPage] = useState(1),
    [sort, setSort] = useState(['dateSubmitted', -1]);
  if (loadError) return <p role="alert">{loadError} <Button onClick={() => reload(n => n + 1)}>Retry</Button></p>;
  if (!liveCases) return <p role="status">Loading the live case queue…</p>;
  let cases;
  try {
    cases = liveCases.map((record) => ({
      ...record,
      id: record.id,
      reference: record.case_reference,
      employeeName: [record.employee_snapshot?.first_name, record.employee_snapshot?.last_name].filter(Boolean).join(' '),
      employeeId: record.employee_snapshot?.staff_id || record.employee_id,
      department: record.initiating_department_snapshot || record.department_id,
      category: record.misconduct_category,
      dateSubmitted: record.submitted_at?.slice(0, 10),
      assignedHrOfficer: record.assigned_hr_officer_user_id,
      __live: true,
    }));
  } catch {
    return (
      <p role="alert">
        Unable to read the local case queue. <Button onClick={() => refresh((n) => n + 1)}>Retry</Button>
      </p>
    );
  }
  const ref = params.get('case');
  if (ref) {
    const c = cases.find((r) => r.reference === ref);
    if (c?.__live)
      return (
        <Card className="space-y-4 p-5">
          <Button variant="outline" onClick={() => setParams({})}>Back to case queue</Button>
          <h2 className="text-section-title">{c.reference}</h2>
          <StatusBadge status={c.status} label={getStatusLabel(c.status)} />
          <dl className="grid gap-3 sm:grid-cols-2">
            {Object.entries({
              'Employee Name': c.employeeName,
              'Employee ID': c.employeeId,
              Department: c.department,
              'Incident Title': c.incident_title,
              'Misconduct Category': c.category,
              'Preliminary Severity': c.preliminary_severity,
              'Date Submitted': c.dateSubmitted,
            }).map(([label, value]) => <div key={label}><dt className="text-label text-muted-foreground">{label}</dt><dd>{value || '—'}</dd></div>)}
          </dl>
          {role === 'hr-officer' && c.status === 'SUBMITTED' && (!c.assignedHrOfficer || c.assignedHrOfficer === user.id) &&
            <Button disabled={busy} onClick={() => advance(c.id, 'UNDER_REVIEW')}>Accept Case for Review</Button>}
          {role === 'hr-officer' && c.status === 'UNDER_REVIEW' && c.assignedHrOfficer === user.id &&
            <Button disabled={busy} onClick={() => advance(c.id, 'UNDER_INVESTIGATION')}>Begin Investigation</Button>}
          {actionError && <p role="alert">{actionError}</p>}
          <Link to={`${DISCIPLINARY_ROUTES.investigation}?case=${encodeURIComponent(c.reference)}`}>Open investigation workspace</Link>
        </Card>
      );
    return c ? (
      <Workspace key={c.id} c={c} user={user} role={role} changed={() => refresh((n) => n + 1)} back={() => setParams({})} />
    ) : (
      <p>
        Case unavailable in this scope. <Button onClick={() => setParams({})}>View queue</Button>
      </p>
    );
  }
  const rows = cases.map((c) => ({
    ...c,
    severity: c.preliminary_severity,
    origin:
      c.initiating_department_snapshot || c.actor?.department ||
      { 'internal-audit': 'Internal Audit', 'internal-control': 'Internal Control', 'hr-officer': 'Human Resources' }[
        c.initiatedByRole
      ],
    days: Math.max(
      0,
      Math.floor(((c.status === 'CLOSED' ? Date.parse(c.closed_at) : Date.now()) - Date.parse(c.dateSubmitted)) / 86400000),
    ),
  }));
  const matches = (c, s) => (s === 'UNASSIGNED' ? c.status === 'SUBMITTED' && !c.assignedHrOfficer : c.status === s);
  const visible = rows
    .filter(
      (c) =>
        (!stage || matches(c, stage)) &&
        (!department || c.department === department) &&
        Object.keys(columns).some((k) =>
          String(c[k] ?? '')
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
        ),
    )
    .sort((a, b) => sort[1] * String(a[sort[0]] ?? '').localeCompare(String(b[sort[0]] ?? ''), undefined, { numeric: true }));
  const current = Math.min(page, Math.max(1, Math.ceil(visible.length / 10)));
  function selectStage(value) {
    setStage(value);
    setPage(1);
  }
  return (
    <section className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {Object.entries(stages).map(([s, label]) => (
          <StatCard key={s} label={label} value={rows.filter((c) => matches(c, s)).length} />
        ))}
      </div>
      {role==='hr-officer' && <ReturnedReports cases={cases.filter(c=>c.status==='RETURNED_FOR_EDIT' && c.assignedHrOfficerEmail===user.email.toLowerCase())}/>}
      <div className="flex flex-wrap items-end gap-3">
        <label>
          Search cases
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Status
          <select className="block rounded-md border p-2" value={stage} onChange={(e) => selectStage(e.target.value)}>
            <option value="">All statuses</option>
            {Object.entries({ ...stages, DECLINED: 'Declined' }).map(([s, l]) => (
              <option key={s} value={s}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          Department
          <select
            className="block rounded-md border p-2"
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All departments</option>
            {[...new Set(rows.map((c) => c.department))].sort().map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
      </div>
      <DataPanel
        title="Case queue"
        count={visible.length}
        isEmpty={!visible.length}
        empty={{ title: 'No matching cases', description: 'Cases in your scope appear here.' }}
        footer={<TablePagination page={current} pageSize={10} total={visible.length} onPageChange={setPage} />}
      >
        <Table>
          <TableHeader>
            <TableRow>
              {Object.entries(columns).map(([k, l]) => (
                <TableHead key={k} aria-sort={sort[0] === k ? (sort[1] === 1 ? 'ascending' : 'descending') : 'none'}>
                  <button onClick={() => setSort([k, sort[0] === k ? -sort[1] : 1])}>
                    {l}
                    {sort[0] === k ? (sort[1] === 1 ? ' ↑' : ' ↓') : ''}
                  </button>
                </TableHead>
              ))}
              <TableHead>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.slice((current - 1) * 10, current * 10).map((c) => (
              <TableRow key={c.id}>
                {Object.keys(columns).map((k) => (
                  <TableCell key={k}>
                    {k === 'status' ? (
                      <StatusBadge status={c.status} label={getStatusLabel(c.status)} />
                    ) : k === 'dateSubmitted' ? (
                      formatDate(c[k])
                    ) : (
                      (c[k] ?? '—')
                    )}
                  </TableCell>
                ))}
                <TableCell>
                  <Button variant="link" onClick={() => setParams({ case: c.reference })}>
                    Open case
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataPanel>
    </section>
  );
}
