import { apiClient, apiRoutes } from '@/api';
import { ConfirmDialog, DataPanel, DetailList, PageHeader, StatusBadge, formatDate } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLoad } from '@/hooks/use-load';
import { logger } from '@/utils';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { ExitForm } from './ExitForm';
import { ASSET_RETURN_LABELS, HANDOVER_LABELS } from './exit.constants';

const CLEARANCES = [
  ['itAdminClearance', 'IT/Admin'],
  ['supervisorClearance', 'Supervisor'],
  ['financeClearance', 'Finance'],
  ['hrClearance', 'HR'],
];

const normalizeStatus = (value) => (value || '').toString().toLowerCase();
const isDecided = (value) => ['approved', 'rejected'].includes(normalizeStatus(value));

const decisionStatus = (request, recorded) => {
  if (recorded) return recorded;
  return isDecided(request.status) ? normalizeStatus(request.status) : 'pending';
};

const itStatus = (request) => {
  if (request.itClearanceStatus) return request.itClearanceStatus;
  if (CLEARANCES.every(([field]) => request[field]) || normalizeStatus(request.status) === 'approved') return 'cleared';
  return normalizeStatus(request.status) === 'rejected' ? 'rejected' : 'pending';
};

// HR decision, IT clearance and final approval, each with the date it was recorded.
const getApprovals = (request) => {
  const hr = decisionStatus(request, request.hrApprovalStatus);
  const it = itStatus(request);
  const final = decisionStatus(request, request.finalApprovalStatus);
  return [
    {
      title: 'HR department',
      status: hr,
      date: request.hrApprovalDate || (isDecided(hr) ? request.updatedAt : null),
      note: request.hrComments,
    },
    {
      title: 'IT and assets',
      status: it,
      date: request.itClearanceDate || (normalizeStatus(it) === 'cleared' ? request.updatedAt : null),
      note: request.itComments,
    },
    {
      title: 'Final approval',
      status: final,
      date: request.finalApprovalDate || (isDecided(final) ? request.updatedAt : null),
      note: request.finalApprovalBy ? `By ${request.finalApprovalBy}` : null,
    },
  ];
};

function StatusSelect({ label, value, options, onChange }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(options).map(([key, optionLabel]) => (
          <SelectItem key={key} value={key}>
            {optionLabel}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function ExitManagement({ employee, isHrAdmin = false, onUpdate }) {
  const [showForm, setShowForm] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingHandoverStatus, setPendingHandoverStatus] = useState(null);

  const {
    data: exitsData,
    loading,
    error: loadError,
    reload,
  } = useLoad(useCallback(() => apiClient.get(apiRoutes.GetExitsByEmployee(employee.id)), [employee.id]));
  const requests = Array.isArray(exitsData?.data) ? exitsData.data : [];
  const activeRequest = requests.find((request) => !['completed', 'withdrawn', 'rejected'].includes(request.status));
  // Keeps the checklist in place while an update is confirmed.
  const loadData = () => reload({ silent: true });

  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      await apiClient.delete(apiRoutes.DeleteExit(activeRequest.id));
      toast('Exit request deleted');
      setShowDelete(false);
      loadData();
      onUpdate?.();
    } catch (error) {
      logger.error({ caller: 'Delete exit request', payload: error });
      toast.error("Couldn't delete the exit request", { description: error?.message });
    } finally {
      setIsDeleting(false);
    }
  };

  const updateRequest = async (changes, name) => {
    try {
      await apiClient.put(apiRoutes.UpdateExit(activeRequest.id), changes);
      toast.success(`${name} updated`);
      loadData();
    } catch (error) {
      logger.error({ caller: 'Update exit request', payload: error });
      toast.error(`Couldn't update the ${name.toLowerCase()}`, { description: error?.message });
    }
  };

  const handleHandoverStatus = (value) => {
    if (value === 'yes') updateRequest({ handoverStatus: value }, 'Handover status');
    else setPendingHandoverStatus(value);
  };

  const confirmHandoverStatus = () => {
    updateRequest({ handoverStatus: pendingHandoverStatus }, 'Handover status');
    setPendingHandoverStatus(null);
  };

  const handoverStatus = activeRequest?.handoverStatus || 'in_progress';
  const assetStatus = activeRequest?.assetReturnStatus || 'pending_return';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exit management"
        description="Submit and track your offboarding process."
        // Hidden until the exit records are known, so a failed load can't lead to a second request.
        actions={exitsData && !activeRequest ? <Button onClick={() => setShowForm(true)}>Start exit request</Button> : null}
      />

      {activeRequest ? (
        <section className="rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-base font-semibold">Your exit request</h2>
              <StatusBadge status={activeRequest.status} />
            </div>
            {!['approved', 'completed'].includes(activeRequest.status) ? (
              <Button variant="secondary" size="sm" onClick={() => setShowDelete(true)}>
                Delete request…
              </Button>
            ) : null}
          </div>

          <div className="space-y-6 p-4 sm:p-6">
            <DetailList
              className="lg:grid-cols-3"
              items={[
                { label: 'Submitted', value: formatDate(activeRequest.resignationDate) },
                { label: 'Proposed last day', value: formatDate(activeRequest.lastWorkingDate) },
                { label: 'Notice period', value: `${activeRequest.noticePeriod} days` },
                {
                  label: 'Handover status',
                  value: isHrAdmin ? (
                    <StatusSelect
                      label="Handover status"
                      value={handoverStatus}
                      options={HANDOVER_LABELS}
                      onChange={handleHandoverStatus}
                    />
                  ) : (
                    HANDOVER_LABELS[handoverStatus]
                  ),
                },
                { label: 'Handover recipient', value: activeRequest.handoverRecipientName },
                {
                  label: 'Experience rating',
                  value: activeRequest.overallExperienceRating ? `${activeRequest.overallExperienceRating} of 5` : null,
                },
                {
                  label: 'Asset return status',
                  value: isHrAdmin ? (
                    <StatusSelect
                      label="Asset return status"
                      value={assetStatus}
                      options={ASSET_RETURN_LABELS}
                      onChange={(value) => updateRequest({ assetReturnStatus: value }, 'Asset return status')}
                    />
                  ) : (
                    ASSET_RETURN_LABELS[assetStatus]
                  ),
                },
                { label: 'Items to return', value: activeRequest.assetsToReturn || 'None listed' },
              ]}
            />

            <div className="space-y-4 border-t pt-5">
              <h3 className="text-sm font-semibold">Approval and clearance</h3>
              <ul className="grid gap-4 md:grid-cols-3">
                {getApprovals(activeRequest).map(({ title, status, date, note }) => (
                  <li key={title} className="space-y-2 rounded-lg border p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{title}</span>
                      <StatusBadge status={status} />
                    </div>
                    {date ? <p className="text-muted-foreground">{formatDate(date)}</p> : null}
                    {note ? <p className="whitespace-pre-wrap break-words">{note}</p> : null}
                  </li>
                ))}
              </ul>
              <fieldset className="rounded-lg border p-4">
                <legend className="px-1 text-sm font-medium">Clearance departments</legend>
                <div className="grid gap-3 text-sm sm:grid-cols-2">
                  {CLEARANCES.map(([field, label]) => (
                    <label key={field} className="flex items-center gap-2">
                      <Checkbox
                        checked={Boolean(activeRequest[field])}
                        disabled={!isHrAdmin}
                        onCheckedChange={(checked) => updateRequest({ [field]: Boolean(checked) }, `${label} clearance`)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
                {!isHrAdmin ? <p className="mt-3 text-xs text-muted-foreground">HR Officers update clearances.</p> : null}
              </fieldset>
            </div>
          </div>
        </section>
      ) : (
        <DataPanel
          loading={loading}
          error={loadError}
          onRetry={reload}
          isEmpty
          empty={{ title: 'No active exit request', description: 'You have not started an exit process.' }}
        />
      )}

      {showForm ? (
        <ExitForm
          open
          onOpenChange={setShowForm}
          onSubmitted={() => {
            setShowForm(false);
            loadData();
            onUpdate?.();
          }}
          employee={employee}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingHandoverStatus)}
        onOpenChange={(open) => !open && setPendingHandoverStatus(null)}
        title={`Set handover to "${HANDOVER_LABELS[pendingHandoverStatus] ?? ''}"?`}
        description="The handover must be completed with the supervisor before the last working day."
        confirmLabel="Update status"
        onConfirm={confirmHandoverStatus}
      />

      <ConfirmDialog
        open={showDelete}
        onOpenChange={setShowDelete}
        title="Delete this exit request?"
        description="Your resignation will be withdrawn from review. This can't be undone."
        cancelLabel="Keep request"
        confirmLabel="Delete request"
        destructive
        loading={isDeleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
