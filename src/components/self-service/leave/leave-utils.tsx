import { formatLeaveType } from '@/utils/leaveCalculator';

const asText = (value) => (value && typeof value === 'object' ? (value.title ?? value.name ?? '') : (value ?? ''));

export const normalizeEmployee = (raw) => {
  const e = raw ?? {};
  const firstName = e.firstName ?? e.first_name ?? '';
  const lastName = e.lastName ?? e.last_name ?? '';

  return {
    id: e.id ?? e.employee_id,
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`.trim(),
    phone: e.phone ?? '',
    departmentId: e.department?.id,
    departmentName: e.departmentName ?? e.department?.name ?? '',
    role: asText(e.jobRole) || e.position || '',
    supervisorId: e.supervisor_id ?? e.supervisorId ?? null,
    supervisorName: e.supervisor_name ?? e.supervisorName ?? null,
  };
};

// Spreads the raw record first so components like LeaveReviewDetails keep every field they rely on.
export const normalizeLeave = (raw) => ({
  ...raw,
  type: raw.type ?? raw.leave_type,
  startDate: raw.startDate ?? raw.start_date,
  endDate: raw.endDate ?? raw.end_date,
  period: raw.leave_period,
  createdAt: raw.createdAt ?? raw.created_date,
});

export const getInitialFormData = (employee) => ({
  leave_type: '',
  start_date: '',
  end_date: '',
  leave_period: 'full_day',
  reason: '',
  emergency_contact: employee?.phone ?? '',
  alternative_email: '',
  handover_notes: '',
  covering_employee_id: '',
  selected_supervisor_id: employee?.supervisorId != null ? String(employee.supervisorId) : '',
});

/** Returns an error message, or an empty string when the form is valid. */
export const validateLeaveForm = ({ formData, daysRequested, balances, balanceLoading, balanceError }) => {
  const { leave_type, start_date, end_date, leave_period } = formData;

  if (!leave_type) return 'Please select a leave type';
  if (!start_date || !end_date) return 'Please choose a start and end date';
  const currentYear = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric' }).format(new Date());
  if (start_date.slice(0, 4) !== currentYear) return 'Leave start date must be in the current year';
  if (end_date < start_date) return 'End date must be on or after the start date';
  if (leave_period !== 'full_day' && start_date !== end_date) return 'Half-day leave must be on one working date';
  if (!(daysRequested > 0)) return 'The selected dates contain no working days';

  if (leave_type !== 'unpaid') {
    if (balanceLoading) return 'Leave balance is still loading';
    if (balanceError) return 'Unable to check your leave balance';
    const balance = balances.find((item) => item.leaveType === leave_type);
    if (!balance) return `No ${leave_type} leave balance is available for ${start_date.slice(0, 4)}`;
    if (daysRequested > Number(balance.remainingDays)) return `Insufficient leave balance. Available: ${balance.remainingDays} days, Requested: ${daysRequested} days.`;
  }

  return '';
};

export const buildLeaveFormData = ({ formData, employeeId, supportingFiles, handoverFiles }) => {
  const body = new FormData();

  body.append('employeeId', String(Number.parseInt(employeeId, 10)));
  body.append('type', formatLeaveType(formData.leave_type));
  body.append('startDate', formData.start_date);
  body.append('endDate', formData.end_date);
  body.append('reason', formData.reason);
  body.append('leave_period', formData.leave_period);

  // Optional numeric ids
  ['selected_supervisor_id', 'covering_employee_id'].forEach((key) => {
    if (formData[key]) body.append(key, String(Number.parseInt(formData[key], 10)));
  });

  // Optional text fields
  ['handover_notes', 'emergency_contact', 'alternative_email'].forEach((key) => {
    if (formData[key]) body.append(key, formData[key]);
  });

  supportingFiles.forEach((file) => body.append('supporting_documents', file));
  handoverFiles.forEach((file) => body.append('handover_documents', file));

  return body;
};
