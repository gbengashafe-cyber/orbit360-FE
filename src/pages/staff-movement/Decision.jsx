import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog, FormSection } from '@/components/system';
import { movements } from '@/api/staff-movement.service';
import { Field } from './fields';
import { actionLabel, isRevisionConflict, lagosDate, message } from './contract';

const reasonActions = new Set(['RETURN', 'DECLINE', 'CANCEL']);

export default function Decision({ record, action, onDone, onClose, onConflict }) {
  const isPayrollAuthorization = action === 'AUTHORIZE' && record.status === 'PENDING_HR_MANAGER_AUTHORIZATION' && record.crossSbu;
  const [values, setValues] = useState({ actualResumptionDate: lagosDate(), confirmed: false });
  const [errors, setErrors] = useState({});
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const lock = useRef(false);
  const late = action === 'CONFIRM_RESUMPTION' && values.actualResumptionDate > record.expectedResumptionDate;
  const commentsRequired = reasonActions.has(action) || action === 'AUTHORIZE_RESUMPTION_DATE' || late || (action === 'WITHDRAW' && record.legacy);

  function review() {
    const next = {};
    if (commentsRequired && !values.comments?.trim()) next.comments = late ? 'Enter the reason for the late resumption.' : 'Enter a reason.';
    if (isPayrollAuthorization && !values.confirmed) next.confirmed = 'Confirm destination payroll readiness.';
    if (isPayrollAuthorization && !/^\d{4}-\d{2}$/.test(values.payrollPeriod || '')) next.payrollPeriod = 'Choose the first destination payroll month.';
    if (action === 'AUTHORIZE_RESUMPTION_DATE' && !values.revisedResumptionDate) next.revisedResumptionDate = 'Choose the authorized resumption date.';
    if (action === 'CONFIRM_RESUMPTION' && !values.actualResumptionDate) next.actualResumptionDate = 'Choose the actual resumption date.';
    setErrors(next);
    if (!Object.keys(next).length) setConfirm(true);
  }

  async function send() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailure('');
    try {
      await movements.act(record.id, {
        revision: record.revision,
        action,
        comments: values.comments?.trim() || undefined,
        revisedResumptionDate: values.revisedResumptionDate || undefined,
        actualResumptionDate: values.actualResumptionDate || undefined,
        payrollReadiness: isPayrollAuthorization
          ? { confirmed: true, payrollPeriod: values.payrollPeriod }
          : undefined,
      });
      onDone();
    } catch (error) {
      setFailure(message(error));
      setConfirm(false);
      if (isRevisionConflict(error)) onConflict?.();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const destructive = ['WITHDRAW', 'DECLINE', 'CANCEL'].includes(action);
  return (
    <section className="space-y-4 rounded-lg border bg-card p-4">
      <FormSection title={actionLabel[action]} description={'Request revision ' + record.revision}>
        {isPayrollAuthorization && (
          <>
            <div className="space-y-2 sm:col-span-2">
              <div className="flex items-start gap-2">
                <Checkbox id="sm-payroll-ready" checked={values.confirmed} onCheckedChange={(checked) => setValues((current) => ({ ...current, confirmed: checked === true }))} />
                <label htmlFor="sm-payroll-ready" className="text-sm">I confirm that the destination SBU is ready to take payroll responsibility from the selected month.</label>
              </div>
              {errors.confirmed && <p className="text-xs text-danger">{errors.confirmed}</p>}
              <p className="text-xs text-muted-foreground">The originating SBU remains responsible for applicable earlier payroll periods. Readiness is revalidated at completion and cannot override a payroll conflict.</p>
            </div>
            <Field name="payrollPeriod" title="First destination payroll month" type="month" value={values.payrollPeriod} error={errors.payrollPeriod} required onChange={(value) => setValues((current) => ({ ...current, payrollPeriod: value }))} />
          </>
        )}
        {action === 'AUTHORIZE_RESUMPTION_DATE' && (
          <Field name="revisedResumptionDate" title="Authorized early resumption date" type="date" value={values.revisedResumptionDate} error={errors.revisedResumptionDate} required onChange={(value) => setValues((current) => ({ ...current, revisedResumptionDate: value }))} />
        )}
        {action === 'CONFIRM_RESUMPTION' && (
          <>
            <Field name="actualResumptionDate" title="Actual resumption date" type="date" value={values.actualResumptionDate} error={errors.actualResumptionDate} required onChange={(value) => setValues((current) => ({ ...current, actualResumptionDate: value }))} />
            <p className="text-sm text-muted-foreground sm:col-span-2">Confirmation updates the approved employee SBU, department and supervisor automatically. Historical payroll records remain with their original SBU.</p>
          </>
        )}
        {(commentsRequired || ['AUTHORIZE', 'ACCEPT'].includes(action)) && (
          <Field name="comments" title={late ? 'Late resumption reason' : reasonActions.has(action) ? 'Reason' : 'Comments'} type="textarea" value={values.comments} error={errors.comments} required={commentsRequired} onChange={(value) => setValues((current) => ({ ...current, comments: value }))} />
        )}
      </FormSection>
      {action === 'ACCEPT' && <p className="text-sm text-muted-foreground">Acceptance moves the request to Awaiting resumption. It does not change the employee assignment.</p>}
      {failure && <p role="alert" className="rounded-md border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{failure}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" disabled={busy} onClick={onClose}>Back to details</Button>
        <Button disabled={busy} onClick={review}>Review decision</Button>
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={actionLabel[action] + '?'}
        description={action === 'CONFIRM_RESUMPTION' ? 'The approved organizational assignment will be applied after the backend completes every safety check.' : 'This decision will be recorded in the movement history.'}
        confirmLabel={actionLabel[action]}
        destructive={destructive}
        loading={busy}
        onConfirm={send}
      />
    </section>
  );
}
