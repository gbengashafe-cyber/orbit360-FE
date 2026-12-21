import { employeeService } from '@/api';
import { DataPanel } from '@/components/system';
import { useCallback, useEffect, useState } from 'react';
import LeaveManagementComponent from '../components/selfservice/LeaveManagement';

export default function LeaveManagementPage() {
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadEmployee = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await employeeService.getUserEmployeeData();
      const employeeRecord = response?.data || response || null;
      if (!employeeRecord?.id) throw new Error('Your employee profile is unavailable. Please contact support.');
      setEmployee(employeeRecord);
    } catch (loadError) {
      setEmployee(null);
      setError(loadError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmployee();
  }, [loadEmployee]);

  return (
    <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      {loading || error || !employee ? (
        <DataPanel
          loading={loading}
          error={error || (!loading ? 'Your employee profile is unavailable. Please contact support.' : null)}
          onRetry={loadEmployee}
          skeletonRows={6}
        />
      ) : (
        <LeaveManagementComponent employee={employee} />
      )}
    </main>
  );
}
