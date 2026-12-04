import {names} from './configuration';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { FormSection, formatDate } from '@/components/system';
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
      if (ready) navigate(routes.decisions + '?case=' + encodeURIComponent(c.reference));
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
          <Button variant="ghost" onClick={() => navigate(routes.manage + '?case=' + encodeURIComponent(c.reference))}>
            Cancel
          </Button>
        </div>
      )}
    </Card>
  );
}
export default function Investigation({ user, role }) {
  const [params, setParams] = useSearchParams();
  const cases = managementCases(user, role).filter((c) =>
    role === 'hr-officer'
      ? c.assignedHrOfficerEmail === user.email.toLowerCase() && (investigationStages.includes(c.status) || c.investigation)
      : ['PENDING_HR_APPROVAL','RESUBMITTED'].includes(c.status) && c.investigation?.ready,
  );
  const section = params.get("section");
  useEffect(() => { if (section) document.getElementById("investigation-"+section)?.scrollIntoView(); }, [section]);
  const selected = cases.find((c) => c.reference === params.get('case'));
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
import { DecisionsTable } from './CommitteeDecisions';
