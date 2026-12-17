import { departmentService, userService } from '@/api';
import { companyService } from '@/api/company.service';
import { jobRoleService } from '@/api/job-role.service';

const dataOf = (response) => response?.data ?? null;

// Some modules show "current vs requested" in the dialog, so opening an item loads the
// current record (and a display name for its parent) alongside the change request.
const loaders = {
  companies: {
    label: 'company',
    load: async (item) => ({
      currentCompanyState: item.companyId ? dataOf(await companyService.getCompanyById(item.companyId)) : null,
    }),
  },
  departments: {
    label: 'department',
    load: async (item) => {
      const [current, company] = await Promise.all([
        item.departmentId ? departmentService.getDepartmentById(item.departmentId) : null,
        item.companyId ? companyService.getCompanyById(item.companyId) : null,
      ]);
      return { currentDepartmentState: dataOf(current), companyName: company?.data?.name };
    },
  },
  'job roles': {
    label: 'job role',
    load: async (item) => {
      const [current, department] = await Promise.all([
        item.jobRoleId ? jobRoleService.getJobRoleById(item.jobRoleId) : null,
        item.departmentId ? departmentService.getDepartmentById(item.departmentId) : null,
      ]);
      return { currentRoleState: dataOf(current), departmentName: department?.data?.name };
    },
  },
  users: {
    label: 'account',
    load: async (item) => ({
      currentUserState: item.userId ? dataOf(await userService.getUserById(item.userId)) : null,
    }),
  },
};

export async function loadItemDetails(moduleName, item) {
  const loader = loaders[moduleName];
  if (!loader) {return item;}
  try {
    return { ...item, ...(await loader.load(item)) };
  } catch (error) {
    throw new Error(error?.message || `Unable to load the current ${loader.label}.`, { cause: error });
  }
}
