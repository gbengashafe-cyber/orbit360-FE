import { complaintService } from '@/api';
import { PaginationIconsOnly } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { DataPanel, PageHeader } from '@/components/system';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLoad } from '@/hooks/use-load';
import { format } from 'date-fns';
import { Eye, RefreshCw } from 'lucide-react';
import { useCallback, useState } from 'react';
import { complaintTypeLabel } from './complaint.constants';
import { ComplaintDetails, ComplaintStatusBadge, UrgencyBadge } from './complaint-details';
import { ComplaintFormDialog } from './complaint-form-dialog';

// Employee Portal: the logged-in employee's own complaints.
export default function StaffComplaints() {
  const [showForm, setShowForm] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [rows, setRows] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  const {
    data,
    loading,
    error: loadError,
    reload: loadData,
  } = useLoad(useCallback(() => complaintService.getMyComplaints({ page: currentPage, rows }), [currentPage, rows]));
  const complaints = data?.data ?? [];
  const total = data?.pagination?.total ?? 0;
  const pages = data?.pagination?.pages || 1;

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <PageHeader title="Staff complaints" description="Report workplace issues and track the progress of your complaints." />
          <div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={() => loadData()} disabled={loading} aria-label="Refresh complaints" title="Refresh complaints">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
            {total > 0 ? (
              <Button
                onClick={() => setShowForm(true)}
              >
                Submit Complaint
              </Button>
            ) : null}
          </div>
        </div>

        <ComplaintFormDialog
          open={showForm}
          onOpenChange={setShowForm}
          onSuccess={() => {
            setCurrentPage(1);
            loadData();
          }}
        />

        <DataPanel
          loading={loading}
          error={loadError}
          onRetry={loadData}
          isEmpty={!complaints.length}
          empty={{
            title: 'No complaints submitted',
            description: "You haven't submitted any complaints yet.",
            action: <Button onClick={() => setShowForm(true)}>Submit your first complaint</Button>,
          }}
          footer={
            <div className="px-4 py-6">
              <PaginationIconsOnly
                setCurrentPage={setCurrentPage}
                setRows={setRows}
                rows={rows}
                pages={pages}
                currentPage={currentPage}
              />
            </div>
          }
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Complaint ID</TableHead>
                <TableHead>Complaint Type</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Urgency</TableHead>
                <TableHead>Date Submitted</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {complaints.map((complaint) => (
                <TableRow key={complaint.id}>
                  <TableCell className="font-medium whitespace-nowrap">{complaint.reference}</TableCell>
                  <TableCell>{complaintTypeLabel(complaint.complaintType)}</TableCell>
                  <TableCell className="max-w-64 truncate">{complaint.title}</TableCell>
                  <TableCell>
                    <ComplaintStatusBadge status={complaint.status} audience="employee" />
                  </TableCell>
                  <TableCell>
                    <UrgencyBadge value={complaint.severity} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {complaint.submittedAt ? format(new Date(complaint.submittedAt), 'dd-MMM-yyyy') : '—'}
                  </TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" onClick={() => setViewing(complaint)}>
                      <Eye className="w-4 h-4 mr-1" />
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataPanel>
      </div>

      <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Complaint {viewing?.reference}</DialogTitle>
            <DialogDescription>Details and current progress of your complaint.</DialogDescription>
          </DialogHeader>
          <ComplaintDetails complaint={viewing} audience="employee" />
        </DialogContent>
      </Dialog>
    </div>
  );
}
