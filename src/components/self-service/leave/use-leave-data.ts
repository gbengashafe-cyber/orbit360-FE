import { departmentService, leaveService } from '@/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { BALANCE_TRACKED_TYPES } from './constants';
import { normalizeEmployee, normalizeLeave } from './leave-utils';

// Stable reference so memoized consumers don't re-run while data is loading
const EMPTY = [];

export const leaveKeys = {
  leaves: (employeeId) => ['leaves', employeeId],
  balance: (employeeId) => ['leaveBalance', employeeId],
  departmentEmployees: (departmentId) => ['departmentEmployees', departmentId],
};

export const invalidateLeaveData = (queryClient, employeeId) => {
  queryClient.invalidateQueries({ queryKey: leaveKeys.leaves(employeeId) });
  queryClient.invalidateQueries({ queryKey: leaveKeys.balance(employeeId) });
};

// Selectors live at module level so their identity is stable between renders
const toArray = (res) => {
  const data = res?.data ?? res;
  return Array.isArray(data) ? data : EMPTY;
};
const selectLeaves = (res) => toArray(res).map(normalizeLeave);
const selectEmployees = (res) => (res?.data?.employees ?? res?.employees ?? EMPTY).map(normalizeEmployee);

export function useLeaveData({ employeeId, departmentId, preLoadedLeaves }) {
  const hasEmployee = Boolean(employeeId);

  const leavesQuery = useQuery({
    queryKey: leaveKeys.leaves(employeeId),
    queryFn: () => leaveService.getLeavesByEmployee(employeeId, 1, 100),
    enabled: hasEmployee,
    initialData: preLoadedLeaves, // shown immediately, then refreshed in the background
    select: selectLeaves,
  });

  const balancesQuery = useQuery({
    queryKey: leaveKeys.balance(employeeId),
    queryFn: () => leaveService.getLeaveBalance(employeeId),
    enabled: hasEmployee,
    select: toArray,
  });

  const employeesQuery = useQuery({
    queryKey: leaveKeys.departmentEmployees(departmentId),
    queryFn: ({ signal }) => departmentService.getDepartmentEmployees({ id: departmentId, page: 1, rows: 100 }, { signal }),
    enabled: Boolean(departmentId),
    select: selectEmployees,
  });

  const balances = balancesQuery.data ?? EMPTY;

  const annualRemaining = useMemo(
    () => balances.find((b) => BALANCE_TRACKED_TYPES.includes(b.leaveType))?.remainingDays ?? null,
    [balances],
  );

  return {
    leaves: leavesQuery.data ?? EMPTY,
    isLoadingLeaves: leavesQuery.isLoading,
    isLeavesError: leavesQuery.isError,

    balances,
    annualRemaining,
    isLoadingBalances: balancesQuery.isLoading,
    isBalancesError: balancesQuery.isError,

    departmentEmployees: employeesQuery.data ?? EMPTY,
  };
}

export function useDeleteLeave({ employeeId, onDeleted }) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (leaveId) => leaveService.deleteLeave(leaveId),
    onSuccess: () => {
      toast.success('Leave request deleted successfully');
      invalidateLeaveData(queryClient, employeeId);
      onDeleted?.();
    },
    onError: (error) => {
      toast.error('Failed to delete leave request', { description: error.message });
    },
  });
}
