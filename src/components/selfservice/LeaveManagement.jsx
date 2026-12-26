import { departmentService, leaveService } from '@/api';
import LeaveReviewDetails from '@/components/leave/LeaveReviewDetails';
import {
  ConfirmDialog,
  DataPanel,
  PageHeader,
  RowActions,
  StatCard,
  StatusBadge,
  formatDate,
  formatDateRange,
  rowOpenProps,
} from '@/components/system';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { calculateBusinessDays, getLeaveTypeDisplay } from '@/utils/leaveCalculator';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { LeaveForm } from './LeaveForm';

// Must match the backend defaults.
const DEFAULT_LEAVE_ENTITLEMENTS = {
  annual: 15,
  sick: 5,
  maternity: 90,
  paternity: 5,
  compassionate: 5,
  study: 5,
  unpaid: 0,
  casual: 5,
};

const statusOf = (request) => String(request.status ?? '').toLowerCase();
const canDelete = (request) => !['approved', 'cancelled'].includes(statusOf(request));
const daysOf = (request) => calculateBusinessDays(request.startDate, request.endDate, request.leave_period);

const approvedDays = (requests, types) =>
  requests
    .filter((request) => statusOf(request) === 'approved' && types.includes(String(request.type).toLowerCase()))
    .reduce((total, request) => total + daysOf(request), 0);

export default function LeaveManagement({ employee, onUpdate }) {
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [leaveBalance, setLeaveBalance] = useState(0);
  const [leaveBalanceByType, setLeaveBalanceByType] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [leaveToDelete, setLeaveToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const departmentId = employee.department?.id;

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [leavesData, balanceData, departmentData] = await Promise.all([
        leaveService.getLeavesByEmployee(employee.id, 1, 100),
        leaveService.getLeaveBalance(employee.id),
        departmentId
          ? departmentService.getDepartmentEmployees({ id: departmentId, page: 1, rows: 100 }, { signal: null })
          : Promise.resolve(null),
      ]);

      const requests = leavesData?.data || [];
      const balances = balanceData?.data || [];
      setLeaveRequests(requests);
      setEmployees(departmentData?.data?.employees || []);

      if (balances.length) {
        setLeaveBalanceByType(balances);
        const annual = balances.find((balance) => ['annual', 'vacation'].includes(balance.leaveType));
        setLeaveBalance(annual?.remainingDays ?? 0);
      } else {
        const types = [...new Set(requests.map((request) => request.type))];
        setLeaveBalanceByType(
          types.map((type) => ({
            id: type,
            leaveType: type,
            totalDays: DEFAULT_LEAVE_ENTITLEMENTS[type] || DEFAULT_LEAVE_ENTITLEMENTS.annual,
          })),
        );
      }
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, [employee.id, departmentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const usage = useMemo(
    () =>
      leaveBalanceByType.map((balance) => ({
        id: balance.id,
        type: balance.leaveType,
        total: balance.totalDays,
        used: approvedDays(leaveRequests, [String(balance.leaveType).toLowerCase()]),
      })),
    [leaveBalanceByType, leaveRequests],
  );

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await leaveService.deleteLeave(leaveToDelete.id);
      toast('Leave request deleted');
      setLeaveToDelete(null);
      loadData();
      onUpdate?.();
    } catch (error) {
      toast.error("Couldn't delete the leave request", { description: error?.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave management"
        description="Request leave, review your balance and track your personal leave history."
        actions={
          <Button onClick={() => setShowForm(true)} disabled={loading || Boolean(loadError)}>
            New leave request
          </Button>
        }
      />

      {loading || loadError ? null : (
        <section className="rounded-lg border bg-card p-4 sm:p-6">
          <h2 className="mb-4 text-card-title text-foreground">Leave balance summary</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {usage.length ? (
              usage.map(({ id, type, used, total }) => (
                <div key={id} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-body font-medium text-foreground">{getLeaveTypeDisplay(type)}</p>
                    <span className="text-body font-medium tabular-nums text-muted-foreground">
                      {used}/{total}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary/50 transition-all duration-300"
                      style={{ width: `${total > 0 ? Math.min((used / total) * 100, 100) : 0}%` }}
                      role="progressbar"
                      aria-label={`${getLeaveTypeDisplay(type)} used`}
                      aria-valuemin={0}
                      aria-valuemax={Math.max(total, 1)}
                      aria-valuenow={Math.min(used, total)}
                      aria-valuetext={`${used} of ${total} days used`}
                    />
                  </div>
                </div>
              ))
            ) : (
              <>
                <StatCard label="Total entitlement" value={`${DEFAULT_LEAVE_ENTITLEMENTS.annual} days`} />
                <StatCard label="Used (approved)" value={`${approvedDays(leaveRequests, ['annual', 'vacation'])} days`} />
                <StatCard label="Balance remaining" value={`${leaveBalance} days`} />
              </>
            )}
          </div>
        </section>
      )}

      <DataPanel
        title="Personal leave history"
        count={!loading && !loadError ? leaveRequests.length : undefined}
        loading={loading}
        error={loadError}
        onRetry={loadData}
        isEmpty={!leaveRequests.length}
        empty={{ title: 'No leave history', description: "You haven't submitted any leave requests yet." }}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Leave type</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead className="text-right">Days</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Requested</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leaveRequests.map((request) => (
              <TableRow key={request.id} {...rowOpenProps(() => setViewing(request))}>
                <TableCell className="font-medium">{getLeaveTypeDisplay(request.type)}</TableCell>
                <TableCell className="whitespace-nowrap">{formatDateRange(request.startDate, request.endDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{daysOf(request)}</TableCell>
                <TableCell>
                  <StatusBadge status={request.status} />
                </TableCell>
                <TableCell className="whitespace-nowrap">{formatDate(request.createdAt)}</TableCell>
                <TableCell>
                  <RowActions
                    ariaLabel={`Actions for ${getLeaveTypeDisplay(request.type)}, ${formatDateRange(request.startDate, request.endDate)}`}
                    items={[
                      { label: 'View details', onSelect: () => setViewing(request) },
                      {
                        label: 'Delete request…',
                        onSelect: () => setLeaveToDelete(request),
                        hidden: !canDelete(request),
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

      {showForm ? (
        <LeaveForm
          open
          onOpenChange={setShowForm}
          onSubmitted={() => {
            setShowForm(false);
            loadData();
            onUpdate?.();
          }}
          employee={employee}
          employees={employees}
          leaveBalance={leaveBalance}
          usageByType={Object.fromEntries(usage.map((entry) => [entry.type, entry]))}
        />
      ) : null}

      {viewing ? (
        <LeaveReviewDetails
          request={{ ...viewing, employee_name: `${employee.firstName} ${employee.lastName}` }}
          open
          onOpenChange={(open) => !open && setViewing(null)}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(leaveToDelete)}
        onOpenChange={(open) => !open && setLeaveToDelete(null)}
        title="Delete this leave request?"
        description={
          leaveToDelete
            ? `${getLeaveTypeDisplay(leaveToDelete.type)}, ${formatDateRange(leaveToDelete.startDate, leaveToDelete.endDate)}, will be removed. This can't be undone.`
            : undefined
        }
        cancelLabel="Keep request"
        confirmLabel="Delete request"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
