import { loanService } from '@/api/loan.service';
import { LoanUtil } from '@/components/cooperative/loan.utils';
import { downloadRepaymentSchedule } from '@/components/cooperative/repayment-schedule';
import { PaginationIconsOnly } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import {
  DataPanel,
  LoadError,
  PageHeader,
  RowActions,
  StatCard,
  StatusBadge,
  formatCurrency,
  formatDate,
  rowOpenProps,
} from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLoad } from '@/hooks/use-load';
import { useGlobalContext } from '@/state/context';
import { hasPermission } from '@/utils/permissions';
import { RefreshCw } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { LoanDetailsDialog, LoanReviewSheet } from './loan-form';

const fetchTotals = () => loanService.getLoanDashboard();

const isAwaitingReview = (loan) => loan.status?.toUpperCase() === 'PENDING_REVIEW';

// A schedule exists once a loan is approved.
const hasSchedule = (loan) => ['PENDING_DISBURSEMENT', 'ACTIVE', 'PAID_OFF'].includes(loan.status?.toUpperCase());

export default function Cooperative() {
  const { currentUser } = useGlobalContext();
  const [openLoan, setOpenLoan] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [rows, setRows] = useState(25);

  const {
    data,
    loading,
    error,
    reload: reloadLoans,
  } = useLoad(useCallback(() => loanService.getLoans(currentPage, rows), [currentPage, rows]));
  const { data: totalsData, loading: totalsLoading, error: totalsError, reload: reloadTotals } = useLoad(fetchTotals);
  const totals = totalsData?.data;
  const pages = data?.pagination?.pages || 1;

  const loadData = () => {
    reloadLoans();
    reloadTotals();
  };

  const loans = useMemo(
    () =>
      (data?.data ?? []).map((loan) => {
        const { monthlyDeduction, totalRepayment } = LoanUtil.calculations(loan);
        return {
          ...loan,
          employeeName: loan.employee ? `${loan.employee.firstName} ${loan.employee.lastName}` : 'Unknown',
          monthlyDeduction,
          totalRepayment,
        };
      }),
    [data],
  );

  const canReview = (loan) => isAwaitingReview(loan) && hasPermission(currentUser, 'MANAGE_LOANS');
  const closeLoan = () => setOpenLoan(null);

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader
          title="Cooperative / thrift and loans"
          description="Review loan requests and follow employee loans."
          actions={
            <Button variant="outline" size="icon" onClick={loadData} aria-label="Refresh loans" title="Refresh loans">
              <RefreshCw className={loading || totalsLoading ? 'animate-spin' : ''} aria-hidden="true" />
            </Button>
          }
        />

        {totalsError ? (
          <LoadError
            title="Couldn't load loan totals"
            error={totalsError}
            onRetry={reloadTotals}
            className="rounded-lg border bg-card"
          />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(15rem,100%),1fr))] gap-4" aria-busy={totalsLoading}>
            <StatCard label="Total disbursed (active)" value={totals ? formatCurrency(totals.activeLoanSum || 0) : '–'} />
            <StatCard label="Active loans" value={totals ? totals.activeLoans || 0 : '–'} />
            <StatCard label="Paid off loans" value={totals ? totals.paidOffLoans || 0 : '–'} />
          </div>
        )}

        <DataPanel
          loading={loading}
          error={error}
          onRetry={reloadLoans}
          isEmpty={!loans.length}
          empty={{ title: 'No loans yet', description: 'Employee loan requests will appear here.' }}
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
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Principal</TableHead>
                <TableHead className="text-right">Monthly deduction</TableHead>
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
                <TableRow key={loan.id} {...rowOpenProps(() => setOpenLoan(loan))}>
                  <TableCell>
                    <p className="font-medium">{loan.employeeName}</p>
                    <p className="text-xs text-muted-foreground">{loan.employee?.staffId}</p>
                  </TableCell>
                  <TableCell>{loan.loanType?.name ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(loan.principalAmount)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(loan.monthlyDeduction)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(loan.startDate)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(loan.endDate)}</TableCell>
                  <TableCell>
                    <StatusBadge status={loan.status} />
                  </TableCell>
                  <TableCell>
                    <RowActions
                      ariaLabel={`Actions for ${loan.employeeName}, ${formatCurrency(loan.principalAmount)}`}
                      items={[
                        { label: canReview(loan) ? 'Review request' : 'View details', onSelect: () => setOpenLoan(loan) },
                        {
                          label: 'Download schedule',
                          onSelect: () => downloadRepaymentSchedule(loan),
                          hidden: !hasSchedule(loan),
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

      {openLoan && canReview(openLoan) ? (
        <LoanReviewSheet
          loan={openLoan}
          onClose={closeLoan}
          onReviewed={() => {
            closeLoan();
            loadData();
          }}
        />
      ) : null}
      {openLoan && !canReview(openLoan) ? (
        <LoanDetailsDialog
          loan={openLoan}
          onClose={closeLoan}
          onDownloadSchedule={hasSchedule(openLoan) ? () => downloadRepaymentSchedule(openLoan) : undefined}
        />
      ) : null}
    </div>
  );
}
