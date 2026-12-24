import { employeeService, payrollService } from '@/api';
import { logger } from '@/utils';
import { useCallback, useEffect, useRef, useState } from 'react';

export const PAYSLIPS_PER_PAGE = 10;
const LOAD_ERROR = 'Check your connection and try again.';

const getEmployeePage = (id, page) => payrollService.getPayrollByEmployee({ id, page, rows: PAYSLIPS_PER_PAGE });

export const usePayslips = ({ isHrView, employeeId }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [payrollRecords, setPayrollRecords] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [allEmployees, setAllEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  // Only the latest load may update the page, so a slow response never shows under another employee or view.
  const latestLoad = useRef(0);

  // `getPayslips` resolves to one page of the payslips API, or null when there is nothing to load. Earlier records are
  // cleared first, so a failure never leaves them on screen.
  const load = useCallback(async (getPayslips, nextPage = 1) => {
    const id = ++latestLoad.current;
    const isLatest = () => id === latestLoad.current;

    setLoading(true);
    setError(null);
    setPayrollRecords([]);
    setPage(nextPage);

    try {
      const response = await getPayslips(isLatest);
      if (isLatest()) {
        setPayrollRecords(response?.data ?? []);
        setTotal(response?.pagination?.total ?? 0);
      }
    } catch (err) {
      logger.error({ caller: 'Load payslips', payload: err });
      if (isLatest()) setError(err?.message || LOAD_ERROR);
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, []);

  const loadOwnPayslips = useCallback(
    async (nextPage) => {
      // Stay in the loading state until the signed-in employee is known, so an empty list never flashes first.
      if (!employeeId) return;
      await load(
        () => employeeService.getEmployeePayrollRecords(employeeId, { page: nextPage, rows: PAYSLIPS_PER_PAGE }),
        nextPage,
      );
    },
    [employeeId, load],
  );

  const loadView = useCallback(async () => {
    setSelectedEmployee(null);

    if (!isHrView) {
      await loadOwnPayslips(1);
      return;
    }

    await load(async (isLatest) => {
      setLoadingEmployees(true);
      try {
        const employees = (await employeeService.getEmployees({ rows: 1000 })).data ?? [];
        if (!isLatest()) return null;
        setAllEmployees(employees);
        if (!employees.length) return null;
        setSelectedEmployee(employees[0]);
        return await getEmployeePage(employees[0].id, 1);
      } finally {
        if (isLatest()) setLoadingEmployees(false);
      }
    });
  }, [isHrView, load, loadOwnPayslips]);

  useEffect(() => {
    loadView();
    return () => {
      latestLoad.current += 1;
    };
  }, [loadView]);

  const handleEmployeeChange = async (id) => {
    const employee = allEmployees.find((e) => e.id === Number(id));
    if (!employee) return;
    setSelectedEmployee(employee);
    await load(() => getEmployeePage(employee.id, 1));
  };

  const changePage = (nextPage) => {
    if (!isHrView) return loadOwnPayslips(nextPage);
    return selectedEmployee ? load(() => getEmployeePage(selectedEmployee.id, nextPage), nextPage) : loadView();
  };

  const retry = () => changePage(page);

  return {
    loading,
    error,
    retry,
    page,
    total,
    changePage,
    allEmployees,
    selectedEmployee,
    payrollRecords,
    handleEmployeeChange,
    loadingEmployees,
  };
};
