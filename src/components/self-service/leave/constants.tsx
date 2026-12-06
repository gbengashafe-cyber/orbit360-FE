export const MAX_FILE_SIZE_MB = 5;

// Leave types that draw down a tracked entitlement (checked against the annual balance)
export const BALANCE_TRACKED_TYPES = ['annual', 'vacation'];

// Requests in these statuses can no longer be deleted by the employee
export const NON_DELETABLE_STATUSES = ['approved', 'cancelled'];

export const LEAVE_TYPES = [
  { value: 'annual', label: 'Annual Leave' },
  { value: 'sick', label: 'Sick Leave' },
  { value: 'maternity', label: 'Maternity Leave' },
  { value: 'paternity', label: 'Paternity Leave' },
  { value: 'compassionate', label: 'Compassionate Leave' },
  { value: 'study', label: 'Study Leave' },
  { value: 'unpaid', label: 'Unpaid Leave' },
];

export const LEAVE_PERIODS = [
  { value: 'full_day', label: 'Full Day(s)' },
  { value: 'half_day_morning', label: 'Half Day - Morning' },
  { value: 'half_day_afternoon', label: 'Half Day - Afternoon' },
];
