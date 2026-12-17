import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, DataPanel, RowActions, StatusBadge, formatDate } from '@/components/system';
import { movements } from '@/api/staff-movement.service';
import { Field } from './fields';
import { lagosDate, message } from './contract';
import { useRead } from './useRead';

export default function Configuration({ o }) {
  const state = useRead(() => movements.config('GET', 'hrScopes'), []);
  const [form, setForm] = useState({ authority: 'HR_OFFICER', companyId: '', startsOn: lagosDate(), endsOn: '' });
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const [revoke, setRevoke] = useState(null);
  const grants = state.data || [];
  const companyName = (id) => id == null ? 'Group-wide' : o.companies?.find((company) => company.id === Number(id))?.name || 'SBU #' + id;

  async function create() {
    const next = {};
    if (!Number(form.userId)) {next.userId = 'Enter the HR user ID.';}
    if (!form.companyId && form.companyId !== 'GROUP') {next.companyId = 'Select an organizational scope.';}
    if (!form.startsOn) {next.startsOn = 'Choose the start date.';}
    setErrors(next);
    if (Object.keys(next).length) {return;}
    setBusy(true);
    setFailure('');
    try {
      await movements.config('POST', 'hrScopes', {
        userId: Number(form.userId),
        authority: form.authority,
        companyId: form.companyId === 'GROUP' ? null : Number(form.companyId),
        startsOn: form.startsOn,
        endsOn: form.endsOn || null,
      });
      toast.success('HR scope granted');
      setForm({ authority: 'HR_OFFICER', companyId: '', startsOn: lagosDate(), endsOn: '' });
      state.reload();
    } catch (error) {
      setFailure(message(error));
    } finally {
      setBusy(false);
    }
  }

  async function confirmRevoke() {
    setBusy(true);
    try {
      await movements.config('POST', 'hrScopes/' + revoke.id + '/revoke');
      toast('HR scope revoked');
      setRevoke(null);
      state.reload();
    } catch (error) {
      setFailure(message(error));
      setRevoke(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-lg border bg-card p-4">
        <div><h2 className="text-section-title font-semibold">Grant HR organizational scope</h2><p className="text-sm text-muted-foreground">A matching HR permission and explicit scope are both required. Configuration access alone does not grant request access.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="userId" title="HR user ID" type="number" value={form.userId} error={errors.userId} required onChange={(value) => setForm((current) => ({ ...current, userId: value }))} />
          <Field name="authority" title="Authority" value={form.authority} options={[{ id: 'HR_OFFICER', name: 'HR Officer' }, { id: 'HR_MANAGER', name: 'HR Manager' }]} required onChange={(value) => setForm((current) => ({ ...current, authority: value }))} />
          <Field name="companyId" title="Organizational scope" value={form.companyId} options={[{ id: 'GROUP', name: 'Group-wide (platform admin only)' }, ...(o.companies || [])]} error={errors.companyId} required onChange={(value) => setForm((current) => ({ ...current, companyId: value }))} />
          <Field name="startsOn" title="Starts on" type="date" value={form.startsOn} error={errors.startsOn} required onChange={(value) => setForm((current) => ({ ...current, startsOn: value }))} />
          <Field name="endsOn" title="Ends on" type="date" value={form.endsOn} onChange={(value) => setForm((current) => ({ ...current, endsOn: value }))} />
        </div>
        {failure && <p role="alert" className="text-sm text-danger">{failure}</p>}
        <div className="flex justify-end"><Button disabled={busy} onClick={create}>Grant scope</Button></div>
      </section>
      <DataPanel loading={state.loading} error={state.error} onRetry={state.reload} isEmpty={!grants.length} empty={{ title: 'No HR scope grants', description: 'Explicit Staff Movement HR grants will appear here.' }}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr><th className="p-3 font-medium">User</th><th className="p-3 font-medium">Authority</th><th className="p-3 font-medium">Scope</th><th className="p-3 font-medium">Dates</th><th className="p-3 font-medium">Status</th><th className="p-3 font-medium">Actions</th></tr></thead>
            <tbody>{grants.map((grant) => <tr key={grant.id} className="border-t"><td className="p-3">User #{grant.userId}</td><td className="p-3">{grant.authority === 'HR_MANAGER' ? 'HR Manager' : 'HR Officer'}</td><td className="p-3">{companyName(grant.companyId)}</td><td className="p-3 tabular-nums">{formatDate(grant.startsOn)} – {grant.endsOn ? formatDate(grant.endsOn) : 'No end date'}</td><td className="p-3"><StatusBadge status={grant.active ? 'ACTIVE' : 'INACTIVE'} /></td><td className="p-3"><RowActions items={grant.active ? [{ label: 'Revoke scope…', destructive: true, onSelect: () => setRevoke(grant) }] : []} /></td></tr>)}</tbody>
          </table>
        </div>
      </DataPanel>
      <ConfirmDialog open={!!revoke} onOpenChange={(open) => !open && setRevoke(null)} title="Revoke this HR scope?" description="The user will lose this organizational authority immediately. Historical decisions remain available." confirmLabel="Revoke scope" destructive loading={busy} onConfirm={confirmRevoke} />
    </div>
  );
}
