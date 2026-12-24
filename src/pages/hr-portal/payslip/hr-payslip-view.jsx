import { PayslipHistoryList } from './payslip-history-list';

export const HrPayslipView = ({ records, isLoading, error, onRetry, ...paging }) => {
  return (
    <PayslipHistoryList
      records={records}
      isLoading={isLoading}
      error={error}
      onRetry={onRetry}
      {...paging}
      emptyDescription="This employee has no approved payslips."
    />
  );
};
