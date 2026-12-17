import { complaintTypeLabel, submitterName } from '@/pages/complaints/complaint.constants';
import { format } from 'date-fns';

export const getStatusColor = (status) => {
  const colors = {
    active: 'bg-green-100 text-green-700',
    approved: 'bg-green-100 text-green-700',
    archived: 'bg-gray-100 text-gray-700',
    authorized: 'bg-blue-100 text-blue-700',
    cancelled: 'bg-gray-100 text-gray-700',
    cleared: 'bg-green-100 text-green-800',
    closed: 'bg-gray-100 text-gray-700',
    completed: 'bg-green-100 text-green-700',
    draft: 'bg-gray-100 text-gray-700',
    failed: 'bg-red-100 text-red-700',
    final_approved: 'bg-emerald-100 text-emerald-700',
    final_rejected: 'bg-red-100 text-red-700',
    generated: 'bg-blue-100 text-blue-700',
    hearing_scheduled: 'bg-purple-100 text-purple-700',
    hr_approved: 'bg-green-100 text-green-700',
    hr_rejected: 'bg-red-100 text-red-700',
    hr_reviewing: 'bg-yellow-100 text-yellow-700',
    in_progress: 'bg-blue-100 text-blue-700',
    investigating: 'bg-orange-100 text-orange-700',
    issues: 'bg-orange-100 text-orange-800',
    not_started: 'bg-gray-100 text-gray-700',
    on_hold: 'bg-yellow-100 text-yellow-700',
    open: 'bg-blue-100 text-blue-700',
    overdue: 'bg-red-100 text-red-700',
    paid: 'bg-emerald-100 text-emerald-700',
    paid_off: 'bg-blue-100 text-blue-700',
    pending: 'bg-yellow-100 text-yellow-700',
    penalty_applied: 'bg-red-100 text-red-700',
    pending_approval: 'bg-yellow-300 text-yellow-900',
    pending_disbursement: 'bg-green-100 text-yellow-700',
    pending_hr_approval: 'bg-yellow-100 text-yellow-700',
    pending_review: 'bg-yellow-100 text-yellow-800',
    pending_supervisor_approval: 'bg-orange-100 text-orange-700',
    processed: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
    rejected_by_approver: 'bg-red-100 text-red-700',
    rejected_by_reviewer: 'bg-red-100 text-red-700',
    reported:'bg-blue-100 text-blue-700',
    resolved: 'bg-green-100 text-green-700',
    submitted: 'bg-blue-100 text-blue-700',
    supervisor_approved: 'bg-green-100 text-green-700',
    supervisor_rejected: 'bg-red-100 text-red-700',
    exited: 'bg-red-100 text-red-700',
    terminated: 'bg-red-100 text-red-700',
    treated: 'bg-yellow-100 text-yellow-700',
    under_investigation: 'bg-yellow-100 text-yellow-700',
    under_review: 'bg-yellow-100 text-yellow-700',
    verdict_delivered: 'bg-orange-100 text-orange-700',
  };
  return colors[status?.toLowerCase()] || 'bg-gray-100 text-gray-700';
};

export const getTransactionProps = (transaction, moduleName) => {
  let type = '_';
  let description = '_';
  let initiator = '_';
  let createdAt = transaction.createdAt ? format(new Date(transaction.createdAt), 'dd-MMM-yyyy') : '_';

  switch (moduleName) {
    case 'companies':
      initiator = `User ${transaction.requestedBy}`;
      break;
    case 'departments':
      initiator = `User ${transaction.requestedBy}`;
      break;
    case 'job roles':
      description = transaction.title;
      initiator = `User ${transaction.requestedBy}`;
      break;
    case 'users':
      description = `${transaction.firstName} ${transaction.lastName}`;
      initiator = `User ${transaction.requestedBy}`;
      break;
    case 'loans':
      type = transaction?.eventRequests?.[0]?.eventType || transaction?.loanType?.name;
      description = `${transaction.employee.firstName} - ${transaction.principalAmount}`;
      initiator = transaction?.eventRequests?.[0]?.requester?.firstName || transaction?.reviewer?.firstName;
      if (transaction?.eventRequests?.[0]?.createdAt) {createdAt = format(new Date(transaction.eventRequests[0].createdAt), 'dd-MMM-yyyy');}
      break;
    case 'payrolls':
      type = 'Monthly Salaries';
      description = `Batch: ${transaction.payPeriod} | Count: ${transaction.recordCount}`;
      break;
    case 'payroll overrides':
      type = 'Payroll override';
      description = `Batch: ${transaction.batch?.payPeriod ?? '_'}`;
      initiator = `${transaction.initiator?.firstName ?? ''} ${transaction.initiator?.lastName ?? ''}`.trim();
      break;
    case 'employees':
      description = `${transaction.employee.firstName} ${transaction.employee.lastName}`;
      break;
    case 'leaves':
      type = transaction.type;
      initiator = `${transaction?.employee?.firstName} ${transaction?.employee?.lastName}`;
      break;
    case 'job postings':
      {
        type = transaction?.employment_type;
        description = transaction?.description?.substring(0, 50);
        initiator = transaction?.created_by;
      }
      break;
    case 'training requests':
      {
        type = transaction?.trainingType;
        description = transaction?.trainingDescription?.substring(0, 50);
        initiator = `${transaction?.employee?.firstName} ${transaction?.employee?.lastName}`;
      }

      break;
    case 'exits':
      type = 'Exit Request';
      description = `${transaction.employee.firstName} ${transaction.employee.lastName}`;
      initiator = `${transaction.employee.firstName} ${transaction.employee.lastName}`;
      break;
    case 'complaints':
      type = complaintTypeLabel(transaction?.complaintType);
      description = `${transaction?.reference ?? ''} ${transaction?.title ?? ''}`.trim();
      // Anonymous complaints never carry submitter details.
      initiator = submitterName(transaction);
      createdAt = transaction?.submittedAt ? format(new Date(transaction.submittedAt), 'dd-MMM-yyyy') : createdAt;
      break;
    default:
      type = transaction.actionType;
      description = transaction.name;
      initiator = `${transaction?.initiator?.firstName} ${transaction?.initiator?.lastName}`;
      break;
  }

  return { type, description, initiator, createdAt };
};
