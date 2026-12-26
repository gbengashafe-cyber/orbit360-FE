import { downloadFile } from '@/utils/download-file';

/**
 * Saves a loan's repayment schedule as CSV, for the employee and HR loan pages.
 * `loan` needs `monthlyDeduction` and `totalRepayment` from `LoanUtil.calculations`.
 * The interest split here differs from payroll's; see F10 in PROJECT-TODO.md before changing any figure.
 */
export const downloadRepaymentSchedule = (loan) => {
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

  downloadFile(
    csvContent,
    `Loan_Repayment_Schedule_${employeeName.replace(' ', '_')}_${new Date().toISOString().split('T')[0]}.csv`,
  );
};
