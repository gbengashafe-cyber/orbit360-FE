import { employeeService, userService } from '@/api';

import { useEffect, useState } from 'react';
import ExitManagementComponent from '../components/selfservice/ExitManagement';

export default function ExitManagementPage() {
  const [, setCurrentUser] = useState(null);
  const [currentEmployeeData, setCurrentEmployeeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isHrAdmin, setIsHrAdmin] = useState(false);
  const [, setAllEmployees] = useState([]);
  const [selectedEmployeeId] = useState('self');
  const [, setSelfEmployeeRecord] = useState(null);

  useEffect(() => {
    loadBaseData();
  }, []);

  const loadDataForEmployee = async (employee) => {
    if (!employee) {
      setCurrentEmployeeData(null);
      return;
    }
    setCurrentEmployeeData(employee);
  };

  const loadBaseData = async () => {
    setLoading(true);
    try {
      // Get current user
      const userResponse = await userService.getCurrentUser();
      const user = userResponse?.data || userResponse;
      setCurrentUser(user);

      // Get employee record to find department
      let userEmployeeRecord = null;
      let allEmpsData = [];
      const userIsHrAdmin = user.role && ['admin', 'admin_officer'].includes(user.role);

      // If HR admin, fetch all employees from all departments using pagination
      if (userIsHrAdmin) {
        const employeesResponse = await employeeService.getEmployees({ page: 1, rows: 500 });
        allEmpsData = Array.isArray(employeesResponse?.data)
          ? employeesResponse.data
          : Array.isArray(employeesResponse)
            ? employeesResponse
            : [];
        userEmployeeRecord = allEmpsData.find((e) => e.email === user.email) || null;
        setAllEmployees(allEmpsData);
      } else {
        try {
          const empData = await employeeService.getUserEmployeeData();
          userEmployeeRecord = empData?.data || empData;

          // Add department information if missing
          if (userEmployeeRecord && !userEmployeeRecord.departmentName) {
            userEmployeeRecord.departmentName = userEmployeeRecord.department?.name || userEmployeeRecord.departmentName || 'N/A';
          }
        } catch (err) {
          console.warn('Could not fetch user employee data:', err);
        }
      }

      // Check if HR admin
      setIsHrAdmin(userIsHrAdmin);

      // Set self employee record and load data
      if (userEmployeeRecord) {
        setSelfEmployeeRecord(userEmployeeRecord);
        if (selectedEmployeeId === 'self') {
          await loadDataForEmployee(userEmployeeRecord);
        } else {
          const targetEmployee = allEmpsData.find((e) => String(e.id) === String(selectedEmployeeId));
          await loadDataForEmployee(targetEmployee);
        }
      } else {
        // Fallback if employee record not found
        const basicEmployeeData = {
          id: user.id,
          firstName: user.full_name?.split(' ')[0] || 'User',
          lastName: user.full_name?.split(' ').slice(1).join(' ') || '',
          email: user.email,
          departmentName: user.department || 'general',
          jobRole: 'Employee',
          status: 'active',
        };
        setSelfEmployeeRecord(basicEmployeeData);
        if (selectedEmployeeId === 'self') {
          setCurrentEmployeeData(basicEmployeeData);
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-700 mx-auto"></div>
      </div>
    );
  }

  if (!currentEmployeeData) {
    return <div className="p-8 text-center text-red-500">Could not load employee data. Please contact support.</div>;
  }

  return (
    <div className="p-4 lg:p-8 min-h-screen" style={{ backgroundColor: '#F5F5F5' }}>
      <div className="max-w-7xl mx-auto space-y-8">


        <ExitManagementComponent employee={currentEmployeeData} isHrAdmin={isHrAdmin} onUpdate={loadBaseData} />
      </div>
    </div>
  );
}
