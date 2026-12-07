import {names} from './configuration';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { DataPanel, FormSection, StatusBadge, formatDate, formatDateTime } from '@/components/system';
import { disciplinaryService, employeeService } from '@/api';
import {
  canStartSession,

  hearingActions,
  hearingsOf,
  managementCases,
  mockEmployees,
  saveHearing,
} from './disciplinary-action.mock';

function HearingEditor({ c, session, user, role, onSave, onClose }) {
  const [f, set] = useState(() => ({
    type: 'Physical',
    members: [],
    attachments: [],
    response: 'You may respond to the allegations, give your account and present relevant evidence at the hearing.',
    allegations: c.form?.['Detailed Incident Description'] || c.form?.['Incident Title'] || '',
    ...session,
  }));
  const [search, setSearch] = useState(''),
    [employee, setEmployee] = useState(''),
    [memberRole, setMemberRole] = useState('Committee Member');
  const [preview, setPreview] = useState(false),
    [error, setError] = useState('');
  const change = (k, v) => {
    set((prev) => ({ ...prev, [k]: v }));
    setError('');
  };
  const status = session?.status || 'Draft',
    actions = hearingActions[status],
    terminal = !actions.length;
  const scheduleEditable = ['Draft', 'Scheduled', 'Rescheduled', 'Adjourned'].includes(status);
  const outcomeEditable = ['Scheduled', 'Rescheduled', 'In Progress'].includes(status);
  const options = mockEmployees.filter(
    (e, i, list) =>
      list.findIndex((p) => p.employeeId === e.employeeId) === i &&
      !f.members.some((m) => m.employeeId === e.employeeId) &&
      (e.employeeName + ' ' + e.department + ' ' + e.employeeId).toLowerCase().includes(search.toLowerCase()),
  );
  function field(k, label, type = 'text', choices, disabled = false) {
    const props = { value: f[k] || '', disabled, onChange: (e) => change(k, e.target.value) };
    return (
      <label className="grid gap-1 text-label">
        {label}
        {choices ? (
          <select className="rounded-md border bg-card p-2" {...props}>
            <option value="">Select…</option>
            {choices.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ) : type === 'long' ? (
          <Textarea {...props} />
        ) : (
          <Input type={type} {...props} />
        )}
      </label>
    );
  }
  function save(action) {
    try {
      const h = saveHearing(user, role, c.id, f, action);
      onSave(h, action);
    } catch (e) {
      setError(e.message);
    }
  }
  const draftNotice = {
    employee: c.employeeName,
    caseReference: c.reference,
    allegations: f.allegations,
    date: session?.date || f.date,
    time: session?.time || f.time,
    venue: session?.venue || f.venue,
    instructions: f.instructions,
    response: f.response,
    additional: f.noticeExtra,
  };
  const notice = f.notice || draftNotice;
  return (
    <Card className="space-y-6 p-5">
      <Button variant="link" onClick={onClose}>
        Back to hearings
      </Button>
      <h2 className="text-section-title">
        {session?.reference || 'New hearing session'} · {c.reference}
      </h2>
      <p>
        {c.employeeName} · {c.employeeId} · {c.department} · {c.branch}
      </p>
      <FormSection title="Hearing schedule">
        <fieldset disabled={!scheduleEditable} className="col-span-full grid gap-4 sm:grid-cols-2">
          {field('date', 'Hearing date', 'date')}
          {field('time', 'Hearing time', 'time')}
          {field('duration', 'Expected duration (minutes)', 'number')}
          {field('venue', 'Hearing venue')}
          {field('type', 'Hearing type', 'text', ['Physical', 'Virtual', 'Hybrid'])}
          {f.type !== 'Physical' && field('link', 'Virtual meeting link', 'url')}
          {field('purpose', 'Purpose of hearing', 'long')}
          {field('additional', 'Additional information', 'long')}
        </fieldset>
      </FormSection>
      <FormSection title="Committee members">
        {scheduleEditable && (
          <>
            <label>
              Search employee directory
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setEmployee('');
                }}
              />
            </label>
            <label>
              Employee
              <select
                className="block w-full rounded-md border p-2"
                value={employee}
                onChange={(e) => setEmployee(e.target.value)}
              >
                <option value="">Select employee</option>
                {options.map((e) => (
                  <option key={e.employeeId} value={e.employeeId}>
                    {e.employeeName} · {e.department}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Committee role
              <select
                className="block w-full rounded-md border p-2"
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value)}
              >
                {names('Committee Roles').map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <Button
              variant="secondary"
              disabled={!options.some((e) => e.employeeId === employee)}
              onClick={() => {
                const e = options.find((p) => p.employeeId === employee);
                change('members', [
                  ...f.members,
                  {
                    employeeId: e.employeeId,
                    employeeName: e.employeeName,
                    department: e.department,
                    designation: e.designation,
                    role: memberRole,
                  },
                ]);
                setEmployee('');
              }}
            >
              Add member
            </Button>
          </>
        )}
        <ul className="col-span-full divide-y">
          {f.members.map((m) => (
            <li className="flex flex-wrap items-center justify-between gap-2 py-2" key={m.employeeId}>
              {m.employeeName} · {m.designation} · {m.department} · {m.role}
              {scheduleEditable && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    change(
                      'members',
                      f.members.filter((p) => p.employeeId !== m.employeeId),
                    )
                  }
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
      </FormSection>
      <FormSection title="DC conveyance notice">
        {field('allegations', 'Summary of allegations', 'long', null, !!f.notice || terminal)}
        {field('instructions', 'Instructions to the employee', 'long', null, !!f.notice || terminal)}
        {field('response', 'Opportunity to respond and present evidence', 'long', null, !!f.notice || terminal)}
        {field('noticeExtra', 'Additional instructions', 'long', null, !!f.notice || terminal)}
        <Button variant="secondary" onClick={() => setPreview(!preview)}>
          {preview ? 'Hide preview' : 'Preview notice'}
        </Button>
        {preview && (
          <article className="col-span-full space-y-2 rounded-md border p-4">
            <h3>Disciplinary Committee conveyance notice</h3>
            <p>
              To {notice.employee} · Case {notice.caseReference}
            </p>
            <p>{notice.allegations}</p>
            <p>
              {formatDate(notice.date)} · {notice.time} · {notice.venue}
            </p>
            <p>{notice.instructions}</p>
            <p>{notice.response}</p>
            <p>{notice.additional}</p>
          </article>
        )}
        {f.notice && (
          <p>
            Issued {formatDateTime(f.notice.issued)} · {f.notice.delivery}
          </p>
        )}
        {['Scheduled', 'Rescheduled'].includes(status) &&
          (f.notice ? (
            <>
              {field('delivery', 'Delivery status', 'text', ['Delivered', 'Acknowledged', 'Delivery failed'])}
              <Button variant="secondary" onClick={() => save('Update Delivery')}>
                Record delivery status
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => save('Issue Notice')}>
              Simulate notice issuance
            </Button>
          ))}
      </FormSection>
      {status !== 'Draft' && (
        <FormSection title="Hearing outcome">
          <fieldset disabled={!outcomeEditable} className="col-span-full grid gap-4 sm:grid-cols-2">
            {field('actual', 'Actual hearing date', 'date')}
            {field('attendance', 'Attendance register', 'long')}
            {field('employeeAttendance', 'Employee attendance', 'text', ['Present', 'Absent', 'Represented'])}
            {field('committeeAttendance', 'Committee attendance', 'long')}
            {field('proceedings', 'Hearing proceedings', 'long')}
            {field('minutes', 'Hearing minutes', 'long')}
            {field('nextDate', 'Next hearing date (adjournment)', 'date')}
            <label>
              Supporting attachments · local file details
              <Input
                type="file"
                multiple
                onChange={(e) => {
                  const files = Array.from(e.target.files);
                  e.target.value = '';
                  if (files.some((v) => v.size > 50 * 1024 * 1024) || files.length + f.attachments.length > 10) {
                    setError('Choose up to 10 files of 50 MiB each.');
                    return;
                  }
                  change('attachments', [...f.attachments, ...files.map((v) => ({ name: v.name, size: v.size }))]);
                }}
              />
            </label>
            <ul>
              {f.attachments.map((v, i) => (
                <li key={i}>
                  {v.name} · {v.size.toLocaleString()} bytes
                </li>
              ))}
            </ul>
          </fieldset>
        </FormSection>
      )}
      {!terminal && field('reason', 'Reason for rescheduling, adjournment or cancellation', 'long')}
      {error && (
        <p role="alert" className="text-status-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {actions
          .filter((a) => session || a !== 'Cancel Hearing')
          .map((a) => (
            <Button variant={a === 'Schedule Hearing' ? 'default' : 'secondary'} key={a} onClick={() => save(a)}>
              {a}
            </Button>
          ))}
      </div>
    </Card>
  );
}

export function LegacyHearingManagement({ user, role }) {
  const [params] = useSearchParams();
  const cases = managementCases(user, role).filter(
    (c) => role === 'hr-officer' && c.assignedHrOfficerEmail === user.email.toLowerCase(),
  );
  const [selected, setSelected] = useState(() => cases.find((c) => String(c.id) === params.get('case'))?.id || '');
  const [ref, setRef] = useState(() => {
    const c = cases.find((c) => String(c.id) === params.get('case'));
    return c ? hearingsOf(c).at(-1)?.reference || 'new' : '';
  });
  const [message, setMessage] = useState('');
  const c = cases.find((r) => r.reference === selected),
    session = c && hearingsOf(c).find((h) => h.reference === ref);
  const list = cases
    .flatMap((c) => hearingsOf(c).map((h) => ({ c, h })))
    .sort((a, b) => (b.h.date || '').localeCompare(a.h.date || ''));
  return (
    <section className="space-y-4">
      {message && <p role="status">{message}</p>}
      {c && (session || (ref === 'new' && canStartSession(c))) ? (
        <HearingEditor
          key={ref + '-' + (session?.version || 0)}
          c={c}
          session={session}
          user={user}
          role={role}
          onSave={(h, a) => {
            setMessage(a + ' saved · ' + h.reference);
            setRef(h.reference);
          }}
          onClose={() => {
            setRef('');
            setMessage('');
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label>
              Select disciplinary case
              <select
                className="block rounded-md border bg-card p-2"
                value={canStartSession(c || {}) ? selected : ''}
                onChange={(e) => setSelected(e.target.value)}
              >
                <option value="">Select a case</option>
                {cases.filter(canStartSession).map((r) => (
                  <option key={r.id} value={r.reference}>
                    {r.reference} · {r.employeeName}
                  </option>
                ))}
              </select>
            </label>
            <Button
              disabled={!c || !canStartSession(c)}
              onClick={() => {
                setRef('new');
                setMessage('');
              }}
            >
              New hearing session
            </Button>
          </div>
          <DataPanel title="Hearings" count={list.length} isEmpty={!list.length} empty={{ title: 'No hearings in your queue' }}>
            <Table>
              <TableHeader>
                <TableRow>
                  {[
                    'Hearing Reference',
                    'Disciplinary Case Reference',
                    'Employee Name',
                    'Department',
                    'Hearing Date',
                    'Hearing Time',
                    'Venue',
                    'Committee Chairperson',
                    'Hearing Status',
                    'Action',
                  ].map((l) => (
                    <TableHead key={l}>{l}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map(({ c, h }) => (
                  <TableRow key={h.reference}>
                    {[
                      h.reference,
                      c.reference,
                      c.employeeName,
                      c.department,
                      formatDate(h.date),
                      h.time,
                      h.venue,
                      h.members?.find((m) => m.role === 'Chairperson')?.employeeName,
                    ].map((v, i) => (
                      <TableCell key={i}>{v || '—'}</TableCell>
                    ))}
                    <TableCell>
                      <StatusBadge status={h.status} />
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="link"
                        onClick={() => {
                          setSelected(c.reference);
                          setRef(h.reference);
                          setMessage('');
                        }}
                      >
                        Open hearing
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataPanel>
        </>
      )}
    </section>
  );
}

function LiveHearingEditor({ caseRecord, workspace, employees, onSaved }) {
  const existing = workspace.hearings?.at(-1);
  const [form, setForm] = useState({ date: existing?.hearing_date?.slice(0, 10) || '', actualDate: existing?.actual_date?.slice(0, 10) || existing?.hearing_date?.slice(0, 10) || '', time: existing?.hearing_time?.slice(0, 5) || '', venue: existing?.venue || '', purpose: existing?.purpose || '', members: workspace.members?.filter((member) => member.hearing_id === existing?.id).map((member) => ({ employeeId: member.employee_id, role: member.member_role })) || [] });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const addMember = (event) => { const employeeId = Number(event.target.value); if (!employeeId || form.members.some((member) => member.employeeId === employeeId)) return; setForm((current) => ({ ...current, members: [...current.members, { employeeId, role: current.members.some((member) => member.role === 'Chairperson') ? 'Secretary' : 'Chairperson' }] })); };
  async function saveSchedule() {
    setBusy(true); setError('');
    try { await disciplinaryService.scheduleHearing(caseRecord.id, form); onSaved(); } catch (reason) { setError(reason?.message || 'Unable to schedule the hearing.'); } finally { setBusy(false); }
  }
  async function update(status) {
    const payload = { status, reason: form.reason, date: status === 'COMPLETED' ? form.actualDate : form.date, time: form.time, attendance: form.attendance, minutes: form.minutes };
    setBusy(true); setError('');
    try { await disciplinaryService.updateHearing(caseRecord.id, existing.id, payload); onSaved(); } catch (reason) { setError(reason?.message || 'Unable to update the hearing.'); } finally { setBusy(false); }
  }
  return <Card className="space-y-4 p-5"><h2 className="text-section-title">{existing ? 'Update hearing' : 'Schedule hearing'} · {caseRecord.case_reference}</h2><div className="grid gap-4 sm:grid-cols-2"><label>Hearing date<Input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label><label>Hearing time<Input type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} /></label><label>Venue<Input value={form.venue} onChange={(event) => setForm({ ...form, venue: event.target.value })} /></label><label>Purpose<Textarea value={form.purpose} onChange={(event) => setForm({ ...form, purpose: event.target.value })} /></label></div>{!existing && <><label>Committee member<select className="block w-full rounded-md border p-2" value="" onChange={addMember}><option value="">Select employee</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.firstName} {employee.lastName} · {employee.staffId}</option>)}</select></label><ul>{form.members.map((member) => <li key={member.employeeId} className="border-b py-2">{employees.find((employee) => employee.id === member.employeeId)?.firstName || member.employeeId} · {member.role}</li>)}</ul></>}{existing && <div className="grid gap-4 sm:grid-cols-2"><label>Actual hearing date<Input type="date" value={form.actualDate} onChange={(event) => setForm({ ...form, actualDate: event.target.value })} /></label><label>Attendance<Textarea value={form.attendance || ''} onChange={(event) => setForm({ ...form, attendance: event.target.value })} /></label><label>Minutes<Textarea value={form.minutes || ''} onChange={(event) => setForm({ ...form, minutes: event.target.value })} /></label><label>Reason<Textarea value={form.reason || ''} onChange={(event) => setForm({ ...form, reason: event.target.value })} /></label></div>}{error && <p role="alert" className="text-status-danger">{error}</p>}<div className="flex flex-wrap gap-2">{!existing ? <Button disabled={busy || form.members.length < 2 || !form.members.some((member) => member.role === 'Chairperson') || !form.members.some((member) => member.role === 'Secretary')} onClick={saveSchedule}>Schedule hearing</Button> : <>{['IN_PROGRESS', 'COMPLETED', 'ADJOURNED', 'CANCELLED'].map((status) => <Button key={status} variant={status === 'COMPLETED' ? 'default' : 'secondary'} disabled={busy} onClick={() => update(status)}>{status.replaceAll('_', ' ')}</Button>)}</>}</div></Card>;
}

export default function HearingManagement({ user }) {
  const [params] = useSearchParams();
  const [cases, setCases] = useState(null), [selected, setSelected] = useState(''), [workspace, setWorkspace] = useState(null), [employees, setEmployees] = useState([]), [error, setError] = useState('');
  const load = useCallback(async () => { try { const result = await disciplinaryService.list({ page: 1, rows: 100 }); setCases((result?.data || []).filter((item) => item.assigned_hr_officer_user_id === user.id)); } catch (reason) { setError(reason?.message || 'Unable to load hearings.'); } }, [user.id]);
  useEffect(() => { load(); employeeService.getActiveEmployeesV1({ options: { page: 1, rows: 100 } }).then((result) => setEmployees(result?.data || [])).catch(() => undefined); }, [load, user.id]);
  useEffect(() => { const requested = params.get('case'); if (requested && cases?.some((item) => String(item.id) === requested)) setSelected(requested); }, [cases, params]);
  useEffect(() => { if (!selected) { setWorkspace(null); return; } disciplinaryService.workspace(Number(selected)).then(setWorkspace).catch((reason) => setError(reason?.message || 'Unable to load the hearing workspace.')); }, [selected]);
  if (error && !cases) return <p role="alert">{error}</p>;
  if (!cases) return <p role="status">Loading hearings…</p>;
  const current = cases.find((item) => String(item.id) === selected);
  return <section className="space-y-4">{error && <p role="alert">{error}</p>}<label>Disciplinary case<select className="block w-full rounded-md border bg-card p-2" value={selected} onChange={(event) => setSelected(event.target.value)}><option value="">Select a case</option>{cases.map((item) => <option key={item.id} value={item.id}>{item.case_reference} · {item.employee_snapshot?.first_name} {item.employee_snapshot?.last_name}</option>)}</select></label>{current && workspace ? <LiveHearingEditor caseRecord={current} workspace={workspace} employees={employees} onSaved={async () => { await load(); setWorkspace(await disciplinaryService.workspace(current.id)); }} /> : <DataPanel title="Hearings" count={cases.length} isEmpty={!cases.length} empty={{ title: 'No assigned cases', description: 'Assigned disciplinary cases appear here.' }} />}</section>;
}
