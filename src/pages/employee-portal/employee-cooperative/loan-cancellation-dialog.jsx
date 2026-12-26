import { loanService } from '@/api/loan.service';
import { FormSubmitError } from '@/components/shared/submit-error';
import { ConfirmDialog } from '@/components/system';
import { logger } from '@/utils';
import { useState } from 'react';
import { toast } from 'sonner';

export default function LoanRequestCancellationDialog({ open, onOpenChange, onSuccess, loan }) {
  const [apiError, setApiError] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const cancelLoanRequest = async () => {
    setIsCancelling(true);
    setApiError(null);
    try {
      await loanService.cancelLoanRequest(loan.id);
      toast('Loan request cancelled');
      onSuccess();
    } catch (error) {
      logger.error({ caller: 'Cancel loan', payload: error });
      setApiError(error?.message ?? "Couldn't cancel the loan request. Try again.");
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Cancel this loan request?"
      description="This can't be undone. If you still need the loan, you'll have to submit a new request."
      cancelLabel="Keep request"
      confirmLabel="Cancel request"
      destructive
      loading={isCancelling}
      onConfirm={cancelLoanRequest}
    >
      {apiError ? <FormSubmitError>{apiError}</FormSubmitError> : null}
    </ConfirmDialog>
  );
}
