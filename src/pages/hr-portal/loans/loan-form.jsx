import { loanService } from '@/api/loan.service';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DetailList, FormField, FormSection, FormSheet, StatusBadge, fieldAria, formatDate, formatDateRange } from '@/components/system';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { LoanBreakDown } from '@/pages/employee-portal/employee-cooperative/loan-request-form';
import { logger } from '@/utils';
import { useState } from 'react';
import { toast } from 'sonner';

const MAX_NOTE = 300;
const DECISION_LABELS = { APPROVE: 'Approve', REJECT: 'Reject' };

const validate = ({ reviewerDecision, reviewerNote }) => ({
  reviewerDecision: DECISION_LABELS[reviewerDecision] ? undefined : 'Select a recommendation',
  reviewerNote:
    reviewerNote.length > MAX_NOTE
      ? `Use ${MAX_NOTE} characters or fewer`
      : reviewerDecision === 'REJECT' && reviewerNote.trim().length < 2
        ? 'Add a note explaining why you recommend rejecting this request'
        : undefined,
});

const LoanFacts = ({ loan }) => (
  <>
    <DetailList
      items={[
        { label: 'Employee', value: loan.employeeName },
        { label: 'Staff ID', value: loan.employee?.staffId },
        { label: 'Status', value: <StatusBadge status={loan.status} /> },
        { label: 'Requested', value: formatDate(loan.createdAt) },
        { label: 'Loan type', value: loan.loanType?.name },
        { label: 'Interest rate', value: `${loan.interestRate}% per year` },
        { label: 'Tenure', value: `${loan.tenureMonths} month${loan.tenureMonths === 1 ? '' : 's'}` },
        { label: 'Repayment dates', value: formatDateRange(loan.startDate, loan.endDate) },
        { label: 'Employee note', value: loan.employeeNote, wide: true },
        loan.approverNote && { label: 'Approver note', value: loan.approverNote, wide: true },
      ]}
    />
    <LoanBreakDown loan={loan} />
  </>
);

/** HR's recommendation on a request that is awaiting review. An approver makes the final decision. */
export function LoanReviewSheet({ loan, onClose, onReviewed }) {
  const [values, setValues] = useState({
    reviewerDecision: loan.reviewerDecision?.toUpperCase() || '',
    reviewerNote: loan.reviewerNote || '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);

  // Once a field has an error, it is checked again as it changes.
  const change = (patch) => {
    const next = { ...values, ...patch };
    setValues(next);
    if (Object.values(errors).some(Boolean)) setErrors(validate(next));
  };

  const submit = async () => {
    const found = validate(values);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return false;

    setSubmitting(true);
    setApiError(null);
    try {
      await loanService.reviewLoan(loan.id, values);
      toast.success('Loan recommendation submitted');
      onReviewed();
    } catch (error) {
      logger.error({ caller: 'Review loan request', payload: error });
      setApiError(error?.message || "Couldn't submit the recommendation. Try again.");
    } finally {
      setSubmitting(false);
    }
    return true;
  };

  return (
    <FormSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Review loan request"
      description="Your recommendation goes to an approver for the final decision."
      submitLabel="Submit recommendation"
      submitting={submitting}
      error={apiError}
      onSubmit={submit}
    >
      <LoanFacts loan={loan} />
      <FormSection>
        <FormField label="Recommendation" htmlFor="reviewerDecision" error={errors.reviewerDecision} required>
          <Select value={values.reviewerDecision} onValueChange={(reviewerDecision) => change({ reviewerDecision })}>
            <SelectTrigger {...fieldAria('reviewerDecision', errors.reviewerDecision)}>
              <SelectValue placeholder="Select recommendation" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(DECISION_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField
          label="Note"
          htmlFor="reviewerNote"
          error={errors.reviewerNote}
          hint="Required if you recommend rejecting the request"
          className="sm:col-span-2"
        >
          <Textarea
            {...fieldAria('reviewerNote', errors.reviewerNote, true)}
            value={values.reviewerNote}
            onChange={(event) => change({ reviewerNote: event.target.value })}
          />
        </FormField>
      </FormSection>
    </FormSheet>
  );
}

export function LoanDetailsDialog({ loan, onClose, onDownloadSchedule }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Loan details</DialogTitle>
          <DialogDescription>
            {loan.employeeName} · {loan.loanType?.name ?? 'Loan'}
          </DialogDescription>
        </DialogHeader>
        <LoanFacts loan={loan} />
        {loan.reviewerDecision ? (
          <DetailList
            items={[
              { label: 'Recommendation', value: DECISION_LABELS[loan.reviewerDecision.toUpperCase()] ?? loan.reviewerDecision },
              { label: 'Reviewer note', value: loan.reviewerNote, wide: true },
            ]}
          />
        ) : null}
        {onDownloadSchedule ? (
          <div className="flex justify-end border-t pt-4">
            <Button variant="secondary" onClick={onDownloadSchedule}>
              Download schedule
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
