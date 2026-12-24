import { PayslipHistoryList } from './payslip-history-list';

export const EmployeePayslipView = ({ records, employeeRecordId, isLoading, error, onRetry, ...paging }) => {
  if (!employeeRecordId) {
    return (
      <div className="p-8 text-center text-gray-600">
        <h2 className="text-xl font-semibold">No Employee Data Found</h2>
        <p>Your user account is not linked to an employee record. Please contact HR.</p>
      </div>
    );
  }
  return (
    <PayslipHistoryList
      records={records}
      isLoading={isLoading}
      error={error}
      onRetry={onRetry}
      {...paging}
      emptyDescription="Your payslips appear here once payroll is approved."
    />
  );
};
