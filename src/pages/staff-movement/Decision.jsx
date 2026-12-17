import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog, FormSection, formatDate } from '@/components/system';
import { movements } from '@/api/staff-movement.service';
import { Field } from './fields';
import {
  actionCta,
  actionDescription,
  actionTitle,
  isRevisionConflict,
  lagosDate,
  message,
} from './contract';

const reasonActions = new Set(['RETURN', 'DECLINE', 'CANCEL']);

export default function Decision({ record, action, onDone, onClose, onConflict }) {
  const isPayrollAuthorization =
    action === 'AUTHORIZE' && record.status === 'PENDING_HR_MANAGER_AUTHORIZATION' && record.crossSbu;
  const complexAction =
    isPayrollAuthorization || ['AUTHORIZE_RESUMPTION_DATE', 'CONFIRM_RESUMPTION'].includes(action);
  const today = lagosDate();
  const [values, setValues] = useState({ actualResumptionDate: today, confirmed: false });
  const [errors, setErrors] = useState({});
  const [confirm, setConfirm] = useState(!complexAction);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const lock = useRef(false);
  const actualDateValid = /^\d{4}-\d{2}-\d{2}$/.test(values.actualResumptionDate || '') && values.actualResumptionDate <= today;
  const late =
    action === 'CONFIRM_RESUMPTION' &&
    actualDateValid &&
    values.actualResumptionDate > record.expectedResumptionDate;
  const early =
    action === 'CONFIRM_RESUMPTION' &&
    actualDateValid &&
    values.actualResumptionDate < record.expectedResumptionDate;
  const commentsRequired =
    reasonActions.has(action) || action === 'AUTHORIZE_RESUMPTION_DATE' || late || (action === 'WITHDRAW' && record.legacy);
  const cta = actionCta(action, record);

  function validate() {
    const next = {};
    if (commentsRequired && !values.comments?.trim()) {
      next.comments = late ? 'Enter the reason for the late resumption.' : 'Enter a reason.';
    }
    if (isPayrollAuthorization && !values.confirmed) {next.confirmed = 'Confirm destination payroll readiness.';}
    if (isPayrollAuthorization && !/^\d{4}-\d{2}$/.test(values.payrollPeriod || '')) {
      next.payrollPeriod = 'Choose the first destination payroll month.';
    }
    if (action === 'AUTHORIZE_RESUMPTION_DATE' && !values.revisedResumptionDate) {
      next.revisedResumptionDate = 'Choose the authorized resumption date.';
    }
    if (action === 'CONFIRM_RESUMPTION') {
      if (!values.actualResumptionDate) {next.actualResumptionDate = 'Choose the actual resumption date.';}
      else if (values.actualResumptionDate > today) {
        next.actualResumptionDate = 'Actual resumption cannot be confirmed in advance. Choose today or an earlier date.';
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function review() {
    if (validate()) {setConfirm(true);}
  }

  async function send() {
    if (!validate() || lock.current) {return;}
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
      if (complexAction) {setConfirm(false);}
      if (isRevisionConflict(error)) {onConflict?.();}
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const destructive = ['WITHDRAW', 'DECLINE', 'CANCEL'].includes(action);
  const commentField = (
    <Field
      name="comments"
      title={late ? 'Late resumption reason' : reasonActions.has(action) ? 'Reason' : 'Comment (optional)'}
      type="textarea"
      value={values.comments}
      error={errors.comments}
      required={commentsRequired}
      onChange={(value) => setValues((current) => ({ ...current, comments: value }))}
    />
  );
  const dialog = (
    <ConfirmDialog
      open={confirm}
      onOpenChange={(open) => {
        setConfirm(open);
        if (!open && !complexAction) {onClose();}
      }}
      title={actionTitle(action, record)}
      description={actionDescription(action, record)}
      confirmLabel={cta}
      destructive={destructive}
      loading={busy}
      onConfirm={send}
    >
      {!complexAction && action !== 'ACCEPT' ? commentField : null}
      {failure && (
        <p role="alert" className="rounded-md border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {failure}
        </p>
      )}
    </ConfirmDialog>
  );

  if (!complexAction) {return dialog;}

  return (
    <section className="space-y-4 rounded-lg border bg-card p-4">
      <FormSection title={actionTitle(action, record)} description={actionDescription(action, record)}>
        {isPayrollAuthorization && (
          <>
            <div className="space-y-2 sm:col-span-2">
              <div className="flex items-start gap-2">
                <Checkbox
                  id="sm-payroll-ready"
                  checked={values.confirmed}
                  onCheckedChange={(checked) =>
                    setValues((current) => ({ ...current, confirmed: checked === true }))
                  }
                />
                <label htmlFor="sm-payroll-ready" className="text-sm">
                  I confirm that the destination SBU is ready to take payroll responsibility from the selected month.
                </label>
              </div>
              {errors.confirmed && <p className="text-xs text-danger">{errors.confirmed}</p>}
              <p className="text-xs text-muted-foreground">
                The originating SBU remains responsible for applicable earlier payroll periods. Readiness is revalidated at
                completion and cannot override a payroll conflict.
              </p>
            </div>
            <Field
              name="payrollPeriod"
              title="First destination payroll month"
              type="month"
              value={values.payrollPeriod}
              error={errors.payrollPeriod}
              required
              onChange={(value) => setValues((current) => ({ ...current, payrollPeriod: value }))}
            />
            {commentField}
          </>
        )}
        {action === 'AUTHORIZE_RESUMPTION_DATE' && (
          <>
            <Field
              name="revisedResumptionDate"
              title="Authorized early resumption date"
              type="date"
              value={values.revisedResumptionDate}
              error={errors.revisedResumptionDate}
              required
              onChange={(value) => setValues((current) => ({ ...current, revisedResumptionDate: value }))}
            />
            {commentField}
          </>
        )}
        {action === 'CONFIRM_RESUMPTION' && (
          <>
            <div className="rounded-md border bg-muted/30 p-3 text-sm sm:col-span-2">
              <p className="font-medium">Expected resumption date: {formatDate(record.expectedResumptionDate)}</p>
              <p className="mt-1 text-muted-foreground">
                Actual resumption cannot be confirmed in advance. Future dates are unavailable using the Africa/Lagos date.
              </p>
            </div>
            <Field
              name="actualResumptionDate"
              title="Actual resumption date"
              type="date"
              value={values.actualResumptionDate}
              error={errors.actualResumptionDate}
              required
              maxDate={today}
              hint={early ? 'This is earlier than expected and requires an existing HR early-resumption authorization.' : undefined}
              onChange={(value) => setValues((current) => ({ ...current, actualResumptionDate: value }))}
            />
            {late ? commentField : null}
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Confirmation updates the approved employee SBU, department and supervisor automatically. Historical payroll
              records remain with their original SBU, and all payroll safety checks must pass.
            </p>
          </>
        )}
      </FormSection>
      {failure && (
        <p role="alert" className="rounded-md border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {failure}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          Back to details
        </Button>
        <Button disabled={busy} onClick={review}>
          {cta}
        </Button>
      </div>
      {dialog}
    </section>
  );
}
