import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormSection, PageHeader, Stepper } from '@/components/system';
import { movements } from '@/api/staff-movement.service';
import { Field, Comparison, Facts } from './fields';
import { isRevisionConflict, message, validateDraft } from './contract';

const steps = ['Employee', 'Destination', 'Reason', 'Review'];
const destinationFields = ['destinationCompanyId', 'destinationDepartmentId', 'receivingSupervisorId', 'expectedResumptionDate'];

export default function RequestForm({ o, record, onSaved, onClose, onConflict }) {
  const [step, setStep] = useState(record?.savedStep ?? 0);
  const [persisted, setPersisted] = useState(record ? { id: record.id, revision: record.revision, status: record.status } : null);
  const [draft, setDraft] = useState({ employeeId: record?.employee?.id, form: { ...record?.form } });
  const [departments, setDepartments] = useState([]);
  const [receivers, setReceivers] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const subject = o.team?.find((employee) => employee.id === Number(draft.employeeId)) || record?.employee || {};
  const form = draft.form;

  useEffect(() => {
    let active = true;
    if (!form.destinationCompanyId) {
      setDepartments([]);
      return undefined;
    }
    setLoadingOptions(true);
    movements.departments(form.destinationCompanyId).then(
      (rows) => active && setDepartments(rows),
      (error) => active && setFailure(message(error)),
    ).finally(() => active && setLoadingOptions(false));
    return () => { active = false; };
  }, [form.destinationCompanyId]);

  useEffect(() => {
    let active = true;
    if (!form.destinationDepartmentId || !draft.employeeId) {
      setReceivers([]);
      return undefined;
    }
    setLoadingOptions(true);
    movements.receivingSupervisors(form.destinationDepartmentId, draft.employeeId).then(
      (rows) => active && setReceivers(rows),
      (error) => active && setFailure(message(error)),
    ).finally(() => active && setLoadingOptions(false));
    return () => { active = false; };
  }, [form.destinationDepartmentId, draft.employeeId]);

  const setForm = (key, value) => {
    setDraft((current) => {
      const next = { ...current.form, [key]: value };
      if (key === 'destinationCompanyId') {
        delete next.destinationDepartmentId;
        delete next.receivingSupervisorId;
      }
      if (key === 'destinationDepartmentId') {delete next.receivingSupervisorId;}
      return { ...current, form: next };
    });
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  async function persist(savedStep) {
    if (persisted) {
      const result = await movements.edit(persisted.id, persisted.revision, draft.form, { savedStep });
      const next = { ...persisted, ...result };
      setPersisted(next);
      return next;
    }
    const result = await movements.create({ employeeId: Number(draft.employeeId), form: draft.form, savedStep });
    const next = { ...result, status: 'DRAFT' };
    setPersisted(next);
    return next;
  }

  async function run(mode, nextStep = step) {
    if (lock.current) {return;}
    const submitting = mode === 'submit';
    const validation = validateDraft(draft, submitting);
    setErrors(validation);
    if (Object.keys(validation).length) {
      if (validation.employeeId) {setStep(0);}
      else if (destinationFields.some((key) => validation[key])) {setStep(1);}
      else {setStep(2);}
      return;
    }
    lock.current = true;
    setBusy(true);
    setFailure('');
    try {
      const saved = await persist(nextStep);
      if (mode === 'continue') {
        setStep(nextStep);
        return;
      }
      if (mode === 'close') {
        onSaved(saved, null);
        return;
      }
      const action = record?.status === 'RETURNED' ? 'RESUBMIT' : 'SUBMIT';
      const result = await movements.act(saved.id, { revision: saved.revision, action });
      onSaved(result, action);
    } catch (error) {
      setFailure(message(error));
      if (persisted && isRevisionConflict(error)) {onConflict?.();}
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const proposed = {
    companyName: o.companies?.find((company) => company.id === Number(form.destinationCompanyId))?.name,
    departmentName: departments.find((department) => department.id === Number(form.destinationDepartmentId))?.name,
    receivingSupervisorName: receivers.find((employee) => employee.id === Number(form.receivingSupervisorId))?.name,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={record ? (record.status === 'RETURNED' ? 'Correct movement request' : 'Edit movement request') : 'New staff movement'}
        description="Move an eligible direct report through the approved authorization and resumption process."
      />
      <Stepper steps={steps} current={step} onRevisit={setStep} />
      {failure && <p role="alert" className="rounded-md border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{failure}</p>}
      <div className="space-y-5 rounded-lg border bg-card p-4 sm:p-6">
        {step === 0 && (
          <>
            <FormSection title="Employee" description="Only your active direct reports are eligible.">
              <Field
                name="employeeId"
                title="Employee"
                value={draft.employeeId}
                disabled={!!persisted}
                options={(o.team || []).map((employee) => ({
                  ...employee,
                  name: employee.name + (employee.hasActiveMovement ? ' — active movement exists' : ''),
                  disabled: employee.hasActiveMovement,
                })).filter((employee) => !employee.hasActiveMovement || employee.id === Number(draft.employeeId))}
                error={errors.employeeId}
                required
                onChange={(value) => setDraft({ employeeId: Number(value), form: {} })}
              />
            </FormSection>
            <Facts values={{ staffId: subject.staffId, status: subject.status, SBU: subject.companyName, department: subject.departmentName, supervisor: subject.supervisorName }} />
          </>
        )}
        {step === 1 && (
          <FormSection title="Destination" description="Department and receiving-supervisor choices follow the selected SBU.">
            <Field name="destinationCompanyId" title="Destination SBU" value={form.destinationCompanyId} options={o.companies || []} error={errors.destinationCompanyId} required onChange={(value) => setForm('destinationCompanyId', Number(value))} />
            <Field name="destinationDepartmentId" title="Destination department" value={form.destinationDepartmentId} options={departments} error={errors.destinationDepartmentId} disabled={!form.destinationCompanyId || loadingOptions} required onChange={(value) => setForm('destinationDepartmentId', Number(value))} />
            <Field name="receivingSupervisorId" title="Receiving supervisor" value={form.receivingSupervisorId} options={receivers} error={errors.receivingSupervisorId} disabled={!form.destinationDepartmentId || loadingOptions} hint="Only employees with authoritative supervisory eligibility are listed." required onChange={(value) => setForm('receivingSupervisorId', Number(value))} />
            <Field name="expectedResumptionDate" title="Expected resumption date" value={form.expectedResumptionDate} type="date" error={errors.expectedResumptionDate} required onChange={(value) => setForm('expectedResumptionDate', value)} />
          </FormSection>
        )}
        {step === 2 && (
          <FormSection title="Reason" description="Record the approved business reason without including unnecessary sensitive information.">
            <Field name="reason" title="Movement reason" value={form.reason} type="textarea" error={errors.reason} required onChange={(value) => setForm('reason', value)} />
            <Field name="additionalInformation" title="Additional information" value={form.additionalInformation} type="textarea" onChange={(value) => setForm('additionalInformation', value)} />
          </FormSection>
        )}
        {step === 3 && (
          <section className="space-y-4">
            <h2 className="text-section-title font-semibold">Review movement</h2>
            <Comparison current={{ companyName: subject.companyName, departmentName: subject.departmentName, supervisorName: subject.supervisorName }} proposed={proposed} />
            <Facts values={{ expectedResumptionDate: form.expectedResumptionDate, reason: form.reason, additionalInformation: form.additionalInformation }} />
            <p className="text-sm text-muted-foreground">Submitting starts HR Officer authorization. The employee assignment is not changed until the receiving supervisor confirms actual resumption.</p>
          </section>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={onClose}>Close</Button>
        {step > 0 && <Button variant="secondary" disabled={busy} onClick={() => setStep(step - 1)}>Back</Button>}
        <Button variant="secondary" disabled={busy || !draft.employeeId} onClick={() => run('close')}>Save draft</Button>
        {step < 3 ? (
          <Button disabled={busy || loadingOptions} onClick={() => run('continue', step + 1)}>Continue</Button>
        ) : (
          <Button disabled={busy} onClick={() => run('submit')}>{record?.status === 'RETURNED' ? 'Resubmit request' : 'Submit request'}</Button>
        )}
      </div>
    </div>
  );
}
