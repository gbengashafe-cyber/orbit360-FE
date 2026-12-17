import { useEffect, useState } from 'react';
import { leaveService } from '@/api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { showToast } from '@/utils/toast';
import LeaveReviewDetails from './LeaveReviewDetails';

export default function EmployeeLeaveRequests() {
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [cancelling, setCancelling] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    leaveService
      .getLeaves(page, 25)
      .then((result) => {
        if (cancelled) {return;}
        if (!result.data?.length && page > 1) {
          setPage(page - 1);
          return;
        }
        setRequests(result.data || []);
        setPages(Math.max(result.pagination?.pages || 1, 1));
      })
      .catch((err) => {
        if (!cancelled) {
          setRequests([]);
          setError(err.message || 'Unable to load leave requests.');
        }
      })
      .finally(() => {
        if (!cancelled) {setLoading(false);}
      });
    return () => {
      cancelled = true;
    };
  }, [page, refresh]);

  const cancelRequest = async () => {
    if (!cancelling) {return;}
    setLoading(true);
    try {
      await leaveService.deleteLeave(cancelling.id);
      setCancelling(null);
      showToast.success('Leave request cancelled successfully', 'Success');
      setRefresh((value) => value + 1);
    } catch (err) {
      showToast.error(err.message || 'Unable to cancel the request', 'Error');
      setLoading(false);
    }
  };

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Employee leave requests</h2>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {loading && <p role="status">Loading leave requests…</p>}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Employee</TableHead>
            <TableHead>Dates</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Reason</TableHead>
            <TableHead>Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map((request) => (
            <TableRow key={request.id}>
              <TableCell>
                {request.employee?.firstName} {request.employee?.lastName}
              </TableCell>
              <TableCell>
                {new Date(request.startDate).toLocaleDateString()} – {new Date(request.endDate).toLocaleDateString()}
              </TableCell>
              <TableCell>{request.status}</TableCell>
              <TableCell>{request.reason || '—'}</TableCell>
              <TableCell>
                <LeaveReviewDetails
                  request={{
                    ...request,
                    employee_name: `${request.employee?.firstName || ''} ${request.employee?.lastName || ''}`,
                  }}
                />
                {request.status !== 'approved' && (
                  <Button type="button" variant="outline" disabled={loading} onClick={() => setCancelling(request)}>
                    Cancel request
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
          {!loading && !error && !requests.length && (
            <TableRow>
              <TableCell colSpan={5}>No leave requests found.</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="outline" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </Button>
        <span>
          Page {page} of {pages}
        </span>
        <Button type="button" variant="outline" disabled={loading || page >= pages} onClick={() => setPage(page + 1)}>
          Next
        </Button>
      </div>
      <Dialog
        open={!!cancelling}
        onOpenChange={(open) => {
          if (!open) {setCancelling(null);}
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel leave request</DialogTitle>
            <DialogDescription>Cancel request #{cancelling?.id}?</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCancelling(null)}>
              Keep request
            </Button>
            <Button type="button" variant="destructive" disabled={loading} onClick={cancelRequest}>
              Cancel request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
