import { leaveService } from '@/api';
import Combobox from '@/components/shared/combobox';
import { DatePicker, DetailList, FormField, FormSection, FormSheet, MultiFileField, fieldAria, toIsoDate } from '@/components/system';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useNotificationCenter } from '@/context/NotificationCenterContext';
import { logger } from '@/utils';
import { calculateBusinessDays, formatLeaveType, getLeaveTypeDisplay } from '@/utils/leaveCalculator';
import { useState } from 'react';
import { toast } from 'sonner';

const LEAVE_TYPES = ['annual', 'sick', 'maternity', 'paternity', 'compassionate', 'study', 'unpaid'];
const LEAVE_PERIODS = {
  full_day: 'Full day(s)',
  half_day_morning: 'Half day, morning',
  half_day_afternoon: 'Half day, afternoon',
};
const TYPES_WITH_BALANCE_CHECK = ['annual', 'vacation'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The API rejects leave that starts today or earlier.
const earliestStart = () => {
  const day = new Date();
  day.setDate(day.getDate() + 1);
  return toIsoDate(day);
};

const personName = (person) => `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim();

/** New leave request. `usageByType` is { annual: { used, total } }; `leaveBalance` is the annual leave left. */
export function LeaveForm({ open, onOpenChange, onSubmitted, employee, employees, leaveBalance, usageByType }) {
  const { suppressRealtimeAlert } = useNotificationCenter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [supportingFiles, setSupportingFiles] = useState([]);
  const [handoverFiles, setHandoverFiles] = useState([]);
  const [values, setValues] = useState(() => ({
    leave_type: '',
    start_date: '',
    end_date: '',
    leave_period: 'full_day',
    reason: '',
    emergency_contact: employee.phone || '',
    alternative_email: '',
    handover_notes: '',
    covering_employee_id: '',
  }));

  const change = (changes) => {
    setValues((previous) => ({ ...previous, ...changes }));
    setErrors((previous) => ({ ...previous, ...Object.fromEntries(Object.keys(changes).map((key) => [key, undefined])) }));
  };

  const days = calculateBusinessDays(values.start_date, values.end_date, values.leave_period);
  const usage = usageByType[values.leave_type];

  const validate = () => {
    const found = {};
    if (!values.leave_type) found.leave_type = 'Select a leave type';
    if (!values.start_date) found.start_date = 'Select a start date';
    if (!values.end_date) found.end_date = 'Select an end date';
    else if (values.start_date && values.end_date < values.start_date) found.end_date = 'End date must be on or after the start date';
    else if (TYPES_WITH_BALANCE_CHECK.includes(values.leave_type) && days > leaveBalance) {
      found.end_date = `This is ${days} days, but you have ${leaveBalance} left`;
    }
    if (values.alternative_email && !EMAIL.test(values.alternative_email)) {
      found.alternative_email = 'Enter an email address like name@example.com';
    }
    return found;
  };

  const save = async () => {
    setSubmitting(true);
    setError('');
    try {
      const payload = new FormData();
      payload.append('employeeId', parseInt(employee.id, 10));
      payload.append('type', formatLeaveType(values.leave_type));
      payload.append('startDate', values.start_date);
      payload.append('endDate', values.end_date);
      payload.append('reason', values.reason);
      payload.append('leave_period', values.leave_period);
      // Approval always goes to the recorded supervisor; the API keeps this ID with the request.
      if (employee.supervisorId) payload.append('selected_supervisor_id', employee.supervisorId);
      if (values.covering_employee_id) payload.append('covering_employee_id', parseInt(values.covering_employee_id, 10));
      ['handover_notes', 'emergency_contact', 'alternative_email'].forEach((field) => {
        if (values[field]) payload.append(field, values[field]);
      });
      supportingFiles.forEach((file) => payload.append('supporting_documents', file));
      handoverFiles.forEach((file) => payload.append('handover_documents', file));

      const response = await leaveService.createLeaveMultipart(payload);
      if (!response || response.error) throw new Error(response?.message);

      if (response?.data?.id) {
        // The toast below already confirms it, so the notification doesn't raise a second one.
        suppressRealtimeAlert({ eventType: 'LEAVE_APPLIED', entityType: 'leave', entityId: response.data.id });
      }
      toast.success('Leave request submitted');
      onSubmitted();
    } catch (err) {
      logger.error({ caller: 'Error submitting leave request:', payload: err });
      setError(err?.message || "Couldn't submit the leave request. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return false;
    save();
  };

  const noColleagues = employees.length ? undefined : 'No employees are listed in your department. You can leave this blank.';

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="New leave request"
      description="Your supervisor reviews the request. Complete details help them decide sooner."
      submitLabel="Submit request"
      submitting={submitting}
      error={error}
      onSubmit={handleSubmit}
    >
      <DetailList
        className="rounded-lg border bg-gray-50 p-4"
        items={[
          { label: 'Employee', value: personName(employee) },
          { label: 'Staff ID', value: employee.staffId },
          { label: 'Department', value: employee.departmentName || employee.department?.name },
          {
            label: 'Approving supervisor',
            value: employee.supervisor ? personName(employee.supervisor) : 'Not assigned. Ask HR to assign one so your request can be approved.',
          },
        ]}
      />

      <FormSection title="Leave details">
        <FormField
          label="Leave type"
          htmlFor="leave_type"
          error={errors.leave_type}
          hint={usage ? `${usage.used} of ${usage.total} days used` : undefined}
          required
        >
          <Select value={values.leave_type} onValueChange={(value) => change({ leave_type: value, end_date: values.end_date })}>
            <SelectTrigger {...fieldAria('leave_type', errors.leave_type, Boolean(usage))}>
              <SelectValue placeholder="Select leave type" />
            </SelectTrigger>
            <SelectContent>
              {LEAVE_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {getLeaveTypeDisplay(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Leave period" htmlFor="leave_period">
          <Select value={values.leave_period} onValueChange={(value) => change({ leave_period: value })}>
            <SelectTrigger id="leave_period">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(LEAVE_PERIODS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Start date" htmlFor="start_date" error={errors.start_date} required>
          <DatePicker
            {...fieldAria('start_date', errors.start_date)}
            value={values.start_date}
            minDate={earliestStart()}
            onChange={(value) => change({ start_date: value })}
          />
        </FormField>
        <FormField
          label="End date"
          htmlFor="end_date"
          error={errors.end_date}
          hint={values.start_date && values.end_date ? `${days} working day${days === 1 ? '' : 's'}` : undefined}
          required
        >
          <DatePicker
            {...fieldAria('end_date', errors.end_date, Boolean(values.start_date && values.end_date))}
            value={values.end_date}
            minDate={values.start_date || earliestStart()}
            onChange={(value) => change({ end_date: value })}
          />
        </FormField>
        <FormField label="Reason" htmlFor="reason" className="sm:col-span-2">
          <Textarea id="reason" value={values.reason} onChange={(event) => change({ reason: event.target.value })} />
        </FormField>
        <FormField
          label="Supporting documents"
          htmlFor="supporting_documents"
          hint="For example, a medical certificate. Up to 5 MB per file."
          className="sm:col-span-2"
        >
          <MultiFileField
            id="supporting_documents"
            describedBy="supporting_documents-message"
            files={supportingFiles}
            onChange={setSupportingFiles}
          />
        </FormField>
      </FormSection>

      <FormSection title="Handover and cover">
        <FormField label="Covering employee" htmlFor="covering_employee_id" hint={noColleagues} className="sm:col-span-2">
          <Combobox
            id="covering_employee_id"
            localSearch
            items={employees}
            value={values.covering_employee_id}
            getValue={(person) => String(person.id)}
            getLabel={personName}
            getDescription={(person) => person.staffId}
            onSelect={(person) => change({ covering_employee_id: String(person.id) })}
            placeholder="Select who covers your duties"
            searchPlaceholder="Search by name"
            emptyText="No one in your department matches."
          />
        </FormField>
        <FormField label="Handover notes" htmlFor="handover_notes" className="sm:col-span-2">
          <Textarea
            id="handover_notes"
            placeholder="Instructions for the person covering your duties"
            value={values.handover_notes}
            onChange={(event) => change({ handover_notes: event.target.value })}
          />
        </FormField>
        <FormField
          label="Handover documents"
          htmlFor="handover_documents"
          hint="Files your cover will need. Up to 5 MB per file."
          className="sm:col-span-2"
        >
          <MultiFileField
            id="handover_documents"
            describedBy="handover_documents-message"
            files={handoverFiles}
            onChange={setHandoverFiles}
          />
        </FormField>
      </FormSection>

      <FormSection title="Contact while away">
        <FormField label="Phone number" htmlFor="emergency_contact">
          <Input
            id="emergency_contact"
            type="tel"
            value={values.emergency_contact}
            onChange={(event) => change({ emergency_contact: event.target.value })}
          />
        </FormField>
        <FormField label="Alternative email" htmlFor="alternative_email" error={errors.alternative_email}>
          <Input
            {...fieldAria('alternative_email', errors.alternative_email)}
            type="email"
            value={values.alternative_email}
            onChange={(event) => change({ alternative_email: event.target.value })}
          />
        </FormField>
      </FormSection>
    </FormSheet>
  );
}
