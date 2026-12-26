import { loanService } from '@/api/loan.service';
import { LoanUtil } from '@/components/cooperative/loan.utils';
import { PaginationIconsOnly } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { DataPanel, PageHeader, StatusBadge, formatCurrency, formatDate } from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLoad } from '@/hooks/use-load';
import { describeLoadError } from '@/utils/load-error';
import { RefreshCw } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import LoanRequestCancellationDialog from './loan-cancellation-dialog';
import EmployeeLoanForm from './loan-request-form';

const fetchLoanTypes = () => loanService.getLoanTypes();

export function EmployeeCooperative() {
  const [selectedLoan, setSelectedLoan] = useState(null);
  const [showLoanForm, setShowLoanForm] = useState(false);
  const [showCancellationModal, setShowCancellationModal] = useState(false);
  const [rows, setRows] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  const {
    data,
    loading,
    error,
    reload: loadData,
  } = useLoad(useCallback(() => loanService.getMyLoans({ rows, page: currentPage }), [currentPage, rows]));
  const { data: loanTypesData, error: loanTypesError, reload: loadLoanTypes } = useLoad(fetchLoanTypes);
  const loanTypes = loanTypesData?.data ?? [];
  const pages = data?.pagination?.pages || 1;

  const loans = useMemo(
    () =>
      (data?.data ?? []).map((loan) => {
        const { monthlyDeduction, totalRepayment } = LoanUtil.calculations(loan);
        return {
          ...loan,
          employeeName: loan.employee ? `${loan.employee.firstName} ${loan.employee.lastName}` : 'Unknown',
          employeeEmail: loan.employee ? loan.employee.email : null,
          monthlyDeduction,
          totalRepayment,
        };
      }),
    [data],
  );

  const downloadRepaymentSchedule = (loan) => {
    const employeeName = loan.employee ? `${loan.employee.firstName} ${loan.employee.lastName}` : 'Unknown';

    // Calculate monthly interest rate
    const monthlyInterestRate = loan.interestRate / 12 / 100;
    const principal = loan.principalAmount;
    const months = loan.tenureMonths;

    // Generate repayment schedule
    let remainingBalance = principal;
    const schedule = [];
    const startDate = new Date(loan.startDate);

    for (let month = 1; month <= months; month++) {
      const interestPayment = remainingBalance * monthlyInterestRate;
      const principalPayment = loan.monthlyDeduction - interestPayment;
      remainingBalance = Math.max(0, remainingBalance - principalPayment);

      const paymentDate = new Date(startDate);
      paymentDate.setMonth(startDate.getMonth() + month - 1);

      schedule.push({
        month,
        paymentDate: paymentDate.toISOString().split('T')[0],
        monthlyPayment: loan.monthlyDeduction.toFixed(2),
        principalPayment: principalPayment.toFixed(2),
        interestPayment: interestPayment.toFixed(2),
        remainingBalance: remainingBalance.toFixed(2),
      });
    }

    // Create CSV content
    const headers = ['Loan Repayment Schedule', '', '', '', '', ''];

    const loanDetails = [
      `Employee: ${employeeName}`,
      `Loan Type: ${loan.loanType.replace('_', ' ')}`,
      `Principal Amount: ₦${principal.toLocaleString()}`,
      `Interest Rate: ${loan.interestRate}% per annum`,
      `Tenure: ${months} months`,
      `Monthly Deduction: ₦${loan.monthlyDeduction.toLocaleString()}`,
      `Total Repayment: ₦${loan.totalRepayment.toLocaleString()}`,
      `Start Date: ${loan.startDate}`,
      `End Date: ${loan.endDate}`,
      `Status: ${loan.status}`,
      '',
      '',
    ];

    const scheduleHeaders = [
      'Month',
      'Payment Date',
      'Monthly Payment (₦)',
      'Principal Payment (₦)',
      'Interest Payment (₦)',
      'Remaining Balance (₦)',
    ];

    const csvContent = [
      headers.join(','),
      ...loanDetails.map((detail) => `"${detail}"`),
      scheduleHeaders.join(','),
      ...schedule.map((row) =>
        [row.month, row.paymentDate, row.monthlyPayment, row.principalPayment, row.interestPayment, row.remainingBalance].join(
          ',',
        ),
      ),
    ].join('\n');

    // Download CSV
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Loan_Repayment_Schedule_${employeeName.replace(' ', '_')}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const handleCreate = () => {
    setShowLoanForm(true);
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader title="Cooperative / thrift and loans" description="View and make loan requests." actions={<div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={() => loadData()} aria-label="Refresh loan requests" title="Refresh loan requests">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
            <Button onClick={handleCreate} disabled={Boolean(loanTypesError)}>Initiate new request</Button>
          </div>} />
        {loanTypesError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm">
            <p>Loan types couldn&apos;t load, so a new request can&apos;t be started. {describeLoadError(loanTypesError)}</p>
            <Button variant="secondary" size="sm" onClick={() => loadLoanTypes()}>
              Try again
            </Button>
          </div>
        ) : null}
        {showLoanForm ? (
          <EmployeeLoanForm
            loan={selectedLoan}
            loanTypes={loanTypes}
            open={showLoanForm}
            onOpenChange={() => {
              setShowLoanForm(false);
              setSelectedLoan(null);
            }}
            onSuccess={() => {
              setSelectedLoan();
              loadData();
            }}
          />
        ) : null}

        {showCancellationModal ? (
          <LoanRequestCancellationDialog
            loan={selectedLoan}
            open={showCancellationModal}
            onOpenChange={() => {
              setShowCancellationModal(false);
              setSelectedLoan(null);
            }}
            onSuccess={() => {
              setShowCancellationModal(false);
              loadData();
            }}
          />
        ) : null}

        <DataPanel
          loading={loading}
          error={error}
          onRetry={loadData}
          isEmpty={!loans.length}
          empty={{ title: 'No loan requests yet', description: 'Loans you request will appear here with their status.' }}
          footer={
            <div className="px-4 py-6">
              <PaginationIconsOnly
                setCurrentPage={setCurrentPage}
                setRows={setRows}
                rows={rows}
                pages={pages}
                currentPage={currentPage}
              />
            </div>
          }
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Principal</TableHead>
                <TableHead>Monthly Deduction</TableHead>
                <TableHead>Request Date</TableHead>
                <TableHead>Start Date</TableHead>
                <TableHead>End Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loans.map((loan) => (
                <TableRow key={loan.id}>
                  <TableCell className="capitalize">{loan.loanType?.name?.toUpperCase()}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(loan.principalAmount)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(loan.monthlyDeduction)}</TableCell>
                  <TableCell>{formatDate(loan?.createdAt)}</TableCell>
                  <TableCell>{formatDate(loan.startDate)}</TableCell>
                  <TableCell>{formatDate(loan.endDate)}</TableCell>
                  <TableCell><StatusBadge status={loan.status} /></TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedLoan(loan);
                          setShowLoanForm(true);
                        }}
                      >
                        View
                      </Button>
                      {['PENDING_APPROVAL', 'PENDING_REVIEW'].includes(loan?.status?.toUpperCase()) ? (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            setSelectedLoan(loan);
                            setShowCancellationModal(true);
                          }}
                        >
                          Cancel
                        </Button>
                      ) : null}
                      {['ACTIVE'].includes(loan?.status?.toUpperCase()) ? (
                        <Button variant="outline" size="sm" onClick={() => downloadRepaymentSchedule(loan)}>Schedule</Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataPanel>
      </div>
    </div>
  );
}
