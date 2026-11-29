import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormSection, PageHeader, Stepper } from '@/components/system';
import { movements } from '@/api/staff-movement.service';
import { Field, Comparison, Facts } from './fields';
import { validate, paths, subjects, flags, label, lookup, message } from './contract';
const steps = ['Employee', 'Movement details', 'Justification', 'Review'];
export default function RequestForm({ o, record, onSaved, onClose, onConflict }) {
  const [step, setStep] = useState(record?.savedStep ?? 0),
    [draft, setDraft] = useState(() => ({
      path: record?.path || 'EMPLOYEE_VOLUNTARY',
      employeeId: record?.employeeId || o.employeeId,
      categoryId: record?.categoryId,
      form: { ...record?.form },
    }));
  const [errors, setErrors] = useState({}),
    [failure, setFailure] = useState(''),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const f = draft.form,
    subject =
      o.employees.find((p) => p.id === draft.employeeId) ||
      record?.snapshots?.find((s) => s.kind === 'CURRENT')?.assignment ||
      {};
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const field = (k, v) =>
    setDraft((d) => {
      const form = { ...d.form, [k]: v };
      if (k === 'positionId' && v) {
        const pos = o.positions.find((p) => p.id === v);
        if (pos) form.designationId = pos.jobRoleId;
      }
      if (k === 'designationId' && form.positionId && o.positions.find((p) => p.id === form.positionId)?.jobRoleId !== v)
        delete form.positionId;
      if (k === 'departmentId' && v !== d.form.departmentId) {
        if (!o.positions.some((p) => p.id === form.positionId && p.departmentId === v)) delete form.positionId;
        if (!o.designations.some((r) => r.id === form.designationId && r.departmentId === v)) delete form.designationId;
      }
      if (k === 'duration' && v === 'PERMANENT') delete form.endDate;
      return { ...d, form };
    });
  async function save(submit) {
    if (lock.current) return;
    const errors = validate(draft, submit);
    setErrors(errors);
    if (Object.keys(errors).length) {
      const key = Object.keys(errors)[0];
      setStep(
        ['employeeId', 'path'].includes(key)
          ? 0
          : ['reason', 'justification', 'directiveReference', 'replacementRequired', ...flags].includes(key)
            ? 2
            : 1,
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setFailure('');
    try {
      const draftFields = { categoryId: draft.categoryId, savedStep: step };
      const result = record
        ? await movements.edit(record.id, record.revision, f, record.status === 'DRAFT' ? draftFields : {})
        : await movements.create({ ...draft, savedStep: step });
      onSaved(result, submit ? (record && record.status !== 'DRAFT' ? 'RESUBMIT' : 'SUBMIT') : null);
    } catch (e) {
      setFailure(message(e));
      if (record && /stale|concurrent/i.test(message(e))) onConflict();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function input(k, options, type) {
    return (
      <Field
        key={k}
        name={k}
        value={f[k]}
        options={options}
        type={type}
        required={[
          'departmentId',
          'duration',
          'effectiveDate',
          'reason',
          'justification',
          'replacementRequired',
          'compensationImplication',
          'directiveReference',
          'endDate',
        ].includes(k)}
        error={errors[k]}
        onChange={(v) =>
          field(
            k,
            v === ''
              ? undefined
              : k.endsWith('Id')
                ? Number(v)
                : [...flags, 'replacementRequired'].includes(k)
                  ? v === 'true'
                  : v,
          )
        }
      />
    );
  }
  const available = (k) => {
    const rows = o[lookup[k]] || [];
    if (k === 'departmentId' && draft.path === 'RECEIVING_HOD')
      return rows.filter((r) => o.scopes.RECEIVING_HOD?.includes(r.id) && r.id !== subject.departmentId);
    if (['positionId', 'designationId'].includes(k))
      return rows.filter(
        (r) => r.departmentId === f.departmentId && (k !== 'positionId' || !f.designationId || r.jobRoleId === f.designationId),
      );
    return k === 'managerId' ? rows.filter((r) => r.id !== draft.employeeId) : rows;
  };
  return (
    <div className="space-y-5">
      <PageHeader title={record ? 'Edit movement' : 'New staff movement'} />
      <Stepper steps={steps} current={step} onRevisit={setStep} />
      {failure && <p role="alert">{failure}</p>}
      <div className="space-y-5 rounded-lg border bg-card p-4 sm:p-6">
        {step === 0 && (
          <>
            <FormSection title="Employee information">
              <Field
                name="path"
                title="Initiation pathway"
                options={paths(o)}
                value={draft.path}
                disabled={!!record}
                onChange={(v) =>
                  setDraft({
                    path: v,
                    employeeId: v === 'EMPLOYEE_VOLUNTARY' ? o.employeeId : undefined,
                    form: {
                      ...f,
                      departmentId: undefined,
                      designationId: undefined,
                      positionId: undefined,
                      managerId: undefined,
                    },
                    categoryId: draft.categoryId,
                  })
                }
              />
              <Field
                name="employeeId"
                title="Employee"
                value={draft.employeeId}
                options={
                  record
                    ? [{ id: record.employeeId, name: subject.name || subject.employeeName || '#' + record.employeeId }]
                    : subjects(draft.path, o)
                }
                disabled={!!record || draft.path === 'EMPLOYEE_VOLUNTARY'}
                error={errors.employeeId}
                onChange={(v) =>
                  setDraft((d) => ({
                    ...d,
                    employeeId: Number(v),
                    form: { ...d.form, managerId: d.form.managerId === Number(v) ? undefined : d.form.managerId },
                  }))
                }
              />
            </FormSection>
            <Facts
              showMissing
              o={o}
              values={{
                staffId: subject.staffId,
                departmentId: subject.departmentId,
                designationId: subject.designationId,
                managerId: subject.managerId,
                gradeId: subject.gradeId,
                branchId: subject.branchId,
                locationId: subject.locationId,
              }}
            />
          </>
        )}
        {step === 1 && (
          <FormSection title="Proposed assignment">
            <Field
              name="categoryId"
              title="Movement category"
              options={o.categories}
              disabled={!!record && record.status !== 'DRAFT'}
              value={draft.categoryId}
              error={errors.categoryId}
              onChange={(v) => set('categoryId', Number(v))}
            />
            {[
              'departmentId',
              'designationId',
              'positionId',
              'managerId',
              'branchId',
              'locationId',
              'gradeId',
              'costCentreId',
              'legalEntityId',
            ].map((k) => input(k, available(k)))}
            <p className="text-sm text-muted-foreground sm:col-span-2">
              {o.configure
                ? 'Maintain missing organization records in Staff Movement Configuration.'
                : 'Contact HR if an assignment option you need is unavailable.'}
            </p>
            {input('duration', ['PERMANENT', 'TEMPORARY'])}
            {input('effectiveDate', null, 'date')}
            {f.duration === 'TEMPORARY' && input('endDate', null, 'date')}
          </FormSection>
        )}
        {step === 2 && (
          <FormSection
            title="Justification and verification"
            description="HR must verify headcount and any unavailable assignment data. Confidential attachments are unavailable."
          >
            {['reason', 'justification', ...(draft.path === 'EXECUTIVE_DIRECTED' ? ['directiveReference'] : [])].map((k) =>
              input(k, null, 'textarea'),
            )}
            {['replacementRequired', ...flags].map((k) =>
              input(k, [
                { id: 'true', name: 'Yes' },
                { id: 'false', name: 'No' },
              ]),
            )}
          </FormSection>
        )}
        {step === 3 && (
          <>
            <h2 className="font-semibold">Review movement</h2>
            <Comparison source={subject} target={f} o={o} />
            <Facts values={{ employeeId: draft.employeeId, categoryId: draft.categoryId, path: label(draft.path), ...f }} o={o} />
            <p className="text-sm text-muted-foreground">
              HR will verify missing organizational information. Submission routes this request through its published workflow.
            </p>
          </>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Close
        </Button>
        {step > 0 && (
          <Button variant="secondary" onClick={() => setStep(step - 1)}>
            Back
          </Button>
        )}
        <Button
          variant="secondary"
          disabled={busy || !draft.employeeId || !draft.path || (draft.path === 'RECEIVING_HOD' && !f.departmentId)}
          onClick={() => save(false)}
        >
          {record && record.status !== 'DRAFT' ? 'Save changes' : 'Save as Draft'}
        </Button>
        {step < 3 ? (
          <Button
            onClick={() => {
              const all = validate(draft, true);
              const keys =
                step === 0
                  ? ['employeeId', 'path']
                  : step === 1
                    ? ['categoryId', 'departmentId', 'positionId', 'designationId', 'duration', 'effectiveDate', 'endDate']
                    : Object.keys(all);
              const issues = Object.fromEntries(Object.entries(all).filter(([key]) => keys.includes(key)));
              setErrors(issues);
              if (!Object.keys(issues).length) setStep(step + 1);
            }}
          >
            Continue
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => save(true)}>
            Submit Request
          </Button>
        )}
      </div>
    </div>
  );
}
