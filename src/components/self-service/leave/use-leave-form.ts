import { leaveService } from '@/api';
import { logger } from '@/utils';
import { calculateBusinessDays } from '@/utils/leaveCalculator';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { buildLeaveFormData, getInitialFormData, validateLeaveForm } from './leave-utils';
import { invalidateLeaveData } from './use-leave-data';

export function useLeaveForm({ employee, onSubmitted }) {
  const queryClient = useQueryClient();

  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState(() => getInitialFormData(employee));
  const [supportingFiles, setSupportingFiles] = useState([]);
  const [handoverFiles, setHandoverFiles] = useState([]);
  const [formError, setFormError] = useState('');
  const year = formData.start_date ? Number(formData.start_date.slice(0, 4)) : null;
  const balanceQuery = useQuery({
    queryKey: ['leaveBalance', employee.id, year],
    queryFn: () => leaveService.getLeaveBalance(employee.id),
    enabled: Boolean(employee.id && year && formData.leave_type && formData.leave_type !== 'unpaid'),
  });

  // Computed once per render and shared by the Total Days field and the submit check
  const daysRequested = useMemo(
    () => calculateBusinessDays(formData.start_date, formData.end_date, formData.leave_period),
    [formData.start_date, formData.end_date, formData.leave_period],
  );

  const updateField = useCallback((name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  }, []);

  // Reset on open (not on close) so every entry point starts clean
  // and the dialog content doesn't flash empty during its close animation.
  const open = useCallback(() => {
    setFormData(getInitialFormData(employee));
    setSupportingFiles([]);
    setHandoverFiles([]);
    setFormError('');
    setIsOpen(true);
  }, [employee]);

  const close = useCallback(() => setIsOpen(false), []);

  const mutation = useMutation({
    mutationFn: async (payload) => {
      const response = await leaveService.createLeaveMultipart(payload);
      if (!response || response.error) {
        throw new Error(response?.message || 'Failed to create leave request');
      }
      return response;
    },
    onSuccess: () => {
      toast.success('Leave request submitted successfully');
      setIsOpen(false);
      invalidateLeaveData(queryClient, employee.id);
      onSubmitted?.();
    },
    onError: (error) => {
      logger.error({ caller: 'Error submitting leave request:', payload: error });
      const message = error.response?.data?.message || error.message || 'Failed to submit leave request';
      setFormError(message);
      toast.error(message);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();

    const balances = balanceQuery.data?.data ?? [];
    const error = validateLeaveForm({ formData, daysRequested, balances, balanceLoading: balanceQuery.isLoading, balanceError: balanceQuery.isError });
    if (error) {
      setFormError(error);
      return;
    }

    setFormError('');
    mutation.mutate(buildLeaveFormData({ formData, employeeId: employee.id, supportingFiles, handoverFiles }));
  };

  return {
    isOpen,
    open,
    close,
    formData,
    updateField,
    daysRequested,
    supportingFiles,
    setSupportingFiles,
    handoverFiles,
    setHandoverFiles,
    formError,
    handleSubmit,
    isSubmitting: mutation.isPending,
  };
}
