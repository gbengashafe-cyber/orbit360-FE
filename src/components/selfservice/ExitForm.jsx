import { apiClient, apiRoutes } from '@/api';
import { ConfirmDialog, DatePicker, DetailList, FormField, FormSection, FormSheet, Stepper, fieldAria } from '@/components/system';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { logger } from '@/utils';
import { useState } from 'react';
import { toast } from 'sonner';
import { ASSET_RETURN_LABELS, HANDOVER_LABELS } from './exit.constants';

const STEPS = ['Last day', 'Handover', 'Assets and benefits', 'Feedback'];

const INITIAL_VALUES = {
  last_working_date: '',
  handover_status: 'in_progress',
  handover_details: '',
  handover_recipient_name: '',
  handover_recipient_contact: '',
  outstanding_tasks: '',
  outstanding_approvals: '',
  assets_to_return: '',
  asset_return_status: 'pending_return',
  salary_balance_notes: '',
  loan_deduction_notes: '',
  leave_encashment_request: false,
  pension_processing_notes: '',
  overall_experience_rating: 3,
  positive_experience: '',
  areas_for_improvement_org: '',
  would_recommend_org: false,
};

const RATING_LABELS = { 1: '1 (poor)', 2: '2', 3: '3', 4: '4', 5: '5 (excellent)' };

// Required fields by step. Everything else is optional.
const validateStep = (step, values) => {
  if (step === 0 && !values.last_working_date) return { last_working_date: 'Select your proposed last working day' };
  if (step === 2 && !values.assets_to_return.trim()) return { assets_to_return: 'List the items, or write "None"' };
  return {};
};

const jobTitle = (employee) => (typeof employee.jobRole === 'object' ? employee.jobRole?.title : employee.jobRole);

const calculateNoticePeriod = (resignationDate, lastWorkingDate) =>
  Math.ceil(Math.abs(new Date(lastWorkingDate) - new Date(resignationDate)) / (1000 * 60 * 60 * 24));

const buildPayload = (employee, values) => {
  const today = new Date().toISOString().split('T')[0];
  return {
    employeeId: employee.id,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    employeeDepartment: employee.departmentName,
    employeeEmail: employee.email,
    position: jobTitle(employee),
    resignationDate: today,
    lastWorkingDate: values.last_working_date,
    noticePeriod: calculateNoticePeriod(today, values.last_working_date),
    handoverStatus: values.handover_status,
    handoverDetails: values.handover_details,
    handoverRecipientName: values.handover_recipient_name,
    handoverRecipientContact: values.handover_recipient_contact,
    outstandingTasks: values.outstanding_tasks,
    outstandingApprovals: values.outstanding_approvals,
    assetsToReturn: values.assets_to_return,
    assetReturnStatus: values.asset_return_status,
    salaryBalanceNotes: values.salary_balance_notes,
    loanDeductionNotes: values.loan_deduction_notes,
    leaveEncashmentRequest: values.leave_encashment_request,
    pensionProcessingNotes: values.pension_processing_notes,
    overallExperienceRating: values.overall_experience_rating,
    positiveExperience: values.positive_experience,
    areasForImprovementOrg: values.areas_for_improvement_org,
    wouldRecommendOrg: values.would_recommend_org,
    status: 'submitted',
    employeeSignatureDate: today,
  };
};

/** The employee's exit form, in four steps. Submitting asks for confirmation first. */
export function ExitForm({ open, onOpenChange, onSubmitted, employee }) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const isLastStep = step === STEPS.length - 1;

  const change = (field, value) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const goTo = (next) => {
    setErrors({});
    setError(null);
    setStep(next);
  };

  const handleSubmit = () => {
    const found = validateStep(step, values);
    setErrors(found);
    if (Object.keys(found).length) return false;
    if (isLastStep) {
      setError(null);
      setConfirming(true);
    } else {
      goTo(step + 1);
    }
    return true;
  };

  const submitExit = async () => {
    setSubmitting(true);
    try {
      await apiClient.post(apiRoutes.CreateExit, buildPayload(employee, values));
      toast.success('Exit request submitted');
      onSubmitted();
    } catch (err) {
      logger.error({ caller: 'Submit exit request', payload: err });
      setError(err?.message || "Couldn't submit the exit request. Try again.");
      setConfirming(false);
    } finally {
      setSubmitting(false);
    }
  };

  const area = (field, label, { hint, required, placeholder } = {}) => (
    <FormField
      label={label}
      htmlFor={field}
      hint={hint}
      error={errors[field]}
      required={required}
      className="sm:col-span-2"
    >
      <Textarea
        {...fieldAria(field, errors[field], Boolean(hint))}
        placeholder={placeholder}
        value={values[field]}
        onChange={(event) => change(field, event.target.value)}
      />
    </FormField>
  );
  const text = (field, label) => (
    <FormField label={label} htmlFor={field}>
      <Input id={field} value={values[field]} onChange={(event) => change(field, event.target.value)} />
    </FormField>
  );
  const select = (field, label, options, { hint, parse = (value) => value } = {}) => (
    <FormField label={label} htmlFor={field} hint={hint}>
      <Select value={String(values[field])} onValueChange={(value) => change(field, parse(value))}>
        <SelectTrigger {...fieldAria(field, null, Boolean(hint))}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(options).map(([value, optionLabel]) => (
            <SelectItem key={value} value={value}>
              {optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
  const checkbox = (field, label) => (
    <div className="flex items-center gap-2 sm:col-span-2">
      <Checkbox id={field} checked={values[field]} onCheckedChange={(checked) => change(field, checked === true)} />
      <Label htmlFor={field} className="font-normal">
        {label}
      </Label>
    </div>
  );

  return (
    <>
      <FormSheet
        open={open}
        onOpenChange={onOpenChange}
        title="Exit request"
        description="HR and your approvers use this to complete your offboarding."
        submitLabel={isLastStep ? 'Submit exit request' : 'Continue'}
        submitting={submitting}
        error={error}
        onBack={step > 0 ? () => goTo(step - 1) : undefined}
        onSubmit={handleSubmit}
      >
        <Stepper steps={STEPS} current={step} onRevisit={goTo} />

        {step === 0 ? (
          <>
            <DetailList
              className="rounded-lg border bg-gray-50 p-4"
              items={[
                { label: 'Employee', value: `${employee.firstName} ${employee.lastName}` },
                { label: 'Staff ID', value: employee.staffId },
                { label: 'Department', value: employee.departmentName },
                { label: 'Job title', value: jobTitle(employee) },
              ]}
            />
            <FormSection>
              <FormField
                label="Proposed last working day"
                htmlFor="last_working_date"
                error={errors.last_working_date}
                required
              >
                <DatePicker
                  {...fieldAria('last_working_date', errors.last_working_date)}
                  value={values.last_working_date}
                  onChange={(value) => change('last_working_date', value)}
                />
              </FormField>
            </FormSection>
          </>
        ) : null}

        {step === 1 ? (
          <FormSection>
            {select('handover_status', 'Handover status', HANDOVER_LABELS, {
              hint:
                values.handover_status === 'yes'
                  ? undefined
                  : 'Meet with your supervisor to complete the handover before your last day.',
            })}
            {area('handover_details', 'Handover details', { placeholder: 'Tasks, projects and responsibilities' })}
            {text('handover_recipient_name', 'Handover recipient')}
            {text('handover_recipient_contact', 'Recipient contact')}
            {area('outstanding_tasks', 'Outstanding tasks or projects')}
            {area('outstanding_approvals', 'Outstanding approvals or deliverables')}
          </FormSection>
        ) : null}

        {step === 2 ? (
          <>
            <FormSection title="Company property">
              {area('assets_to_return', 'Items to return', {
                hint: 'Laptops, phones, ID cards and so on. If you have none, write "None".',
                required: true,
              })}
              {select('asset_return_status', 'Return status', ASSET_RETURN_LABELS)}
            </FormSection>
            <FormSection title="Pay and benefits">
              {area('salary_balance_notes', 'Salary or allowance balance')}
              {area('loan_deduction_notes', 'Loan or advance deductions')}
              {area('pension_processing_notes', 'Pension or gratuity')}
              {checkbox('leave_encashment_request', 'Pay out my remaining leave balance, if applicable')}
            </FormSection>
          </>
        ) : null}

        {step === 3 ? (
          <FormSection>
            {select('overall_experience_rating', 'Overall work experience', RATING_LABELS, { parse: Number })}
            {area('positive_experience', 'Biggest positive experience')}
            {area('areas_for_improvement_org', 'Areas for improvement')}
            {checkbox('would_recommend_org', 'I would recommend this organization to others')}
          </FormSection>
        ) : null}
      </FormSheet>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Submit your exit request?"
        description="Your resignation goes to HR, and the relevant approvers are notified."
        cancelLabel="Keep editing"
        confirmLabel="Submit exit request"
        loading={submitting}
        onConfirm={submitExit}
      />
    </>
  );
}
