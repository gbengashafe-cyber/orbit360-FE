import Decimal from 'decimal.js';

export class LoanUtil {
  static calculations = (loan) => {
    const { principalAmount, interestRate, tenureMonths, startDate, disbursementDate } = loan;
    const principal = new Decimal(principalAmount);
    const annualRate = new Decimal(interestRate).div(100);
    const tenure = new Decimal(tenureMonths);

    const monthlyRate = annualRate.div(12);
    const totalInterest = principal.mul(monthlyRate).mul(tenure);
    const totalRepayment = principal.plus(totalInterest);

    const monthlyDeduction = totalRepayment.div(tenure).toDecimalPlaces(2);
    const monthNumber = (date) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
    const firstMonth = startDate ? Math.max(monthNumber(startDate), disbursementDate ? monthNumber(disbursementDate) + 1 : monthNumber(startDate)) : null;
    const lastMonth = firstMonth === null ? null : firstMonth + Number(tenureMonths) - 1;
    const endDate = lastMonth === null ? null : `${Math.floor(lastMonth / 12)}-${String(lastMonth % 12 + 1).padStart(2, '0')}-01`;

    return {
      monthlyDeduction: monthlyDeduction.toNumber(),
      totalRepayment: totalRepayment.toDecimalPlaces(2).toNumber(),
      totalInterest: totalInterest.toDecimalPlaces(2).toNumber(),
      endDate,
    };
  };
}
