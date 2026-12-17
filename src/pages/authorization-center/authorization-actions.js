import {
  complaintService,
  departmentService,
  employeeService,
  exitService,
  leaveService,
  payrollService,
  recruitmentService,
  trainingService,
  userService,
} from '@/api';
import { loanService } from '@/api/loan.service';
import { jobRoleService } from '@/api/job-role.service';
import { companyService } from '@/api/company.service';
import { TRAINING_STATUS } from './authorization-constants';

const actions = {
  complaints: {
    approve: (id, note) => complaintService.approveComplaint(id, { note }),
    reject: (id, note) => complaintService.rejectComplaint(id, { note }),
  },
  companies: {
    approve: (id, note) => companyService.approveChange(id, note),
    reject: (id, note) => companyService.rejectChange(id, note),
  },
  departments: {
    approve: (id, note) => departmentService.approveChange(id, note),
    reject: (id, note) => departmentService.rejectChange(id, note),
  },
  'job roles': {
    approve: (id, note) => jobRoleService.approveChange(id, note),
    reject: (id, note) => jobRoleService.rejectChange(id, note),
  },
  users: {
    approve: (id, note) => userService.approveChangeRequest(id, note),
    reject: (id, note) => userService.rejectChangeRequest(id, note),
  },
  loans: {
    approve: (id, note) => loanService.approveLoan(id, note),
    reject: (id, note) => loanService.rejectLoan(id, note),
  },
  payrolls: {
    approve: (id, note) => payrollService.approvePayrollBatch(id, note),
    reject: (id, note) => payrollService.rejectPayrollBatch(id, note),
  },
  'payroll overrides': {
    approve: (id, note) => payrollService.approveOverride(id, note),
    reject: (id, note) => payrollService.rejectOverride(id, note),
  },
  employees: {
    approve: (id, note) => employeeService.approveMaintenance(id, note),
    reject: (id, note) => employeeService.rejectMaintenance(id, note),
  },
  'job postings': {
    approve: (id, note) => recruitmentService.approveJobPosting(id, note),
    reject: (id, note) => recruitmentService.rejectJobPosting(id, note),
  },
  leaves: {
    approve: (id, note) => leaveService.approveLeave(id, note),
    reject: (id, note) => leaveService.rejectLeave(id, note),
  },
  exits: {
    approve: (id, note) => exitService.approveExit(id, note),
    reject: (id, note) => exitService.rejectExit(id, note),
  },
};

const trainingActions = {
  [TRAINING_STATUS.PENDING_SUPERVISOR]: {
    approve: (id, note) => trainingService.approveSupervisor(id, note),
    reject: (id, note) => trainingService.rejectSupervisor(id, note),
  },
  [TRAINING_STATUS.PENDING_HR]: {
    approve: (id, note) => trainingService.approveFinal(id, note),
    reject: (id, note) => trainingService.rejectFinal(id, note),
  },
};

const resolveActions = (moduleName, item) =>
  moduleName === 'training requests' ? trainingActions[item?.status] : actions[moduleName];

export async function submitAuthorization(moduleName, item, action, note) {
  if (moduleName === 'loans' && item?.eventRequests?.length) {return loanService.decideEvent(item.id, item.eventRequests[0].id, action, note);}
  const handler = resolveActions(moduleName, item)?.[action];
  if (!handler) {throw new Error(`Authorization is not handled for module '${moduleName}'`);}
  return handler(item.id, note);
}
