import { loanService } from '@/api/loan.service';
import { LoanUtil } from '@/components/cooperative/loan.utils';
import { DatePicker, DetailList, FormField, FormSection, FormSheet, fieldAria, formatCurrency } from '@/components/system';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useNotificationCenter } from '@/context/NotificationCenterContext';
import { logger } from '@/utils';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

const loanSchema = z
  .object({
    loanTypeId: z.coerce.number('Select a loan type').min(1, 'Select a loan type'),
    principalAmount: z.coerce
      .string('Enter the loan amount')
      .min(1, 'Enter the loan amount')
      .pipe(z.coerce.number('Enter the loan amount').positive('Enter an amount greater than 0')),
    tenureMonths: z.coerce
      .string('Enter the tenure')
      .min(1, 'Enter the tenure')
      .pipe(z.coerce.number('Enter the tenure').int('Enter whole months').positive('Enter at least 1 month')),
    startDate: z.string().min(1, 'Select the date you need the loan'),
    employeeNote: z.string().optional(),
    loanTypeMaxTenure: z.coerce.number().optional(),
  })
  .refine(({ loanTypeMaxTenure, tenureMonths }) => tenureMonths <= loanTypeMaxTenure, {
    message: 'This is longer than the maximum tenure for this loan type',
    path: ['tenureMonths'],
  });

/** Creates a loan request, or edits one that is still awaiting review (the only status the API lets an employee edit). */
export default function EmployeeLoanForm({ open, onOpenChange, onSuccess, loanTypes, loan }) {
  const { suppressRealtimeAlert } = useNotificationCenter();
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);

  const form = useForm({
    resolver: zodResolver(loanSchema),
    defaultValues: loan
      ? { ...loan, employeeNote: loan.employeeNote ?? '', loanTypeMaxTenure: loan.loanType?.maxTenureMonths || 0 }
      : {
          loanTypeId: '',
          principalAmount: '',
          tenureMonths: '',
          startDate: new Date().toJSON().split('T')[0],
          employeeNote: '',
          loanTypeMaxTenure: '',
          interestRate: 0,
        },
    mode: 'onTouched',
    shouldFocusError: false, // the sheet moves focus to the first invalid field, including the loan type
  });
  const { errors } = form.formState;
  const values = form.watch();
  const maxTenure = Number(values.loanTypeMaxTenure) || 0;

  const onSubmit = async (payload) => {
    try {
      setLoading(true);
      setApiError(null);
      if (loan) {
        await loanService.updateLoanRequest(loan.id, payload);
        toast.success('Loan request updated');
      } else {
        const response = await loanService.createLoanRequest(payload);
        if (response?.data?.id) {
          // The toast below already confirms it, so the notification doesn't raise a second one.
          suppressRealtimeAlert({ eventType: 'LOAN_APPLIED', entityType: 'loan', entityId: response.data.id });
        }
        toast.success('Loan request submitted');
      }
      onSuccess();
    } catch (error) {
      logger.error({ caller: 'Error saving loan:', payload: error });
      setApiError(error?.message || "Couldn't save the loan request. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const selectLoanType = (value) => {
    const selected = loanTypes?.find((type) => type.id === Number(value));
    form.setValue('loanTypeMaxTenure', selected?.maxTenureMonths || 0);
    form.setValue('interestRate', selected?.interestRate || 0);
    form.setValue('loanTypeId', value, { shouldValidate: true });
  };

  const submit = async () => {
    let valid = false;
    await form.handleSubmit((payload) => {
      valid = true;
      onSubmit(payload);
    })();
    return valid;
  };

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={loan ? 'Edit loan request' : 'New loan request'}
      description={loan ? 'You can change the request until HR reviews it.' : 'HR reviews the request before it is approved.'}
      submitLabel={loan ? 'Save changes' : 'Submit request'}
      submitting={loading}
      error={apiError}
      onSubmit={submit}
    >
      <FormSection>
        <FormField label="Loan type" htmlFor="loanTypeId" error={errors.loanTypeId?.message} required>
          <Select value={values.loanTypeId ? String(values.loanTypeId) : ''} onValueChange={selectLoanType}>
            <SelectTrigger {...fieldAria('loanTypeId', errors.loanTypeId)}>
              <SelectValue placeholder="Select loan type" />
            </SelectTrigger>
            <SelectContent>
              {(loanTypes ?? []).map((type) => (
                <SelectItem key={type.id} value={String(type.id)}>
                  {type.name} ({type.interestRate}% interest)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Loan amount (₦)" htmlFor="principalAmount" error={errors.principalAmount?.message} required>
          <Input
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            {...fieldAria('principalAmount', errors.principalAmount)}
            {...form.register('principalAmount')}
          />
        </FormField>
        <FormField
          label="Tenure (months)"
          htmlFor="tenureMonths"
          error={errors.tenureMonths?.message}
          hint={maxTenure ? `Up to ${maxTenure} month${maxTenure === 1 ? '' : 's'} for this loan type` : 'Select a loan type first'}
          required
        >
          <Input
            type="number"
            min={1}
            inputMode="numeric"
            readOnly={!values.loanTypeId}
            {...fieldAria('tenureMonths', errors.tenureMonths, true)}
            {...form.register('tenureMonths')}
          />
        </FormField>
        <FormField label="Date needed" htmlFor="startDate" error={errors.startDate?.message} required>
          <DatePicker
            {...fieldAria('startDate', errors.startDate)}
            value={values.startDate}
            onChange={(value) => form.setValue('startDate', value, { shouldValidate: true })}
            clearable={false}
          />
        </FormField>
        <FormField label="Note" htmlFor="employeeNote" error={errors.employeeNote?.message} className="sm:col-span-2">
          <Textarea
            placeholder="What the loan is for"
            {...fieldAria('employeeNote', errors.employeeNote)}
            {...form.register('employeeNote')}
          />
        </FormField>
      </FormSection>

      <LoanBreakDown loan={values} />

      {loan?.reviewerNote || loan?.approverNote ? (
        <DetailList
          items={[
            loan.reviewerNote && { label: 'Reviewer note', value: loan.reviewerNote, wide: true },
            loan.approverNote && { label: 'Approver note', value: loan.approverNote, wide: true },
          ]}
        />
      ) : null}

      <p className="text-xs text-muted-foreground">
        By submitting this request, you confirm that you agree to the terms for requesting an employee loan. You understand that
        submission does not guarantee approval and that repayment will be made through payroll deductions.
      </p>
    </FormSheet>
  );
}

export const LoanBreakDown = ({ loan }) => {
  const { principalAmount, interestRate, tenureMonths, startDate } = loan ?? {};
  const ready = principalAmount > 0 && interestRate >= 0 && tenureMonths > 0;
  const { monthlyDeduction, totalRepayment } = ready
    ? LoanUtil.calculations({ principalAmount, interestRate, tenureMonths, startDate })
    : { monthlyDeduction: 0, totalRepayment: 0 };

  return (
    <section className="space-y-2 rounded-lg border bg-gray-50 p-4">
      <h3 className="text-sm font-semibold">Loan summary</h3>
      <dl className="space-y-2 text-sm">
        {[
          ['Loan amount', principalAmount || 0],
          ['Monthly deduction', monthlyDeduction],
          ['Total repayment', totalRepayment],
        ].map(([label, amount]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums">{formatCurrency(amount)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
