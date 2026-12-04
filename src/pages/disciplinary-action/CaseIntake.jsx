import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, FormSection } from '@/components/system';
import { employeeService, disciplinaryService } from '@/api';
import { DISCIPLINARY_ROUTES as routes } from './disciplinary-action.routes';

import { names } from './configuration';
const profile = {
  employeeId: 'Employee ID',
  employeeName: 'Full Name',
  designation: 'Designation',
  department: 'Department',
  branch: 'Branch',
  grade: 'Grade Level',
  employmentStatus: 'Employment Status',
  manager: 'Line Manager',
  hired: 'Date of Employment',
};
const policies = [
  'Relevant Policy Name',
  'Policy Reference Number',
  'Policy Clause or Section',
  'Description of Alleged Policy Violation',
];
const witnesses = [
  'Witness Name',
  'Employee ID',
  'Department',
  'Designation',
  'Witness Statement or Summary',
  'Contact Information',
];
const findings = [
  'Preliminary Investigation Summary',
  'Facts Currently Available',
  'Outstanding Information',
  'Reason for Referring the Employee to the Disciplinary Committee',
  'Additional Comments',
];
const required = [
  'employee',
  'Incident Date',
  'Incident Location',
  'category',
  'subcategory',
  'Severity Level',
  'Incident Title',
  'Detailed Incident Description',
];
const accept = '.pdf,.doc,.docx,.xls,.xlsx,.eml,.msg,image/*,audio/*,video/*';

function Field({ label, value, change, options, type = 'text', error, mandatory }) {
  const props = {
    value: value ?? '',
    onChange: (event) => change(event.target.value),
    'aria-invalid': !!error,
    'aria-required': !!mandatory,
  };
  return (
    <label className="grid content-start gap-1 text-label">
      {label}
      {mandatory && ' *'}
      {options ? (
        <select {...props} className="h-9 rounded-md border bg-card px-2">
          <option value="">Select…</option>
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : type === 'long' ? (
        <Textarea {...props} />
      ) : (
        <Input {...props} type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined} />
      )}
      {error && <span className="text-status-danger">{error}</span>}
    </label>
  );
}

function Details({ data }) {
  return (
    <dl className="grid gap-2 break-words">
      {Object.entries(data)
        .filter(([k, v]) => !['id', 'form'].includes(k) && v != null && v !== '')
        .map(([k, v]) => (
          <div key={k}>
            <dt className="text-label text-muted-foreground">{profile[k] || k}</dt>
            <dd className="whitespace-pre-wrap">{typeof v === 'object' ? <Details data={v} /> : String(v)}</dd>
          </div>
        ))}
    </dl>
  );
}

export function CaseQueue({ user, mine }) {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    disciplinaryService
      .list({ page: 1, rows: 100 })
      .then((response) => setCases((response?.data || []).filter((record) => !mine || record.initiated_by_user_id === user.id)))
      .finally(() => setLoading(false));
  }, [mine, user.id]);
  return (
    <Card className="space-y-4 p-5">
      {loading && <p role="status">Loading cases…</p>}
      {cases.map((c) => (
        <details key={c.id} className="border-b pb-3">
          <summary>
            {c.case_reference} · {c.employee_snapshot?.first_name || 'Employee pending'} · {c.status}
          </summary>
          <Details data={c.employee_snapshot || { department_id: c.department_id, category: c.misconduct_category }} />
          {c.status === 'DRAFT' && (
            <Link className="text-primary" to={routes.initiate + '?draft=' + c.id}>
              Resume draft
            </Link>
          )}
        </details>
      ))}
      {!loading && !cases.length && 'No cases in this queue.'}
    </Card>
  );
}

export default function CaseIntake({ user, role }) {
  const navigate = useNavigate();
  const email = user.email.toLowerCase();
  const draftId = new URLSearchParams(location.search).get('draft');
  const [form, setForm] = useState(() => ({
    id: crypto.randomUUID(),
    created: new Date().toISOString().slice(0, 10),
    policies: [],
    witnesses: [],
    attachments: [],
    financial: 'Unknown',
    serverId: draftId || undefined,
  }));
  const [employees, setEmployees] = useState([]);
  const [, setLoadingEmployees] = useState(true);
  const [query, setQuery] = useState('');
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState({});
  const [modal, setModal] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    employeeService
      .searchEmployees({ page: 1, rows: 100, options: { search: query, status: 'ACTIVE' } }, { signal: controller.signal })
      .then((response) => setEmployees(response?.data?.rows || response?.rows || response?.data || []))
      .catch(() => setMessage('Unable to load employees. Please try again.'))
      .finally(() => setLoadingEmployees(false));
    return () => controller.abort();
  }, [query]);
  useEffect(() => {
    if (!draftId) return;
    disciplinaryService
      .get(draftId)
      .then((record) => {
        if (record?.status !== 'DRAFT') throw new Error('Only draft cases can be edited.');
        setForm((previous) => ({
          ...previous,
          serverId: record.id,
          employee: { ...record.employee_snapshot, id: record.employee_id, firstName: record.employee_snapshot?.first_name,
            lastName: record.employee_snapshot?.last_name, staffId: record.employee_snapshot?.staff_id },
          attachments: (record.evidence || []).map(item => ({
            id: item.id, name: item.file_name, bytes: item.file_size_bytes, type: item.mime_type, persisted: true,
            'Evidence Category': item.evidence_category, 'Evidence Description': item.description,
          })),
          'Incident Date': record.incident_date || '',
          'Incident Time': record.incident_time || '',
          'Incident Location': record.incident_location || '',
          'Incident Title': record.incident_title || '',
          'Detailed Incident Description': record.incident_description || '',
          category: record.misconduct_category || '',
          subcategory: record.misconduct_subcategory || '',
          'Severity Level': record.preliminary_severity || '',
          'Date Incident Was Discovered': record.discovered_date || '',
        }));
      })
      .catch((error) => setMessage(error.message || 'Unable to load the draft.'));
  }, [draftId]);
  const actor = {
    name: [user.firstName, user.lastName].filter(Boolean).join(' ') || email,
    email,
    employeeId: user.employeeData?.staffId || 'Unavailable',
    department: user.employeeData?.department?.name || 'Unavailable',
    role,
  };
  useEffect(() => {
    if (!dirty) return;
    const unload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const leave = (e) => {
      if (e.target.closest('a[href]') && !window.confirm('Discard unsaved case changes?')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', leave, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', leave, true);
    };
  }, [dirty]);
  function update(values) {
    setForm((prev) => ({ ...prev, ...values }));
    setDirty(true);
    setMessage('');
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !(k in values))));
  }
  function field(key, options, type, label = key) {
    return (
      <Field
        key={key}
        label={label}
        mandatory={required.includes(key) || key === 'other'}
        error={errors[key]}
        value={form[key]}
        options={options}
        type={type}
        change={(v) =>
          update(
            key === 'category'
              ? { category: v, subcategory: '', other: '' }
              : key === 'financial' && v !== 'Yes'
                ? { financial: v, 'Estimated Financial Loss': '', 'Potential Financial Exposure': '', Currency: '' }
                : { [key]: v },
          )
        }
      />
    );
  }
  function rows(key, labels, singular) {
    const items = form[key];
    return (
      <div className="col-span-full space-y-3">
        {items.map((row) => (
          <Card key={row.id} className="grid gap-3 p-4 sm:grid-cols-2">
            {labels.map((label) => (
              <Field
                key={label}
                label={label}
                value={row[label]}
                type={/Summary|Description/.test(label) ? 'long' : 'text'}
                change={(v) => update({ [key]: items.map((r) => (r.id === row.id ? { ...r, [label]: v } : r)) })}
              />
            ))}
            <Button variant="secondary" onClick={() => update({ [key]: items.filter((r) => r.id !== row.id) })}>
              Remove {singular}
            </Button>
          </Card>
        ))}
        <Button variant="secondary" onClick={() => update({ [key]: [...items, { id: crypto.randomUUID() }] })}>
          Add {singular}
        </Button>
      </div>
    );
  }
  function attach(e) {
    const files = Array.from(e.target.files);
    e.target.value = '';
    if (
      form.attachments.length + files.length > 10 ||
      files.some(
        (f) =>
          f.size > 50 * 1024 * 1024 || !(/\.(pdf|docx?|xlsx?|eml|msg)$/i.test(f.name) || /^(image|audio|video)\//.test(f.type)),
      )
    ) {
      setMessage('Select supported files up to 50 MiB each, with at most 10 attachments.');
      return;
    }
    update({
      attachments: [
        ...form.attachments,
        ...files.map((f) => ({ id: crypto.randomUUID(), file: f, name: f.name, type: f.type || f.name.split('.').pop(), bytes: f.size })),
      ],
    });
  }
  function validate() {
    const next = {};
    for (const k of [...required, ...(form.category === 'Others' ? ['other'] : [])])
      if (!String(form[k] || '').trim()) next[k] = 'Required';
    for (const k of ['Estimated Financial Loss', 'Potential Financial Exposure'])
      if (Number(form[k]) < 0) next[k] = 'Enter a non-negative amount.';
    setErrors(next);
    return !Object.keys(next).length;
  }
  function save(submit) {
    if (saving) return;
    setSaving(true);
    const payload = {
      employeeId: form.employee?.id || form.employee?.employeeId,
      incidentDate: form['Incident Date'],
      incidentTime: form['Incident Time'],
      incidentLocation: form['Incident Location'],
      incidentTitle: form['Incident Title'],
      incidentDescription: form['Detailed Incident Description'],
      misconductCategory: form.category === 'Others' ? form.other : form.category,
      misconductSubcategory: form.subcategory,
      severity: form['Severity Level'],
      discoveredDate: form['Date Incident Was Discovered'],
    };
    Promise.resolve()
      .then(() => (form.serverId ? disciplinaryService.updateDraft(form.serverId, payload) : disciplinaryService.createDraft(payload)))
      .then(async (record) => {
        const caseId = record.id || form.serverId;
        setForm(previous => ({ ...previous, serverId: caseId }));
        for (const attachment of form.attachments || []) {
          if (attachment.file) {
            await disciplinaryService.uploadEvidence(caseId, attachment.file, {
              evidenceCategory: attachment['Evidence Category'] || 'OTHER',
              description: attachment['Evidence Description'] || '',
            });
            setForm(previous => ({ ...previous, attachments: previous.attachments.map(item =>
              item.id === attachment.id ? { ...item, file: undefined, persisted: true } : item) }));
          }
        }
        if (submit) await disciplinaryService.submit(caseId);
        setForm((previous) => ({ ...previous, serverId: caseId }));
        setDirty(false);
        setFinished(submit);
        setMessage((submit ? 'Case submitted' : 'Draft saved') + ' · ' + (record.case_reference || record.reference));
      })
      .catch((err) => setMessage(err.response?.data?.message || err.message || 'Unable to save the case.'))
      .finally(() => setSaving(false));
    setModal('');
  }
  if (finished)
    return (
      <Card className="space-y-3 p-5">
        <p role="status">{message}</p>
        <Link className="text-primary" to={routes.mine}>
          View My Initiated Cases
        </Link>
      </Card>
    );
  return (
    <Card className="space-y-6 p-5">
      <FormSection title="Employee information">
        <Field label="Search employees by name, ID or department" value={query} change={setQuery} />
        <Field
          label="Employee"
          mandatory
          error={errors.employee}
          options={employees
            .filter(
              (e) =>
                e.staffId === form.employee?.staffId ||
                [e.firstName, e.lastName, e.staffId, e.department?.name].join(' ').toLowerCase().includes(query.toLowerCase()),
            )
            .map((e) => [e.firstName, e.lastName].filter(Boolean).join(' ') + ' · ' + e.staffId)}
          value={form.employee ? [form.employee.firstName, form.employee.lastName].filter(Boolean).join(' ') + ' · ' + form.employee.staffId : ''}
          change={(v) => update({ employee: employees.find((e) => v.endsWith(e.staffId || e.employeeId)) })}
        />
        {Object.entries(profile).map(([k, label]) => (
          <label key={k}>
            {label}
            <Input readOnly value={form.employee?.[k] || ''} />
          </label>
        ))}
      </FormSection>
      <FormSection title="Incident information">
        {field('Incident Date', null, 'date')}
        {field('Incident Time', null, 'time')}
        {field('Incident Location')}
        {field('category', names('Misconduct Categories'), null, 'Misconduct Category')}
        {form.category === 'Others' && field('other', null, 'text', 'Specify misconduct category')}
        {field('subcategory', names('Misconduct Subcategories', form.category), null, 'Misconduct Subcategory')}
        {field('Severity Level', names('Severity Levels'), null, 'Severity Level (preliminary assessment)')}
        {field('Date Incident Was Discovered', null, 'date')}
        {field('Incident Title')}
        {field('Detailed Incident Description', null, 'long')}
      </FormSection>
      <FormSection title="Policy violation">{rows('policies', policies, 'Policy Violation')}</FormSection>
      <FormSection title="Financial implication">
        {field('financial', ['Yes', 'No', 'Unknown'], null, 'Does the incident have a financial implication?')}
        {form.financial === 'Yes' && (
          <>
            {field('Estimated Financial Loss', null, 'number')}
            {field('Potential Financial Exposure', null, 'number')}
            {field('Currency', ['NGN', 'USD', 'GBP', 'EUR'])}
          </>
        )}
        {field('Additional Financial Information', null, 'long')}
      </FormSection>
      <FormSection title="Witness information">{rows('witnesses', witnesses, 'Witness')}</FormSection>
      <FormSection title="Preliminary findings">{findings.map((k) => field(k, null, 'long'))}</FormSection>
      <FormSection
        title="Supporting evidence"
        description="Files are uploaded when you save or submit. Select up to 10 files, 50 MiB each: PDF, Word, Excel, EML, MSG, images, audio or video."
      >
        <Input aria-label="Add supporting files" type="file" accept={accept} multiple onChange={attach} />
        {form.attachments.map((a) => (
          <Card key={a.id} className="space-y-2 p-3">
            <p>
              {a.name} · {a.type} · {a.bytes.toLocaleString()} bytes
            </p>
            {a.persisted ? <p>{a['Evidence Category']} · {a['Evidence Description'] || 'Uploaded'}</p> : ['Evidence Category', 'Evidence Description'].map((k) => (
              <Field
                key={k}
                label={k}
                options={k === 'Evidence Category' ? names('Evidence Categories') : undefined}
                value={a[k]}
                change={(v) =>
                  update({ attachments: form.attachments.map((item) => (item.id === a.id ? { ...item, [k]: v } : item)) })
                }
              />
            ))}
            <Button
              variant="secondary"
              disabled={saving || a.persisted}
              onClick={() => update({ attachments: form.attachments.filter((item) => item.id !== a.id) })}
            >
              Remove attachment
            </Button>
          </Card>
        ))}
        {field('Relevant email content', null, 'long')}
      </FormSection>
      <FormSection title="Initiator information">
        <Details
          data={{
            'Initiator Name': actor.name,
            'Initiator Employee ID': actor.employeeId,
            'Initiator Department': actor.department,
            'Initiator Role': role,
            'Date Created': form.created,
          }}
        />
      </FormSection>
      {message && <p role="status">{message}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={saving} onClick={() => save(false)}>
          Save as Draft
        </Button>
        <Button variant="secondary" onClick={() => setModal('preview')}>
          Preview Case
        </Button>
        <Button
          disabled={saving}
          onClick={() => (validate() ? setModal('submit') : setMessage('Complete the highlighted fields before submitting.'))}
        >
          Submit Case
        </Button>
        <Button variant="ghost" onClick={() => (dirty ? setModal('cancel') : navigate(routes.mine))}>
          Cancel
        </Button>
      </div>
      <ConfirmDialog
        loading={saving}
        open={!!modal}
        onOpenChange={() => setModal('')}
        title={{ preview: 'Preview Case', submit: 'Submit this case?', cancel: 'Discard unsaved changes?' }[modal]}
        description={modal === 'submit' ? 'The submitted report will be locked and sent to the assigned HR Officer.' : undefined}
        confirmLabel={{ preview: 'Back to form', submit: 'Submit Case', cancel: 'Discard changes' }[modal]}
        onConfirm={() => (modal === 'submit' ? save(true) : modal === 'cancel' ? navigate(routes.mine) : setModal(''))}
      >
        {modal === 'preview' && (
          <div className="max-h-[55vh] overflow-auto">
            <Details data={{ ...form, initiator: actor }} />
          </div>
        )}
      </ConfirmDialog>
    </Card>
  );
}
