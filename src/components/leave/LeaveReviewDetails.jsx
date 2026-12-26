import { leaveService } from '@/api';
import { DetailList, StatusBadge, formatDate, formatDateRange } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { calculateBusinessDays, getLeaveTypeDisplay } from '@/utils/leaveCalculator';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

const getDocuments = (value) => {
  try {
    const documents = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(documents) ? documents.filter((document) => document && document.name) : [];
  } catch {
    return [];
  }
};

/**
 * Details of one leave request, with its documents and the employee's leave balances.
 * Pass `open` and `onOpenChange` to control it (clickable rows); without them it shows its own "View details" button.
 */
export default function LeaveReviewDetails({ request, open: controlledOpen, onOpenChange }) {
  const [ownOpen, setOwnOpen] = useState(false);
  const [balances, setBalances] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : ownOpen;
  const employeeId = request.employeeId;

  const loadBalances = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await leaveService.getLeaveBalance(employeeId);
      setBalances(response.data || []);
    } catch {
      setError("Leave balances couldn't load.");
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    if (open) loadBalances();
  }, [open, loadBalances]);

  const download = async (document) => {
    try {
      const file = await leaveService.downloadDocument(request.id, document.id);
      const url = URL.createObjectURL(file);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = document.name;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error("Couldn't download the document", { description: err?.message });
    }
  };

  const renderDocuments = (documents) =>
    documents.length ? (
      <ul className="flex flex-col gap-2">
        {documents.map((document, index) => (
          <li
            key={document.id ?? `${document.name}-${index}`}
            className="flex items-center justify-between gap-3 rounded-md border px-3 py-1.5"
          >
            <span className="min-w-0 truncate">{document.name}</span>
            {document.id ? (
              <Button variant="secondary" size="sm" aria-label={`Download ${document.name}`} onClick={() => download(document)}>
                Download
              </Button>
            ) : (
              <span className="shrink-0 text-xs text-muted-foreground">File unavailable</span>
            )}
          </li>
        ))}
      </ul>
    ) : null;

  const days = calculateBusinessDays(request.startDate, request.endDate, request.leave_period);

  return (
    <>
      {controlled ? null : (
        <Button size="sm" variant="outline" onClick={() => setOwnOpen(true)}>
          View details
        </Button>
      )}
      <Dialog open={open} onOpenChange={controlled ? onOpenChange : setOwnOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Leave request details</DialogTitle>
            <DialogDescription>{request.employee_name}</DialogDescription>
          </DialogHeader>
          <DetailList
            items={[
              { label: 'Leave type', value: getLeaveTypeDisplay(request.type) },
              { label: 'Status', value: <StatusBadge status={request.status} /> },
              { label: 'Dates', value: formatDateRange(request.startDate, request.endDate) },
              { label: 'Working days', value: days },
              { label: 'Requested', value: formatDate(request.createdAt) },
              { label: 'Reason', value: request.reason, wide: true },
              request.rejection_reason && { label: 'Rejection reason', value: request.rejection_reason, wide: true },
              { label: 'Handover notes', value: request.handover_notes, wide: true },
              { label: 'Supporting documents', value: renderDocuments(getDocuments(request.supporting_documents)), wide: true },
              { label: 'Handover documents', value: renderDocuments(getDocuments(request.handover_documents)), wide: true },
            ]}
          />
          <section className="space-y-2 border-t pt-4 text-sm">
            <h3 className="font-semibold">Leave balances</h3>
            {loading ? <Skeleton className="h-6 w-full" /> : null}
            {error ? (
              <div role="alert" className="flex flex-wrap items-center gap-3">
                <span>{error}</span>
                <Button variant="secondary" size="sm" onClick={loadBalances}>
                  Try again
                </Button>
              </div>
            ) : null}
            {!loading && !error && !balances.length ? <p className="text-muted-foreground">No leave balances found.</p> : null}
            {!loading && !error && balances.length ? (
              <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                {balances.map((balance) => (
                  <div key={balance.id} className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">{getLeaveTypeDisplay(balance.leaveType)}</dt>
                    <dd className="tabular-nums">{balance.remainingDays} days left</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </section>
        </DialogContent>
      </Dialog>
    </>
  );
}
