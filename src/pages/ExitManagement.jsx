import { employeeService, userService } from '@/api';
import { DataPanel, PageHeader } from '@/components/system';
import { useLoad } from '@/hooks/use-load';
import { getErrorStatus } from '@/utils/load-error';
import ExitManagementComponent from '../components/selfservice/ExitManagement';

// The signed-in user's own employee record, or null when the account has none. Any other failure is thrown: exit requests
// are looked up by employee ID, so a guessed ID could show or change someone else's.
const getOwnEmployee = async (user, isHrAdmin) => {
  if (isHrAdmin) {
    const response = await employeeService.getEmployees({ page: 1, rows: 500 });
    const employees = Array.isArray(response?.data) ? response.data : [];
    return employees.find((employee) => employee.email === user.email) ?? null;
  }

  try {
    const response = await employeeService.getUserEmployeeData();
    const employee = response?.data || response;
    return employee?.id ? { ...employee, departmentName: employee.departmentName || employee.department?.name || 'N/A' } : null;
  } catch (error) {
    if (getErrorStatus(error) === 404) return null;
    throw error;
  }
};

const fetchBaseData = async () => {
  const response = await userService.getCurrentUser();
  const user = response?.data || response;
  const isHrAdmin = ['admin', 'admin_officer'].includes(user?.role);
  return { isHrAdmin, employee: await getOwnEmployee(user, isHrAdmin) };
};

export default function ExitManagementPage() {
  const { data, loading, error, reload } = useLoad(fetchBaseData);

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      {data?.employee ? (
        <ExitManagementComponent employee={data.employee} isHrAdmin={data.isHrAdmin} onUpdate={() => reload({ silent: true })} />
      ) : (
        <div className="space-y-6">
          <PageHeader title="Exit management" description="Submit and track your offboarding process." />
          <DataPanel
            loading={loading}
            error={error}
            onRetry={reload}
            isEmpty
            empty={{
              title: 'No employee record',
              description: 'Your account is not linked to an employee record. Contact HR to use this page.',
            }}
          />
        </div>
      )}
    </div>
  );
}
