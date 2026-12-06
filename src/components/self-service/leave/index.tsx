import { Button } from '@/components/ui/button';
import { useMemo, useState } from 'react';
import { DeleteLeaveDialog } from './delete-leave-dialog';
import { LeaveBalanceSummary } from './leave-balance-summary';
import { LeaveRequestDialog } from './leave-request-dialog';
import { LeaveRequestsTable } from './leave-requests-table';
import { normalizeEmployee } from './leave-utils';
import { useDeleteLeave, useLeaveData } from './use-leave-data';
import { useLeaveForm } from './use-leave-form';

export default function LeaveManagement({ employee: rawEmployee, onUpdate, preLoadedLeaves }) {
  const employee = useMemo(() => normalizeEmployee(rawEmployee), [rawEmployee]);

  const data = useLeaveData({
    employeeId: employee.id,
    departmentId: employee.departmentId,
    preLoadedLeaves,
  });

  const form = useLeaveForm({
    employee,
    annualRemaining: data.annualRemaining,
    onSubmitted: onUpdate,
  });

  // A single piece of state drives the delete dialog: null = closed, otherwise the id to delete
  const [leaveToDelete, setLeaveToDelete] = useState(null);
  const deleteLeave = useDeleteLeave({ employeeId: employee.id, onDeleted: onUpdate });

  const handleConfirmDelete = () => {
    if (leaveToDelete == null) return;
    deleteLeave.mutate(leaveToDelete, { onSuccess: () => setLeaveToDelete(null) });
  };

  const supervisorName = useMemo(() => {
    if (employee.supervisorName) return employee.supervisorName;
    const supervisor = data.departmentEmployees.find((e) => String(e.id) === String(employee.supervisorId));
    return supervisor?.fullName || 'N/A';
  }, [employee.supervisorName, employee.supervisorId, data.departmentEmployees]);

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={form.open}>New leave request</Button>
      </div>

      <LeaveBalanceSummary balances={data.balances} isLoading={data.isLoadingBalances} isError={data.isBalancesError} />

      <LeaveRequestsTable
        requests={data.leaves}
        isLoading={data.isLoadingLeaves}
        isError={data.isLeavesError}
        employeeName={employee.fullName}
        onDelete={setLeaveToDelete}
      />

      <LeaveRequestDialog
        form={form}
        employee={employee}
        supervisorName={supervisorName}
        people={data.departmentEmployees}
        balances={data.balances}
        isBalancesError={data.isBalancesError}
      />

      <DeleteLeaveDialog
        open={leaveToDelete != null}
        onOpenChange={(open) => !open && setLeaveToDelete(null)}
        onConfirm={handleConfirmDelete}
        isPending={deleteLeave.isPending}
      />
    </div>
  );
}
