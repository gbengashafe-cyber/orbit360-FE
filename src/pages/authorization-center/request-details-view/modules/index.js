import { complaintSchema } from './complaint';
import { EmployeeSchema } from './employee';
import { exitSchema } from './exits';
import { jobPostingSchema } from './job-posting';
import { leaveSchema } from './leave';
import { loanSchema } from './loan';
import { payrollBatchSchema } from './payroll-batch';
import { trainingRequestSchema } from './training-request';
import { userSchema } from './user';
import { jobRoleSchema } from './job-role';
import { departmentSchema } from './department';
import { companySchema } from './company';

export const MODULE_SCHEMAS = {
  users: userSchema,
  'job roles': jobRoleSchema,
  departments: departmentSchema,
  companies: companySchema,
  payrolls: payrollBatchSchema,
  'payroll overrides': {
    module: 'payroll overrides',
    sections: [{ title: 'Payroll override', fields: [
      { label: 'Batch Reference', path: 'batch.batchId', type: 'string' },
      { label: 'Company', path: 'batch.company.name', type: 'string' },
      { label: 'Pay Period', path: 'batch.payPeriod', type: 'string' },
      { label: 'Record Count', path: 'batch.recordCount', type: 'number' },
      { label: 'Status', path: 'status', type: 'badge' },
    ] }],
  },
  loans: loanSchema,
  employees: EmployeeSchema,
  leaves: leaveSchema,
  'job postings': jobPostingSchema,
  exits: exitSchema,
  'training requests': trainingRequestSchema,
  complaints: complaintSchema,
};
