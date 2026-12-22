import { useEffect, useMemo, useState } from 'react';
import { leaveService } from '@/api';
import { useGlobalContext } from '@/state/context';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import {
  ConfirmDialog,
  DataPanel,
  FormField,
  PageHeader,
  RowActions,
  StatCard,
  StatusBadge,
  formatDate,
  formatDateRange,
} from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { calculateBusinessDays } from '@/utils/leaveCalculator';

const normalizeStatus = (status) => String(status || '').toUpperCase();
const employeeName = (request) => {
  const employee = request.employee;
  return employee ? `${employee.firstName || ''} ${employee.lastName || ''}`.trim() : 'Employee unavailable';
};
const parseDocuments = (value) => {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function LeaveApprovalsPage() {
  const { currentUser } = useGlobalContext();
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [selectedLeave, setSelectedLeave] = useState(null);
  const [decision, setDecision] = useState(null);
  const [decisionReason, setDecisionReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [filterStatus, setFilterStatus] = useState('pending');
  const currentEmployeeId = Number(currentUser?.employeeData?.id);

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await leaveService.getLeaves(1, 100);
      setLeaveRequests(response?.data || response || []);
    } catch (error) {
      setLoadError(error?.message || 'Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const canDecide = (request) =>
    normalizeStatus(request.status) === 'PENDING_APPROVAL' &&
    Number(request.employee?.supervisorId ?? request.employee?.supervisor_id) === currentEmployeeId;

  const filteredRequests = useMemo(
    () =>
      leaveRequests.filter((request) => {
        if (filterStatus === 'all') return true;
        if (filterStatus === 'pending') return normalizeStatus(request.status) === 'PENDING_APPROVAL';
        return normalizeStatus(request.status) === filterStatus.toUpperCase();
      }),
    [filterStatus, leaveRequests],
  );

  const counts = useMemo(
    () => ({
      pending: leaveRequests.filter((request) => normalizeStatus(request.status) === 'PENDING_APPROVAL').length,
      approved: leaveRequests.filter((request) => normalizeStatus(request.status) === 'APPROVED').length,
      rejected: leaveRequests.filter((request) => normalizeStatus(request.status) === 'REJECTED').length,
    }),
    [leaveRequests],
  );

  const openDecision = (request, action) => {
    setSelectedLeave(request);
    setDecision(action);
    setDecisionReason('');
  };

  const confirmDecision = async () => {
    if (!selectedLeave || !decision) return;
    if (decision === 'rejected' && !decisionReason.trim()) return;
    setIsProcessing(true);
    try {
      if (decision === 'approved') {
        await leaveService.approveLeave(selectedLeave.id);
      } else {
        await leaveService.rejectLeave(selectedLeave.id, decisionReason.trim());
      }
      await loadData();
      toast.success(`Leave request ${decision}`);
      setDecision(null);
      setSelectedLeave(null);
      setDecisionReason('');
    } catch (error) {
      toast.error("Couldn't record the leave decision", { description: error?.message });
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadDocument = async (document) => {
    if (!selectedLeave?.id || !document?.id) return;
    try {
      const file = await leaveService.downloadDocument(selectedLeave.id, document.id);
      const url = URL.createObjectURL(file);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = document.name || 'leave-document';
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error("Couldn't download the leave document", { description: error?.message });
    }
  };

  const openDetails = (request) => setSelectedLeave(request);
  const closeDetails = () => {
    if (!decision) setSelectedLeave(null);
  };
  const supportingDocuments = parseDocuments(selectedLeave?.supporting_documents);
  const handoverDocuments = parseDocuments(selectedLeave?.handover_documents);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Leave approvals"
        description="Review leave requests available through your reporting relationship or HR access."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pending approvals" value={counts.pending} tone="pending" />
        <StatCard label="Approved" value={counts.approved} tone="success" />
        <StatCard label="Rejected" value={counts.rejected} tone="danger" />
        <StatCard label="Total requests" value={leaveRequests.length} />
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <DataPanel
            title="Leave requests"
            count={filteredRequests.length}
            loading={loading}
            error={loadError}
            onRetry={loadData}
            isEmpty={!filteredRequests.length}
            empty={{ title: 'No leave requests', description: 'There are no requests to review with this filter.' }}
            toolbar={
              <Tabs value={filterStatus} onValueChange={setFilterStatus}>
                <TabsList className="flex h-auto flex-wrap justify-start">
                  <TabsTrigger value="pending">Pending</TabsTrigger>
                  <TabsTrigger value="approved">Approved</TabsTrigger>
                  <TabsTrigger value="rejected">Rejected</TabsTrigger>
                  <TabsTrigger value="all">All requests</TabsTrigger>
                </TabsList>
              </Tabs>
            }
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Leave type</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRequests.map((request) => (
                  <TableRow
                    key={request.id}
                    className="cursor-pointer"
                    tabIndex={0}
                    onClick={() => openDetails(request)}
                    onKeyDown={(event) => event.key === 'Enter' && openDetails(request)}
                  >
                    <TableCell className="font-medium">{employeeName(request)}</TableCell>
                    <TableCell className="capitalize">{String(request.type || '').replaceAll('_', ' ')}</TableCell>
                    <TableCell>{formatDateRange(request.startDate, request.endDate)}</TableCell>
                    <TableCell className="tabular-nums">
                      {calculateBusinessDays(request.startDate, request.endDate, request.leave_period)}
                    </TableCell>
                    <TableCell><StatusBadge status={request.status} /></TableCell>
                    <TableCell>
                      <RowActions
                        ariaLabel={`Actions for ${employeeName(request)}`}
                        items={[
                          { label: 'View details', onSelect: () => openDetails(request) },
                          { label: 'Approve', onSelect: () => openDecision(request, 'approved'), hidden: !canDecide(request) },
                          {
                            label: 'Reject…',
                            onSelect: () => openDecision(request, 'rejected'),
                            hidden: !canDecide(request),
                            destructive: true,
                          },
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataPanel>
        </CardContent>
      </Card>

      <Dialog open={Boolean(selectedLeave) && !decision} onOpenChange={(open) => !open && closeDetails()}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Leave request details</DialogTitle>
            <DialogDescription>{selectedLeave ? employeeName(selectedLeave) : ''}</DialogDescription>
          </DialogHeader>
          {selectedLeave ? (
            <div className="space-y-5">
              <dl className="grid gap-4 rounded-lg border bg-gray-50 p-4 sm:grid-cols-2">
                <div><dt className="text-caption text-muted-foreground">Leave type</dt><dd className="capitalize">{selectedLeave.type?.replaceAll('_', ' ')}</dd></div>
                <div><dt className="text-caption text-muted-foreground">Status</dt><dd><StatusBadge status={selectedLeave.status} /></dd></div>
                <div><dt className="text-caption text-muted-foreground">Dates</dt><dd>{formatDateRange(selectedLeave.startDate, selectedLeave.endDate)}</dd></div>
                <div><dt className="text-caption text-muted-foreground">Submitted</dt><dd>{formatDate(selectedLeave.createdAt)}</dd></div>
                <div className="sm:col-span-2"><dt className="text-caption text-muted-foreground">Reason</dt><dd className="whitespace-pre-wrap">{selectedLeave.reason || '—'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-caption text-muted-foreground">Handover note</dt><dd className="whitespace-pre-wrap">{selectedLeave.handover_notes || '—'}</dd></div>
              </dl>
              {[['Supporting documents', supportingDocuments], ['Handover documents', handoverDocuments]].map(([label, documents]) =>
                documents.length ? (
                  <section key={label} className="space-y-2">
                    <h3 className="text-card-title">{label}</h3>
                    {documents.map((document, index) => (
                      <div key={document.id || index} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
                        <span className="min-w-0 truncate text-sm">{document.name || `Document ${index + 1}`}</span>
                        <Button variant="secondary" size="sm" disabled={!document.id} onClick={() => downloadDocument(document)}>Download</Button>
                      </div>
                    ))}
                  </section>
                ) : null,
              )}
              {canDecide(selectedLeave) ? (
                <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
                  <Button variant="secondary" onClick={() => openDecision(selectedLeave, 'rejected')}>Reject…</Button>
                  <Button onClick={() => openDecision(selectedLeave, 'approved')}>Approve</Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(decision)}
        onOpenChange={(open) => {
          if (!open) {
            setDecision(null);
            setDecisionReason('');
          }
        }}
        title={decision === 'approved' ? 'Approve this leave request?' : 'Reject this leave request?'}
        description={
          decision === 'approved'
            ? 'The employee will be notified and the decision will be saved immediately.'
            : 'The employee will be notified with your reason.'
        }
        confirmLabel={decision === 'approved' ? 'Approve request' : 'Reject request'}
        destructive={decision === 'rejected'}
        loading={isProcessing}
        confirmDisabled={decision === 'rejected' && !decisionReason.trim()}
        onConfirm={confirmDecision}
      >
        {decision === 'rejected' ? (
          <FormField label="Reason for rejection" htmlFor="leave-rejection-reason" required>
            <Textarea
              id="leave-rejection-reason"
              value={decisionReason}
              onChange={(event) => setDecisionReason(event.target.value)}
              placeholder="Explain why this request cannot be approved"
            />
          </FormField>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
