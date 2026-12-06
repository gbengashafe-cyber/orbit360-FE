import LeaveReviewDetails from '@/components/leave/LeaveReviewDetails';
import { EmptyState, StatusBadge, formatDate, formatDateRange } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { calculateBusinessDays, getLeaveTypeDisplay } from '@/utils/leaveCalculator';
import { XCircle } from 'lucide-react';
import { NON_DELETABLE_STATUSES } from './constants';

export function LeaveRequestsTable({ requests, isLoading, isError, employeeName, onDelete }) {
  let body;

  if (isLoading) {
    body = <div className="text-center p-8">Loading leave requests...</div>;
  } else if (isError) {
    body = (
      <p role="alert" className="p-8 text-center text-sm text-destructive">
        Unable to load leave requests.
      </p>
    );
  } else if (requests.length === 0) {
    body = <EmptyState title="No leave history" description="You haven't submitted any leave requests yet." />;
  } else {
    body = (
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Leave Type</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead>Days</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Applied On</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((request) => (
              <TableRow key={request.id}>
                <TableCell className="capitalize">{getLeaveTypeDisplay(request.type)}</TableCell>
                <TableCell>{formatDateRange(new Date(request.startDate), new Date(request.endDate))}</TableCell>
                <TableCell>{calculateBusinessDays(request.startDate, request.endDate, request.period)}</TableCell>
                <TableCell>
                  <StatusBadge status={request.status} />
                </TableCell>
                <TableCell>{formatDate(request.createdAt)}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <LeaveReviewDetails request={{ ...request, employee_name: employeeName }} />
                    {!NON_DELETABLE_STATUSES.includes(request.status) && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 border-red-300 hover:bg-red-50"
                        onClick={() => onDelete(request.id)}
                      >
                        <XCircle className="w-4 h-4 mr-1" />
                        Delete
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <Card>
      <CardContent className="pt-6">{body}</CardContent>
    </Card>
  );
}
