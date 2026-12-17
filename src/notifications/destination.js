// Queue links never contain a record ID. Each destination reloads the current user's queue.
const queues = {
  TRAINING_SUPERVISOR_REVIEW: ['/authorization-center'],
  LEAVE_REVIEW: ['/authorization-center'],
  TRAINING_HR_REVIEW: ['/training-request-reviews', 'LIST_TRAINING_REQUESTS', 'MANAGE_TRAINING_REQUESTS'],
  TRAINING_FINAL_APPROVAL: ['/authorization-center', 'APPROVE_TRAINING_REQUESTS'],
  LOAN_REVIEW: ['/cooperative', 'LIST_LOANS', 'MANAGE_LOANS'],
  LOAN_AUTHORIZATION: ['/authorization-center', 'APPROVE_LOANS'],
  EMPLOYEE_MANAGEMENT_AUTHORIZATION: ['/authorization-center', 'APPROVE_EMPLOYEES'],
  RECRUITMENT_AUTHORIZATION: ['/authorization-center', 'APPROVE_JOB_POSTINGS'],
  EXIT_REVIEW: ['/ExitApprovals', 'MANAGE_EXITS'],
  EXIT_AUTHORIZATION: ['/authorization-center', 'APPROVE_EXITS'],
  COMPLAINT_REVIEW: ['/complaint-management', 'MANAGE_COMPLAINTS'],
  COMPLAINT_AUTHORIZATION: ['/complaint-management', 'APPROVE_COMPLAINTS'],
  PAYROLL_AUTHORIZATION: ['/authorization-center', 'APPROVE_PAYROLLS'],
  PAYROLL_OVERRIDE_AUTHORIZATION: ['/authorization-center', 'APPROVE_PAYROLL_OVERRIDE'],
  DOCUMENTS_AUTHORIZATION: ['/DocumentManagement', 'APPROVE_DOCUMENT_DELETION'],
  ONBOARDING_REVIEW: ['/Onboarding', 'MANAGE_ONBOARDING'],
};

const ownerPages = {
  leave: '/leave-management', loan: '/employee-cooperative', training_request: '/request-training',
  complaint: '/staff-complaints', exit: '/exit-management',
};

export function notificationDestination(item, permissions = []) {
  const movementEvents = ['MOVEMENT_REVIEW_REQUIRED','MOVEMENT_CORRECTION_REQUIRED','MOVEMENT_OUTCOME','SUBMITTED','RESUBMITTED','HR_OFFICER_AUTHORIZED','HR_MANAGER_AUTHORIZED','RETURNED','ACCEPTED','DECLINED','RESUMPTION_DATE_AUTHORIZED','CANCELLED','COMPLETED','PAYROLL_ELIGIBILITY_REASSIGNED','SUPERVISOR_APPROVALS_REASSIGNED'];
  if (item.entityType === 'staff_movement' && item.eventType === 'COMPLETED' && item.metadata?.employeeRecipient === true) {return '/dashboard';}
  if (item.entityType === 'staff_movement' && movementEvents.includes(item.eventType) && /^[1-9]\d*$/.test(String(item.entityId)) && Number.isSafeInteger(Number(item.entityId))) {return '/staff-movement/'+item.entityId;}
  if (item.eventType === 'EMPLOYEE_SBU_REASSIGNED') {
    return permissions.map(value => value.toUpperCase()).includes('APPROVE_EMPLOYEES') ? '/authorization-center' : '/notifications';
  }
  if (item.audience === 'ACTOR_QUEUE') {
    const destination = queues[item.eventType];
    if (!destination) {return '/notifications';}
    const [path, ...required] = destination;
    const granted = new Set(permissions.map(value => value.toUpperCase()));
    return required.every(permission => granted.has(permission)) ? path : '/notifications';
  }
  return (item.entityId && ownerPages[item.entityType]) || '/notifications';
}
