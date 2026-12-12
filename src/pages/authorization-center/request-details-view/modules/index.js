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
  loans: loanSchema,
  employees: EmployeeSchema,
  leaves: leaveSchema,
  'job postings': jobPostingSchema,
  exits: exitSchema,
  'training requests': trainingRequestSchema,
  complaints: complaintSchema,
};
