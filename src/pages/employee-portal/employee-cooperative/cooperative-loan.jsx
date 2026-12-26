import { loanService } from '@/api/loan.service';
import { LoanUtil } from '@/components/cooperative/loan.utils';
import { PaginationIconsOnly } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import {
  DataPanel,
  DetailList,
  PageHeader,
  RowActions,
  StatusBadge,
  formatCurrency,
  formatDate,
  formatDateRange,
  rowOpenProps,
} from '@/components/system';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLoad } from '@/hooks/use-load';
import { describeLoadError } from '@/utils/load-error';
import { RefreshCw } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import LoanRequestCancellationDialog from './loan-cancellation-dialog';
import EmployeeLoanForm from './loan-request-form';

const hasStatus = (loan, ...statuses) => statuses.includes(loan?.status?.toUpperCase());

// The API only accepts edits while a request is awaiting review.
const canEdit = (loan) => hasStatus(loan, 'PENDING_REVIEW');

const fetchLoanTypes = () => loanService.getLoanTypes();

export function EmployeeCooperative() {
  const [selectedLoan, setSelectedLoan] = useState(null);
  const [viewing, setViewing] = useState(null);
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
      `Loan Type: ${loan.loanType?.name ?? '—'}`,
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

  const openEdit = (loan) => {
    setViewing(null);
    setSelectedLoan(loan);
    setShowLoanForm(true);
  };

  const openCancellation = (loan) => {
    setViewing(null);
    setSelectedLoan(loan);
    setShowCancellationModal(true);
  };

  const closeDialogs = () => {
    setShowLoanForm(false);
    setShowCancellationModal(false);
    setSelectedLoan(null);
  };

  const handleSaved = () => {
    closeDialogs();
    loadData();
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader
          title="Cooperative / thrift and loans"
          description="View and make loan requests."
          actions={
            <>
              <Button variant="outline" size="icon" onClick={() => loadData()} aria-label="Refresh loan requests" title="Refresh loan requests">
                <RefreshCw className={loading ? 'animate-spin' : ''} />
              </Button>
              <Button onClick={() => setShowLoanForm(true)} disabled={Boolean(loanTypesError)}>
                New loan request
              </Button>
            </>
          }
        />
        {loanTypesError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm">
            <p>Loan types couldn&apos;t load, so a new request can&apos;t be started. {describeLoadError(loanTypesError)}</p>
            <Button variant="secondary" size="sm" onClick={() => loadLoanTypes()}>
              Try again
            </Button>
          </div>
        ) : null}
        {showLoanForm ? (
          <EmployeeLoanForm loan={selectedLoan} loanTypes={loanTypes} open onOpenChange={closeDialogs} onSuccess={handleSaved} />
        ) : null}

        {showCancellationModal ? (
          <LoanRequestCancellationDialog loan={selectedLoan} open onOpenChange={closeDialogs} onSuccess={handleSaved} />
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
                <TableHead className="text-right">Principal</TableHead>
                <TableHead className="text-right">Monthly deduction</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Start date</TableHead>
                <TableHead>End date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loans.map((loan) => (
                <TableRow key={loan.id} {...rowOpenProps(() => setViewing(loan))}>
                  <TableCell className="font-medium">{loan.loanType?.name ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(loan.principalAmount)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(loan.monthlyDeduction)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(loan.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(loan.startDate)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(loan.endDate)}</TableCell>
                  <TableCell>
                    <StatusBadge status={loan.status} />
                  </TableCell>
                  <TableCell>
                    <RowActions
                      ariaLabel={`Actions for ${loan.loanType?.name ?? 'loan'}, ${formatCurrency(loan.principalAmount)}`}
                      items={[
                        { label: 'View details', onSelect: () => setViewing(loan) },
                        { label: 'Edit request', onSelect: () => openEdit(loan), hidden: !canEdit(loan) },
                        {
                          label: 'Download schedule',
                          onSelect: () => downloadRepaymentSchedule(loan),
                          hidden: !hasStatus(loan, 'ACTIVE'),
                        },
                        {
                          label: 'Cancel request…',
                          onSelect: () => openCancellation(loan),
                          hidden: !hasStatus(loan, 'PENDING_APPROVAL', 'PENDING_REVIEW'),
                          destructive: true,
                        },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataPanel>
      </div>

      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          {viewing ? (
            <>
              <DialogHeader>
                <DialogTitle>Loan request details</DialogTitle>
                <DialogDescription>{viewing.loanType?.name ?? 'Loan'}</DialogDescription>
              </DialogHeader>
              <DetailList
                items={[
                  { label: 'Status', value: <StatusBadge status={viewing.status} /> },
                  { label: 'Requested', value: formatDate(viewing.createdAt) },
                  { label: 'Principal', value: formatCurrency(viewing.principalAmount) },
                  { label: 'Interest rate', value: `${viewing.interestRate}%` },
                  { label: 'Monthly deduction', value: formatCurrency(viewing.monthlyDeduction) },
                  { label: 'Total repayment', value: formatCurrency(viewing.totalRepayment) },
                  { label: 'Tenure', value: `${viewing.tenureMonths} month${viewing.tenureMonths === 1 ? '' : 's'}` },
                  { label: 'Repayment dates', value: formatDateRange(viewing.startDate, viewing.endDate) },
                  { label: 'Note', value: viewing.employeeNote, wide: true },
                  // As before, notes stay hidden while the request is with the approver.
                  !hasStatus(viewing, 'PENDING_APPROVAL') &&
                    viewing.reviewerNote && { label: 'Reviewer note', value: viewing.reviewerNote, wide: true },
                  !hasStatus(viewing, 'PENDING_APPROVAL') &&
                    viewing.approverNote && { label: 'Approver note', value: viewing.approverNote, wide: true },
                ]}
              />
              {canEdit(viewing) ? (
                <div className="flex justify-end border-t pt-4">
                  <Button variant="secondary" onClick={() => openEdit(viewing)}>
                    Edit request
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
