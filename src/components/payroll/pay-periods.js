import { toLagosParts } from '@/components/system/format';

/** The latest `count` payroll periods ('YYYY-MM'), newest first, starting with the current month in Lagos. */
export const recentPayPeriods = (count, now = new Date()) => {
  const { year, month } = toLagosParts(now);
  return Array.from({ length: count }, (_, offset) => {
    const months = year * 12 + (month - 1) - offset;
    return `${Math.floor(months / 12)}-${String((months % 12) + 1).padStart(2, '0')}`;
  });
};
