import {names} from './configuration';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { DataPanel, FormSection, formatDate } from '@/components/system';
import {
  employeeHistory,
  findingOutcomes,
  investigationStages,
  managementCases,
  mockEmployees,
  requiredInvestigationFields,
  saveInvestigation,
} from './disciplinary-action.mock';
import { DISCIPLINARY_ROUTES as routes } from './disciplinary-action.routes';
import { disciplinaryService } from '@/api';

const answers = ['Yes', 'No', 'Pending', 'Not Applicable'];
const verify = ['Verified', 'Unverified', 'Disputed', 'Inconclusive', 'Not Applicable'];
const attachmentTypes = [
  'Investigation Report',
  'Signed DC Minutes',
  'Employee Written Response',
  'Witness Statements',
  'Supporting Documents',
  'Other Relevant Evidence',
];
const choices = {
  'Employee notified': answers,
  'Employee attended hearing': answers,
  'Opportunity to respond': answers,
  'Financial loss established': answers,
  'Verification Status': verify,
  'Finding Outcome': findingOutcomes,
  'Overall Finding Outcome': findingOutcomes,
};
const shortFields = [
  'Lead Investigator',
  'Investigation Team Members',
  'Witness Name',
  'Employee ID',
  'Department',
  'Evidence Title',
  'Evidence Category',
  'Evidence Source',
  'Relevant Policy',
  'Policy Name',
  'Policy Reference',
  'Policy Clause',
  'Currency',
];
const schedules = [
  'Investigation Start Date',
  'Investigation Completion Date',
  'Interview Date',
  'Date of Notification',
  'Date Received',
];
const amounts = ['Confirmed Financial Loss', 'Confirmed Financial Exposure', 'Amount Recovered'];
const evidenceFields = [
  'Evidence Title',
  'Evidence Category',
  'Evidence Source',
  'Date Received',
  'Evidence Description',
  'Relevance to Allegation',
  'Verification Status',
  'Investigator’s Comments',
  'Attachment',
];
const allegationFields = [
  'Allegation Description',
  'Relevant Policy',
  'Evidence Considered',
  'Employee’s Response',
  'Established Facts',
  'Disputed Facts',
  'Investigation Findings',
  'Finding Outcome',
  'Justification for Finding',
];
const labels = {
  'Employee notified': 'Was the employee notified of the allegations?',
  'Employee attended hearing': 'Did the employee attend the hearing?',
  'Opportunity to respond': 'Was the employee given an opportunity to respond?',
  'Financial loss established': 'Was a financial loss established?',
};
const newRow = (prefix) => ({ reference: prefix + '-' + crypto.randomUUID().slice(0, 8).toUpperCase() });
function initial(c, user) {
  if (c.investigation) return c.investigation;
  const description = c.form?.['Detailed Incident Description'] || c.form?.['Incident Title'] || '';
  return {
    'Lead Investigator': [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email,
    'Investigation Summary': c.findings || '',
    allegations: [{ ...newRow('ALG'), 'Allegation Description': description }],
    witnesses: [],
    evidence: [],
    breaches: [],
    originalReviews: {},
  };
}
function Files({ name, files = [], change, readonly }) {
  const [error, setError] = useState('');
  return (
    <div>
      <label>
        {name}
        {!readonly && (
          <Input
            type="file"
            multiple
            onChange={(e) => {
              const selected = Array.from(e.target.files);
              e.target.value = '';
              if (selected.some((f) => f.size > 50 * 1024 * 1024) || files.length + selected.length > 10) {
                setError('Select up to 10 files of 50 MiB each.');
                return;
              }
              setError('');
              change([...files, ...selected.map((f) => ({ id: crypto.randomUUID(), name: f.name, size: f.size, type: f.type }))]);
            }}
          />
        )}
      </label>
      {error && <p role="alert">{error}</p>}
      {files.map((f) => (
        <div key={f.id}>
          {f.name} · {f.size.toLocaleString()} bytes{' '}
          {!readonly && (
            <Button variant="ghost" onClick={() => change(files.filter((v) => v.id !== f.id))}>
              Remove
            </Button>
          )}
        </div>
      ))}
      {readonly && !files.length && <p>None recorded</p>}
    </div>
  );
}
export function InvestigationReport({ c, user, role, readOnly = false }) {
  const navigate = useNavigate();
  const [report, setReport] = useState(() => initial(c, user)),
    [preview, setPreview] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState('');
  const editable = !readOnly && role === 'hr-officer' && investigationStages.includes(c.status);
  const readonly = !editable || preview;
  function update(k, v) {
    setReport((r) => ({ ...r, [k]: v }));
    setMessage('');
    setError('');
  }
  function fields(keys, values = report, change = update) {
    return keys.map((k) => {
      const value = values[k] || '',
        options = k === 'Supporting Finding Reference' ? report.allegations.map((a) => a.reference) : k==='Evidence Category' ? names('Evidence Categories') : choices[k];
      if (k === 'Attachment' || k === 'Supporting Documents Submitted by Employee' || attachmentTypes.includes(k))
        return <Files key={k} name={k} files={values[k]} readonly={readonly} change={(v) => change(k, v)} />;
      const title = labels[k] || k;
      if (readonly)
        return (
          <div key={k}>
            <p className="text-label text-muted-foreground">{title}</p>
            <p className="whitespace-pre-wrap">{value || '—'}</p>
          </div>
        );
      const props = { value, onChange: (e) => change(k, e.target.value) };
      const required =
        requiredInvestigationFields.includes(k) ||
        [
          'Allegation Description',
          'Investigation Findings',
          'Finding Outcome',
          'Justification for Finding',
          'Explanation for lack of opportunity',
        ].includes(k);
      return (
        <label key={k} className="grid content-start gap-1 text-label">
          {title}
          {required ? ' *' : ''}
          {options ? (
            <select {...props} className="rounded-md border bg-card p-2">
              <option value="">Select…</option>
              {options.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          ) : schedules.includes(k) ? (
            <Input type="date" {...props} />
          ) : amounts.includes(k) ? (
            <Input type="number" min="0" step="any" {...props} />
          ) : shortFields.includes(k) ? (
            <Input {...props} />
          ) : (
            <Textarea {...props} />
          )}
        </label>
      );
    });
  }
  function collection(k, noun, prefix, keys) {
    const rows = report[k] || [];
    return (
      <div className="col-span-full space-y-3">
        {rows.map((row) => (
          <Card key={row.reference} className="grid gap-4 p-4 sm:grid-cols-2">
            <strong className="col-span-full">{row.reference}</strong>
            {fields(keys, row, (name, value) =>
              update(
                k,
                rows.map((r) => (r.reference === row.reference ? { ...r, [name]: value } : r)),
              ),
            )}
            {!readonly && (
              <Button
                variant="ghost"
                onClick={() =>
                  update(
                    k,
                    rows.filter((r) => r.reference !== row.reference),
                  )
                }
              >
                Remove {noun}
              </Button>
            )}
          </Card>
        ))}
        {!readonly ? (
          <Button variant="secondary" onClick={() => update(k, [...rows, newRow(prefix)])}>
            Add {noun}
          </Button>
        ) : (
          !rows.length && <p>None recorded</p>
        )}
      </div>
    );
  }
  function save(ready) {
    try {
      const saved = saveInvestigation(user, role, c.id, report, ready);
      setReport(saved);
      setError('');
      setMessage('Investigation draft saved.');
      if (ready) navigate(routes.decisions + '?case=' + encodeURIComponent(c.id));
    } catch (e) {
      setError(e.message);
    }
  }
  const original = c.form || {},
    history = employeeHistory(c);
  const profile = {
    'Disciplinary Case Reference': c.reference,
    'Employee Name': c.employeeName,
    'Employee ID': c.employeeId,
    Designation: c.designation || mockEmployees.find((e) => e.employeeId === c.employeeId)?.designation,
    Department: c.department,
    Branch: c.branch,
    'Original Incident Title': original['Incident Title'],
    'Original Allegations': original['Detailed Incident Description'],
    'Initiating Department': c.actor?.department || c.initiatedByRole?.replaceAll('-', ' '),
    'Date Submitted': formatDate(c.dateSubmitted),
  };
  return (
    <Card className="space-y-6 p-5">
      {preview && <h2 className="text-section-title">Investigation report preview</h2>}
      <div id="investigation-Case information"><FormSection title="Case information">
        {Object.entries(profile).map(([k, v]) => (
          <div key={k}>
            <p className="text-label text-muted-foreground">{k}</p>
            {v || '—'}
          </div>
        ))}
      </FormSection></div>
      <div id="investigation-Investigation details"><FormSection title="Investigation details">
        {fields([
          'Investigation Start Date',
          'Investigation Completion Date',
          'Lead Investigator',
          'Investigation Team Members',
          'Investigation Scope',
          'Investigation Methodology',
          'Investigation Summary',
        ])}
      </FormSection></div>
      <div id="investigation-Employee response and defence"><FormSection title="Employee response and defence">
        {fields(['Employee notified', 'Date of Notification', 'Employee attended hearing', 'Opportunity to respond'])}
        {report['Opportunity to respond'] === 'No' && (
          <>
            <p role="status" className="text-status-pending">
              Flagged for review: employee had no opportunity to respond.
            </p>
            {fields(['Explanation for lack of opportunity'])}
          </>
        )}
        {fields([
          'Employee’s Written Response',
          'Employee’s Verbal Defence',
          'Explanation Provided by Employee',
          'Supporting Documents Submitted by Employee',
          'Additional Employee Comments',
        ])}
      </FormSection></div>
      <div id="investigation-Witness statements"><FormSection title="Witness statements">
        {collection('witnesses', 'Witness', 'WIT', [
          'Witness Name',
          'Employee ID',
          'Department',
          'Interview Date',
          'Witness Statement',
          'Relevant Evidence',
          'Investigator’s Observations',
        ])}
      </FormSection></div>
      <div id="investigation-Evidence review"><FormSection title="Evidence review">
        <div className="col-span-full space-y-3">
          <h3>Original evidence from case initiation</h3>
          {(original.attachments || []).map((a, i) => {
            const ref = a.id || String(i);
            return (
              <Card className="grid gap-3 p-4 sm:grid-cols-2" key={ref}>
                <p className="col-span-full">
                  Original · {ref} · {a.name} · {a['Evidence Category']} · {a['Evidence Description']}
                </p>
                {fields(
                  evidenceFields.filter((k) => k !== 'Attachment'),
                  report.originalReviews?.[ref] || {
                    'Evidence Title': a.name,
                    'Evidence Category': a['Evidence Category'],
                    'Evidence Source': 'Case initiation',
                    'Evidence Description': a['Evidence Description'],
                  },
                  (k, v) =>
                    update('originalReviews', {
                      ...report.originalReviews,
                      [ref]: {
                        'Evidence Title': a.name,
                        'Evidence Category': a['Evidence Category'],
                        'Evidence Source': 'Case initiation',
                        'Evidence Description': a['Evidence Description'],
                        ...report.originalReviews?.[ref],
                        [k]: v,
                      },
                    }),
                )}
              </Card>
            );
          })}
          {!original.attachments?.length && <p>No original attachments recorded.</p>}
          <h3>Additional investigation evidence</h3>
        </div>
        {collection('evidence', 'Evidence', 'EVD', evidenceFields)}
      </FormSection></div>
      <div id="investigation-Allegation-by-allegation findings"><FormSection title="Allegation-by-allegation findings">
        {collection('allegations', 'Finding', 'ALG', allegationFields)}
      </FormSection></div>
      <div id="investigation-Established policy breaches"><FormSection title="Established policy breaches">
        {collection('breaches', 'Policy Breach', 'POL', [
          'Policy Name',
          'Policy Reference',
          'Policy Clause',
          'Description of Established Breach',
          'Supporting Finding Reference',
        ])}
      </FormSection></div>
      <div id="investigation-Financial findings"><FormSection title="Financial findings">
        {fields(['Financial loss established'])}
        {report['Financial loss established'] === 'Yes' && fields([...amounts, 'Currency', 'Basis of Financial Assessment'])}
        {fields(['Additional Financial Comments'])}
      </FormSection></div>
      <div id="investigation-Mitigating and aggravating factors"><FormSection title="Mitigating and aggravating factors">
        {fields(['Mitigating Factors', 'Aggravating Factors', 'Relevant Context'])}
        <div>
          <h3>Previous disciplinary history · employee record</h3>
          {history.length ? (
            history.map((r) => (
              <p key={r.id}>
                {r.reference} · {formatDate(r.dateSubmitted)} · {r.outcome || r.status}
              </p>
            ))
          ) : (
            <p>No previous concluded cases recorded for this employee.</p>
          )}
        </div>
      </FormSection></div>
      <div id="investigation-Disciplinary Committee conclusion"><FormSection title="Disciplinary Committee conclusion">
        {fields([
          'Overall Committee Findings',
          'Overall Finding Outcome',
          'Committee Conclusion',
          'Basis for Conclusion',
          'Additional Recommendations',
        ])}
      </FormSection></div>
      <div id="investigation-Attachments"><FormSection title="Attachments" description="Local file details only. Up to 10 files per category, 50 MiB per file.">
        {fields(attachmentTypes)}
      </FormSection></div>
      {error && (
        <p role="alert" className="text-status-danger">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {role==='hr-manager' && c.dcDecisions?.ready && <section><h3>Committee decisions</h3><DecisionsTable rows={c.dcDecisions.rows}/></section>}
      {editable && (
        <div className="flex flex-wrap gap-2">
          {!preview && (
            <Button variant="secondary" onClick={() => save(false)}>
              Save as Draft
            </Button>
          )}
          <Button variant="secondary" onClick={() => setPreview(!preview)}>
            {preview ? 'Back to editing' : 'Preview Investigation Report'}
          </Button>
          <Button onClick={() => save(true)}>Continue to DC Decisions</Button>
          <Button variant="ghost" onClick={() => navigate(routes.manage + '?case=' + encodeURIComponent(c.id))}>
            Cancel
          </Button>
        </div>
      )}
    </Card>
  );
}
export function LegacyInvestigation({ user, role }) {
  const [params, setParams] = useSearchParams();
  const cases = managementCases(user, role).filter((c) =>
    role === 'hr-officer'
      ? c.assignedHrOfficerEmail === user.email.toLowerCase() && (investigationStages.includes(c.status) || c.investigation)
      : ['PENDING_HR_APPROVAL','RESUBMITTED'].includes(c.status) && c.investigation?.ready,
  );
  const section = params.get("section");
  useEffect(() => { if (section) document.getElementById("investigation-"+section)?.scrollIntoView(); }, [section]);
  const selected = cases.find((c) => String(c.id) === params.get('case'));
  return (
    <div className="space-y-4">
      <label>
        Disciplinary case
        <select
          className="block rounded-md border bg-card p-2"
          value={selected?.reference || ''}
          onChange={(e) => setParams({ case: e.target.value })}
        >
          <option value="">Select case</option>
          {cases.map((c) => (
            <option key={c.id} value={c.reference}>
              {c.reference} · {c.employeeName}
            </option>
          ))}
        </select>
      </label>
      {selected ? (
        <InvestigationReport key={selected.id} c={selected} user={user} role={role} />
      ) : (
        <p>{cases.length ? 'Select a case to open its investigation report.' : 'No investigation reports in your scope.'}</p>
      )}
    </div>
  );
}

function LiveInvestigationEditor({ caseRecord, workspace, onSaved }) {
  const previous = workspace.investigations?.[0];
  const [form, setForm] = useState({ start: previous?.start_date?.slice(0, 10) || '', completion: previous?.completion_date?.slice(0, 10) || '', scope: previous?.scope || '', methodology: previous?.methodology || '', summary: previous?.summary || '', findings: (workspace.findings || []).filter((item) => item.report_id === previous?.id).map((item) => ({ allegationId: item.allegation_id, outcome: item.outcome, finding: item.findings, justification: item.justification })) });
  const [response, setResponse] = useState({ notified: 'Pending', attended: 'Pending', opportunity: 'Pending', written: '', verbal: '', explanation: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const updateFinding = (index, key, value) => setForm((current) => ({ ...current, findings: current.findings.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item) }));
  async function save() {
    setBusy(true); setError('');
    try { await disciplinaryService.saveInvestigation(caseRecord.id, { ...form, response, witnesses: [] }); onSaved(); } catch (reason) { setError(reason?.message || 'Unable to save the investigation.'); } finally { setBusy(false); }
  }
  return <Card className="space-y-5 p-5"><div><h2 className="text-section-title">Investigation and findings</h2><p>{caseRecord.case_reference} · {caseRecord.employee_snapshot?.first_name} {caseRecord.employee_snapshot?.last_name}</p></div><div className="grid gap-4 sm:grid-cols-2"><label>Investigation start date<Input type="date" value={form.start} onChange={(event) => setForm({ ...form, start: event.target.value })} /></label><label>Investigation completion date<Input type="date" value={form.completion} onChange={(event) => setForm({ ...form, completion: event.target.value })} /></label><label>Scope<Textarea value={form.scope} onChange={(event) => setForm({ ...form, scope: event.target.value })} /></label><label>Methodology<Textarea value={form.methodology} onChange={(event) => setForm({ ...form, methodology: event.target.value })} /></label><label className="sm:col-span-2">Summary<Textarea value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} /></label></div><section className="space-y-3"><h3 className="text-card-title">Employee response</h3><div className="grid gap-4 sm:grid-cols-3">{[['notified', 'Employee notified'], ['attended', 'Employee attended hearing'], ['opportunity', 'Opportunity to respond']].map(([key, label]) => <label key={key}>{label}<select className="block w-full rounded-md border p-2" value={response[key]} onChange={(event) => setResponse({ ...response, [key]: event.target.value })}><option>Yes</option><option>No</option><option>Pending</option><option>Not Applicable</option></select></label>)}</div><Textarea placeholder="Written response, defence or explanation" value={response.written} onChange={(event) => setResponse({ ...response, written: event.target.value })} /></section><section className="space-y-3"><h3 className="text-card-title">Allegation findings</h3>{(workspace.allegations || []).map((allegation, index) => <div key={allegation.id} className="space-y-2 rounded-md border p-4"><p className="font-medium">{allegation.description || allegation.allegation_description || `Allegation ${index + 1}`}</p><select className="block w-full rounded-md border p-2" value={form.findings[index]?.outcome || 'INCONCLUSIVE'} onChange={(event) => updateFinding(index, 'outcome', event.target.value)}><option>SUBSTANTIATED</option><option>PARTIALLY_SUBSTANTIATED</option><option>NOT_SUBSTANTIATED</option><option>INCONCLUSIVE</option></select><Textarea placeholder="Finding" value={form.findings[index]?.finding || ''} onChange={(event) => updateFinding(index, 'finding', event.target.value)} /><Textarea placeholder="Justification" value={form.findings[index]?.justification || ''} onChange={(event) => updateFinding(index, 'justification', event.target.value)} /></div>)}</section>{error && <p role="alert" className="text-status-danger">{error}</p>}<div className="flex flex-wrap gap-2"><Button disabled={busy || !form.findings.length} onClick={save}>{busy ? 'Saving…' : 'Save investigation report'}</Button><Button variant="outline" disabled={busy} onClick={save}>Save and continue to decisions</Button></div></Card>;
}

export default function Investigation({ user }) {
  const [cases, setCases] = useState(null), [selected, setSelected] = useState(''), [workspace, setWorkspace] = useState(null), [error, setError] = useState('');
  const load = useCallback(async () => { try { const result = await disciplinaryService.list({ page: 1, rows: 100 }); setCases((result?.data || []).filter((item) => item.assigned_hr_officer_user_id === user.id)); } catch (reason) { setError(reason?.message || 'Unable to load investigations.'); } }, [user.id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const requested = new URLSearchParams(window.location.search).get('case'); if (requested && cases?.some((item) => String(item.id) === requested)) setSelected(requested); }, [cases]);
  useEffect(() => { if (!selected) { setWorkspace(null); return; } disciplinaryService.workspace(Number(selected)).then(setWorkspace).catch((reason) => setError(reason?.message || 'Unable to load the investigation workspace.')); }, [selected]);
  if (error && !cases) return <p role="alert">{error}</p>;
  if (!cases) return <p role="status">Loading investigations…</p>;
  const current = cases.find((item) => String(item.id) === selected);
  return <section className="space-y-4">{error && <p role="alert">{error}</p>}<label>Disciplinary case<select className="block w-full rounded-md border bg-card p-2" value={selected} onChange={(event) => setSelected(event.target.value)}><option value="">Select a case</option>{cases.map((item) => <option key={item.id} value={item.id}>{item.case_reference} · {item.employee_snapshot?.first_name} {item.employee_snapshot?.last_name}</option>)}</select></label>{current && workspace ? <LiveInvestigationEditor caseRecord={current} workspace={workspace} onSaved={async () => { await load(); setWorkspace(await disciplinaryService.workspace(current.id)); }} /> : <DataPanel title="Investigation queue" count={cases.length} isEmpty={!cases.length} empty={{ title: 'No assigned cases', description: 'Assigned cases available for investigation appear here.' }} />}</section>;
}
import { DecisionsTable } from './CommitteeDecisions';
