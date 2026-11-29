import { Link } from 'react-router';
import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { FormSection, ConfirmDialog } from '@/components/system';
import { movements } from '@/api/staff-movement.service';
import { Field } from './fields';
import { label, findings, reasonRequired, message } from './contract';
export default function Decision({ record: r, action, o, onDone, onClose, onConflict }) {
  const [values, setValues] = useState({}),
    [errors, setErrors] = useState({}),
    [confirm, setConfirm] = useState(action === 'WITHDRAW'),
    [busy, setBusy] = useState(false),
    [failure, setFailure] = useState('');
  const lock = useRef(false),
    fields = findings(action, r),
    required = reasonRequired(action, r.status);
  const reason = ['CANCEL', 'RESOLVE', 'DECLINE', 'OBJECT'].includes(action) ? 'Recorded reason' : 'Comments';
  function review() {
    const errors = {};
    for (const k of [...fields, ...(required ? ['comments'] : []), ...(action === 'ASSIGN_HR' ? ['hrUserId'] : [])])
      if (!values[k]?.trim()) errors[k] = 'Complete this field.';
    setErrors(errors);
    if (!Object.keys(errors).length) setConfirm(true);
  }
  async function send() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await movements.act(r.id, {
        revision: r.revision,
        action,
        comments: values.comments || undefined,
        hrUserId: values.hrUserId ? Number(values.hrUserId) : undefined,
        evidence: fields.length ? Object.fromEntries(fields.map((k) => [k, values[k]])) : undefined,
      });
      onDone();
    } catch (e) {
      setFailure(message(e));
      setConfirm(false);
      if (/stale|concurrent|authority|unavailable for this actor/i.test(message(e))) onConflict();
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const control = (k, props) => (
    <Field key={k} name={k} value={values[k]} error={errors[k]} onChange={(v) => setValues({ ...values, [k]: v })} {...props} />
  );
  return (
    <section className="space-y-4 rounded-lg border bg-card p-4">
      <FormSection title={label(action)} description={'Request revision ' + r.revision}>
        {fields.map((k) =>
          control(k, {
            required: true,
            type: ['earliestRelease', 'resumption', 'handoverDeadline'].includes(k) ? 'date' : 'textarea',
          }),
        )}
        {action === 'ASSIGN_HR' && control('hrUserId', { title: 'Independent HR reviewer', required: true, options: o.users })}
        {control('comments', { title: reason, type: 'textarea', required })}
      </FormSection>
      {failure && (
        <p role="alert">
          {failure}{' '}
          {o.configure && /workflow/i.test(failure) && (
            <Link to="/staff-movement?view=configuration" className="text-primary">
              Open configuration
            </Link>
          )}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Back to details
        </Button>
        <Button onClick={review}>Review decision</Button>
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={action === 'WITHDRAW' ? 'Discard this draft?' : label(action) + ' this request?'}
        description={
          action === 'APPROVE'
            ? 'Approval records this decision. Employee assignments and payroll take effect only through a later implementation process.'
            : 'Your decision will be recorded in the request history.'
        }
        confirmLabel={action === 'WITHDRAW' ? 'Discard Draft' : label(action)}
        destructive={['CANCEL', 'WITHDRAW', 'DECLINE'].includes(action)}
        loading={busy}
        onConfirm={send}
      />
    </section>
  );
}
