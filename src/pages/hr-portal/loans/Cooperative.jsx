import { loanService } from '@/api/loan.service';
import { LoanUtil } from '@/components/cooperative/loan.utils';
import { Button } from '@/components/ui/button';
import { DataPanel, LoadError, PageHeader, StatCard, StatusBadge, formatDate } from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLoad } from '@/hooks/use-load';
import { RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LoanForm } from './loan-form';

const fetchLoans = () => loanService.getLoans();
const fetchTotals = () => loanService.getLoanDashboard();

export default function Cooperative() {
  const [showLoanForm, setShowLoanForm] = useState(false);
  const [editingLoan, setEditingLoan] = useState({ principalAmount: 0 });
  const { data, loading, error, reload: reloadLoans } = useLoad(fetchLoans);
  const { data: totalsData, loading: totalsLoading, error: totalsError, reload: reloadTotals } = useLoad(fetchTotals);
  const totals = totalsData?.data;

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

  const handleEdit = (loan) => {
    setEditingLoan(loan);
    setShowLoanForm(true);
  };

  const getEmployeeName = (employee) => {
    return employee ? `${employee.firstName} ${employee.lastName}` : 'Unknown';
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader title="Cooperative / thrift and loans" description="Manage employee loans." actions={<div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={loadData} aria-label="Refresh loans" title="Refresh loans">
              <RefreshCw className={`w-4 h-4 ${loading || totalsLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>} />
        {showLoanForm ? (
          <LoanForm
            key={editingLoan?.id ?? 'new'}
            loan={editingLoan}
            showForm={showLoanForm}
            setShowForm={setShowLoanForm}
            onCancel={() => setShowLoanForm(false)}
            loadData={loadData}
          />
        ) : null}

        {totalsError ? (
          <LoadError
            title="Couldn't load loan totals"
            error={totalsError}
            onRetry={reloadTotals}
            className="rounded-lg border bg-card"
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy={totalsLoading}>
            <StatCard label="Total disbursed (active)" value={totals ? `₦${(totals.activeLoanSum || 0).toLocaleString()}` : '–'} />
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
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Principal</TableHead>
                <TableHead>Monthly Deduction</TableHead>
                <TableHead>Start Date</TableHead>
                <TableHead>End Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loans.map((loan) => (
                <TableRow key={loan.id}>
                  <TableCell>{getEmployeeName(loan?.employee)}</TableCell>
                  <TableCell className="capitalize">{loan.loanType?.name?.toUpperCase()}</TableCell>
                  <TableCell>₦{loan.principalAmount?.toLocaleString()}</TableCell>
                  <TableCell>₦{loan.monthlyDeduction?.toLocaleString()}</TableCell>
                  <TableCell>{formatDate(loan.startDate)}</TableCell>
                  <TableCell>{formatDate(loan.endDate)}</TableCell>
                  <TableCell><StatusBadge status={loan.status} /></TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => handleEdit(loan)}>
                        View
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => downloadRepaymentSchedule(loan)}>
                        Schedule
                      </Button>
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
