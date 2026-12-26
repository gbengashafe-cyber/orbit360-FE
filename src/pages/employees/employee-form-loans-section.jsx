import { LoanUtil } from '@/components/cooperative/loan.utils';
import { DataPanel, formatCurrency, formatDate } from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export const EmployeeLoans = ({ employeeLoans, totalAnnualLoanDeduction, totalMonthlyLoanDeduction }) => (
  <DataPanel title="Active loans and deductions" className="mt-6">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Loan type</TableHead>
          <TableHead className="text-right">Principal</TableHead>
          <TableHead className="text-right">Monthly deduction</TableHead>
          <TableHead>Start date</TableHead>
          <TableHead>End date</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {employeeLoans.map((loan) => (
          <TableRow key={loan.id}>
            <TableCell>{loan.loanType?.name ?? '—'}</TableCell>
            <TableCell className="text-right tabular-nums">{formatCurrency(loan.principalAmount)}</TableCell>
            <TableCell className="text-right tabular-nums">
              {formatCurrency(LoanUtil.calculations(loan).monthlyDeduction)}
            </TableCell>
            <TableCell className="whitespace-nowrap">{formatDate(loan.startDate)}</TableCell>
            <TableCell className="whitespace-nowrap">{formatDate(loan.endDate)}</TableCell>
          </TableRow>
        ))}
        <TableRow className="bg-gray-50 font-semibold">
          <TableCell colSpan={2}>Total monthly loan deduction</TableCell>
          <TableCell className="text-right tabular-nums">{formatCurrency(totalMonthlyLoanDeduction)}</TableCell>
          <TableCell colSpan={2} className="tabular-nums">
            Annual: {formatCurrency(totalAnnualLoanDeduction)}
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </DataPanel>
);
