import { formatMonthLabel } from './format';

export interface LedgerCharge {
  date: string; // YYYY-MM-DD
  amount: number;
}

export interface LedgerPayment {
  date: string; // YYYY-MM-DD
  amount: number;
}

export interface MonthlyBillStatus {
  monthISO: string; // YYYY-MM
  monthLabel: string; // e.g., November 2026
  billed: number; // Charges in this month
  openingDue: number; // Unpaid carry-forward from previous months
  totalWithCarry: number; // openingDue + billed
  allocatedPaid: number; // FIFO payment allocated to this month's charges
  directPaymentsInMonth: number; // Raw payments dated in this month
  remainingDue: number; // Unpaid portion of THIS month's charges (billed - allocatedPaid)
  closingDue: number; // Cumulative unpaid at end of this month (openingDue + remainingDue)
  status: 'Paid' | 'Partial' | 'Pending';
}

export interface MonthlyLedgerSummary {
  months: MonthlyBillStatus[]; // newest first
  totalBilled: number;
  totalPaid: number;
  totalDue: number;
  totalAdvance: number;
}

/**
 * Computes month-wise bill status using FIFO (oldest-month-first) payment allocation.
 * Payments are not tied 1-to-1 to a single bill: any payment first settles
 * the oldest unpaid month(s) completely, and any remainder reduces the next month.
 */
export function computeMonthlyLedger(
  charges: LedgerCharge[],
  payments: LedgerPayment[]
): MonthlyLedgerSummary {
  const monthChargeMap = new Map<string, number>();
  const monthPayMap = new Map<string, number>();
  const allMonthKeys = new Set<string>();

  let totalBilled = 0;
  charges.forEach((c) => {
    const m = c.date.slice(0, 7);
    if (!m) return;
    allMonthKeys.add(m);
    monthChargeMap.set(m, +((monthChargeMap.get(m) || 0) + c.amount).toFixed(2));
    totalBilled = +(totalBilled + c.amount).toFixed(2);
  });

  let totalPaid = 0;
  payments.forEach((p) => {
    const m = p.date.slice(0, 7);
    if (!m) return;
    allMonthKeys.add(m);
    monthPayMap.set(m, +((monthPayMap.get(m) || 0) + p.amount).toFixed(2));
    totalPaid = +(totalPaid + p.amount).toFixed(2);
  });

  // Sort oldest -> newest for FIFO allocation
  const sortedMonthsAsc = Array.from(allMonthKeys).sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0
  );

  let paymentPool = totalPaid;
  let runningCarryDue = 0;

  const computedAsc: MonthlyBillStatus[] = sortedMonthsAsc.map((monthISO) => {
    const billed = monthChargeMap.get(monthISO) || 0;
    const directPaymentsInMonth = monthPayMap.get(monthISO) || 0;
    const openingDue = +runningCarryDue.toFixed(2);
    const totalWithCarry = +(openingDue + billed).toFixed(2);

    const allocatedPaid = +Math.min(billed, Math.max(0, paymentPool)).toFixed(2);
    paymentPool = +(paymentPool - allocatedPaid).toFixed(2);

    const remainingDue = +Math.max(0, billed - allocatedPaid).toFixed(2);
    const closingDue = +(openingDue + remainingDue).toFixed(2);
    runningCarryDue = closingDue;

    let status: MonthlyBillStatus['status'] = 'Paid';
    if (billed > 0) {
      if (remainingDue <= 0.01) {
        status = 'Paid';
      } else if (allocatedPaid > 0) {
        status = 'Partial';
      } else {
        status = 'Pending';
      }
    }

    return {
      monthISO,
      monthLabel: formatMonthLabel(monthISO),
      billed,
      openingDue,
      totalWithCarry,
      allocatedPaid,
      directPaymentsInMonth,
      remainingDue,
      closingDue,
      status,
    };
  });

  return {
    months: computedAsc.reverse(),
    totalBilled,
    totalPaid,
    totalDue: +Math.max(0, totalBilled - totalPaid).toFixed(2),
    totalAdvance: +Math.max(0, totalPaid - totalBilled).toFixed(2),
  };
}
