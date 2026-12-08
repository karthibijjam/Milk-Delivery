import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Milk,
  Plus,
  Receipt,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { DeliveryStatus, ScheduleType } from '../types';
import { formatINR, formatMonthLabel, getCurrentMonthISO, getDateISO, pad2 } from '../utils/format';
import { computeMonthlyLedger } from '../utils/ledger';
import {
  exportCustomersExcel,
  exportDeliveriesExcel,
  exportProductsExcel,
  exportPurchasePaymentsExcel,
  exportSalesPaymentsExcel,
  GeneratedPdfResult,
  generateCustomersPDF,
  generateDeliveriesPDF,
  generatePnLReportPDF,
  generateProductsPDF,
  generatePurchaseBillPDF,
  generatePurchasePaymentsPDF,
  generateSalesBillPDF,
  generateSalesPaymentsPDF,
  PaymentLedgerPartyRow,
  PnLMonthRow,
  PurchaseLineItem,
} from '../utils/reportGenerator';

type ReportType = 'sales' | 'pnl' | 'customers' | 'products' | 'payments' | 'deliveries' | 'purchase';
type SalesPeriodMode = 'month' | 'ten_days' | 'custom';
type TenDayCycle = '1-10' | '11-20' | '21-end';

const REPORT_MENU: {
  id: ReportType;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'sales',
    title: 'Sales',
    subtitle: 'Generate customer sales bill (Month, 10-Day, Custom)',
    icon: Receipt,
  },
  {
    id: 'pnl',
    title: 'P&L Report',
    subtitle: 'Purchase vs Sales, Paid & Pending month-wise (PDF)',
    icon: TrendingUp,
  },
  {
    id: 'customers',
    title: 'Customers',
    subtitle: 'Export all customers data in PDF or Excel',
    icon: Users,
  },
  {
    id: 'products',
    title: 'Products',
    subtitle: 'List of all products & rates (PDF / Excel)',
    icon: Milk,
  },
  {
    id: 'payments',
    title: 'Payments',
    subtitle: 'Sales collections & purchase payables by month (PDF / Excel)',
    icon: IndianRupee,
  },
  {
    id: 'deliveries',
    title: 'Deliveries',
    subtitle: 'Daily & date-range delivery logs (PDF / Excel)',
    icon: Truck,
  },
  {
    id: 'purchase',
    title: 'Purchase Bill Generation',
    subtitle: 'Create & download vendor purchase bills (PDF)',
    icon: ShoppingBag,
  },
];

function getMonthRange(monthISO: string): { start: string; end: string } {
  const [y, m] = monthISO.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${y}-${pad2(m)}-01`,
    end: `${y}-${pad2(m)}-${pad2(lastDay)}`,
  };
}

function getTenDayRange(monthISO: string, cycle: TenDayCycle): { start: string; end: string } {
  const [y, m] = monthISO.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  if (cycle === '1-10') return { start: `${y}-${pad2(m)}-01`, end: `${y}-${pad2(m)}-10` };
  if (cycle === '11-20') return { start: `${y}-${pad2(m)}-11`, end: `${y}-${pad2(m)}-20` };
  return { start: `${y}-${pad2(m)}-21`, end: `${y}-${pad2(m)}-${pad2(lastDay)}` };
}

export const ReportsScreen: React.FC = () => {
  const {
    profile,
    currentUser,
    customers,
    products,
    payments,
    orders,
    purchases,
    farmerPayments,
    purchasingCustomers,
  } = useApp();
  const navigate = useNavigate();
  const { reportType } = useParams<{ reportType?: string }>();
  const isAdminOrOwner = currentUser.role === 'Owner' || currentUser.role === 'Admin';

  const activeReport = (
    ['sales', 'pnl', 'customers', 'products', 'payments', 'deliveries', 'purchase'].includes(
      reportType || ''
    )
      ? reportType
      : null
  ) as ReportType | null;

  const [pdfPreview, setPdfPreview] = useState<GeneratedPdfResult | null>(null);
  const [reportError, setReportError] = useState('');

  // Clean up blob URLs when changing report or unmounting
  useEffect(() => {
    return () => {
      if (pdfPreview?.blobUrl) URL.revokeObjectURL(pdfPreview.blobUrl);
    };
  }, [pdfPreview]);

  useEffect(() => {
    setPdfPreview(null);
    setReportError('');
  }, [activeReport]);

  // --- P&L Report State ---
  const [pnlMonthFilter, setPnlMonthFilter] = useState<'ALL' | string>('ALL');

  const pnlRows: PnLMonthRow[] = useMemo(() => {
    const salesCharges = orders
      .filter((o) => o.status === 'Delivered')
      .map((o) => {
        const matchedProd = products.find((p) => p.id === o.productId);
        const gstRate = matchedProd?.gstRate ?? 0;
        const base = o.unitPrice * o.quantity;
        return { date: o.date, amount: +(base + base * (gstRate / 100)).toFixed(2) };
      });
    const salesLedger = computeMonthlyLedger(
      salesCharges,
      payments.map((p) => ({ date: p.date, amount: p.amount }))
    );

    const allFarmerPays = [
      ...(farmerPayments || []).map((fp) => ({ date: fp.date, amount: fp.amount })),
      ...purchases
        .filter((p) => p.paymentStatus === 'Paid')
        .map((p) => ({ date: p.date, amount: p.totalAmount })),
    ];
    const purchaseLedger = computeMonthlyLedger(
      purchases.map((p) => ({ date: p.date, amount: p.totalAmount })),
      allFarmerPays
    );

    const monthSet = new Set([
      ...salesLedger.months.map((m) => m.monthISO),
      ...purchaseLedger.months.map((m) => m.monthISO),
    ]);

    return Array.from(monthSet)
      .sort((a, b) => (a < b ? 1 : -1))
      .map((monthISO) => {
        const sm = salesLedger.months.find((m) => m.monthISO === monthISO);
        const pm = purchaseLedger.months.find((m) => m.monthISO === monthISO);
        const salesBilled = sm?.billed || 0;
        const salesReceived = sm?.directPaymentsInMonth || 0;
        const salesPending = sm?.remainingDue || 0;
        const purchaseTotal = pm?.billed || 0;
        const purchasePaid = pm?.directPaymentsInMonth || 0;
        const purchasePending = pm?.remainingDue || 0;
        return {
          monthISO,
          monthLabel: formatMonthLabel(monthISO),
          salesBilled,
          salesReceived,
          salesPending,
          purchaseTotal,
          purchasePaid,
          purchasePending,
          netProfit: +(salesBilled - purchaseTotal).toFixed(2),
          netCashflow: +(salesReceived - purchasePaid).toFixed(2),
        };
      });
  }, [orders, products, payments, purchases, farmerPayments]);

  const visiblePnlRows = useMemo(
    () =>
      pnlMonthFilter === 'ALL'
        ? pnlRows
        : pnlRows.filter((r) => r.monthISO === pnlMonthFilter),
    [pnlRows, pnlMonthFilter]
  );

  const pnlTotals = useMemo(
    () =>
      visiblePnlRows.reduce(
        (acc, r) => ({
          salesBilled: acc.salesBilled + r.salesBilled,
          salesReceived: acc.salesReceived + r.salesReceived,
          salesPending: acc.salesPending + r.salesPending,
          purchaseTotal: acc.purchaseTotal + r.purchaseTotal,
          purchasePaid: acc.purchasePaid + r.purchasePaid,
          purchasePending: acc.purchasePending + r.purchasePending,
          netProfit: acc.netProfit + r.netProfit,
          netCashflow: acc.netCashflow + r.netCashflow,
        }),
        {
          salesBilled: 0,
          salesReceived: 0,
          salesPending: 0,
          purchaseTotal: 0,
          purchasePaid: 0,
          purchasePending: 0,
          netProfit: 0,
          netCashflow: 0,
        }
      ),
    [visiblePnlRows]
  );

  const handleGeneratePnLPDF = async () => {
    setReportError('');
    if (visiblePnlRows.length === 0) {
      setReportError('No sales or purchase records found to generate P&L report.');
      return;
    }
    const res = await generatePnLReportPDF({
      profile,
      rows: visiblePnlRows,
      periodLabel:
        pnlMonthFilter === 'ALL' ? 'All Months' : formatMonthLabel(pnlMonthFilter),
    });
    setPdfPreview(res);
  };

  // --- Sales Bill State ---
  const [salesCustomerId, setSalesCustomerId] = useState(customers[0]?.id || '');

  useEffect(() => {
    if (!salesCustomerId && customers.length > 0) {
      setSalesCustomerId(customers[0].id);
    }
  }, [customers, salesCustomerId]);
  const [salesPeriodMode, setSalesPeriodMode] = useState<SalesPeriodMode>('month');
  const [salesMonth, setSalesMonth] = useState(getCurrentMonthISO);
  const [salesCycle, setSalesCycle] = useState<TenDayCycle>('1-10');
  const [salesStart, setSalesStart] = useState(getDateISO(-9));
  const [salesEnd, setSalesEnd] = useState(getDateISO(0));

  // --- Customers Report State ---
  const [custFilter, setCustFilter] = useState<'all' | 'Morning' | 'Evening' | 'due' | 'advance'>('all');

  // --- Payments Report State ---
  const [payMonth, setPayMonth] = useState(getCurrentMonthISO);
  const [paySection, setPaySection] = useState<'sales' | 'purchase'>('sales');
  const [payOnlyPending, setPayOnlyPending] = useState(true);

  // --- Deliveries Report State ---
  const [delStart, setDelStart] = useState(getDateISO(0));
  const [delEnd, setDelEnd] = useState(getDateISO(0));
  const [delSchedule, setDelSchedule] = useState<'All' | ScheduleType>('All');
  const [delStatus, setDelStatus] = useState<'All' | DeliveryStatus>('All');

  // --- Purchase Bill State ---
  const [vendorName, setVendorName] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [vendorGst, setVendorGst] = useState('');
  const [billNumber, setBillNumber] = useState(`PB-${Date.now().toString().slice(-5)}`);
  const [billDate, setBillDate] = useState(getDateISO(0));
  const [purchaseItems, setPurchaseItems] = useState<PurchaseLineItem[]>([
    { id: 'pi-1', description: '', qty: 1, unit: 'Litres', rate: 0 },
  ]);

  const filteredCustomersForReport = useMemo(() => {
    return customers.filter((c) => {
      if (custFilter === 'Morning' && c.schedule !== 'Morning') return false;
      if (custFilter === 'Evening' && c.schedule !== 'Evening') return false;
      if (custFilter === 'due' && c.dueAmount <= 0) return false;
      if (custFilter === 'advance' && c.advanceAmount <= 0) return false;
      return true;
    });
  }, [customers, custFilter]);

  const filteredPaymentsForReport = useMemo(() => {
    return payments.filter((p) => p.date.startsWith(payMonth));
  }, [payments, payMonth]);

  const filteredPurchasePaymentsForReport = useMemo(() => {
    const explicit = (farmerPayments || [])
      .filter((fp) => fp.date.startsWith(payMonth))
      .map((fp) => ({
        date: fp.date,
        farmerName: fp.farmerName,
        mode: fp.mode,
        note: fp.note,
        amount: fp.amount,
      }));
    const legacyPaid = purchases
      .filter((p) => p.paymentStatus === 'Paid' && p.date.startsWith(payMonth))
      .map((p) => ({
        date: p.date,
        farmerName: p.farmerName,
        mode: 'Marked Paid',
        note: `${p.quantityLitres}L ${p.milkType}`,
        amount: p.totalAmount,
      }));
    return [...explicit, ...legacyPaid].sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [farmerPayments, purchases, payMonth]);

  const salesPaymentRows: PaymentLedgerPartyRow[] = useMemo(() => {
    const productGstMap = new Map(products.map((p) => [p.id, p.gstRate ?? 0]));
    return customers
      .map((c) => {
        const custCharges = orders
          .filter((o) => o.customerId === c.id && o.status === 'Delivered')
          .map((o) => {
            const gst = productGstMap.get(o.productId) ?? 0;
            const base = o.unitPrice * o.quantity;
            return { date: o.date, amount: +(base + base * (gst / 100)).toFixed(2) };
          });
        const custPays = payments
          .filter((p) => p.customerId === c.id)
          .map((p) => ({ date: p.date, amount: p.amount }));
        const ledger = computeMonthlyLedger(custCharges, custPays);
        const m = ledger.months.find((x) => x.monthISO === payMonth);
        const monthAmount = m?.billed || 0;
        const monthSettled = m?.directPaymentsInMonth || 0;
        const monthPending = m?.remainingDue || 0;
        const overallDue = Math.max(0, c.dueAmount || ledger.totalDue);
        const status: PaymentLedgerPartyRow['status'] =
          monthPending > 0.01 ? (monthSettled > 0 ? 'Partial' : 'Pending') : overallDue > 0.01 ? 'Pending' : 'Paid';
        return {
          id: c.id,
          name: c.name,
          phone: c.phone,
          monthAmount,
          monthSettled,
          monthPending,
          overallDue,
          status,
        };
      })
      .filter((r) => r.monthAmount > 0 || r.monthSettled > 0 || r.overallDue > 0)
      .sort((a, b) => b.monthPending - a.monthPending || b.overallDue - a.overallDue);
  }, [customers, orders, products, payments, payMonth]);

  const purchasePaymentRows: PaymentLedgerPartyRow[] = useMemo(() => {
    const partyMap = new Map<string, { id: string; name: string; code?: string; phone: string }>();
    purchasingCustomers.forEach((f) => {
      partyMap.set(f.id, { id: f.id, name: f.name, code: f.farmerCode, phone: f.phone });
    });
    purchases.forEach((p) => {
      const key = p.farmerId || `name:${p.farmerName}`;
      if (!partyMap.has(key)) {
        partyMap.set(key, { id: key, name: p.farmerName, phone: p.farmerPhone || '' });
      }
    });

    return Array.from(partyMap.values())
      .map((party) => {
        const fPurchases = purchases.filter(
          (p) => (p.farmerId && p.farmerId === party.id) || (!p.farmerId && `name:${p.farmerName}` === party.id) || (p.farmerName === party.name && !p.farmerId)
        );
        const fPays = [
          ...(farmerPayments || [])
            .filter((fp) => fp.farmerId === party.id || (!fp.farmerId && fp.farmerName === party.name))
            .map((fp) => ({ date: fp.date, amount: fp.amount })),
          ...fPurchases
            .filter((p) => p.paymentStatus === 'Paid')
            .map((p) => ({ date: p.date, amount: p.totalAmount })),
        ];
        const ledger = computeMonthlyLedger(
          fPurchases.map((p) => ({ date: p.date, amount: p.totalAmount })),
          fPays
        );
        const m = ledger.months.find((x) => x.monthISO === payMonth);
        const monthAmount = m?.billed || 0;
        const monthSettled = m?.directPaymentsInMonth || 0;
        const monthPending = m?.remainingDue || 0;
        const overallDue = ledger.totalDue;
        const status: PaymentLedgerPartyRow['status'] =
          monthPending > 0.01 ? (monthSettled > 0 ? 'Partial' : 'Pending') : overallDue > 0.01 ? 'Pending' : 'Paid';
        return {
          id: party.id,
          name: party.name,
          code: party.code,
          phone: party.phone,
          monthAmount,
          monthSettled,
          monthPending,
          overallDue,
          status,
        };
      })
      .filter((r) => r.monthAmount > 0 || r.monthSettled > 0 || r.overallDue > 0)
      .sort((a, b) => b.monthPending - a.monthPending || b.overallDue - a.overallDue);
  }, [purchasingCustomers, purchases, farmerPayments, payMonth]);

  const activePartyRows = paySection === 'sales' ? salesPaymentRows : purchasePaymentRows;
  const visiblePartyRows = useMemo(
    () =>
      payOnlyPending
        ? activePartyRows.filter((r) => r.monthPending > 0.01 || r.overallDue > 0.01)
        : activePartyRows,
    [activePartyRows, payOnlyPending]
  );

  const paySummary = useMemo(() => {
    const monthTotal = activePartyRows.reduce((s, r) => s + r.monthAmount, 0);
    const monthSettled = activePartyRows.reduce((s, r) => s + r.monthSettled, 0);
    const monthPending = activePartyRows.reduce((s, r) => s + r.monthPending, 0);
    const overallDue = activePartyRows.reduce((s, r) => s + r.overallDue, 0);
    const pendingCount = activePartyRows.filter(
      (r) => r.monthPending > 0.01 || r.overallDue > 0.01
    ).length;
    return { monthTotal, monthSettled, monthPending, overallDue, pendingCount };
  }, [activePartyRows]);

  const filteredDeliveriesForReport = useMemo(() => {
    return orders.filter((o) => {
      if (o.date < delStart || o.date > delEnd) return false;
      if (delSchedule !== 'All' && o.schedule !== delSchedule) return false;
      if (delStatus !== 'All' && o.status !== delStatus) return false;
      return true;
    });
  }, [orders, delStart, delEnd, delSchedule, delStatus]);

  const handleGenerateSalesBill = async () => {
    setReportError('');
    const customer = customers.find((c) => c.id === salesCustomerId) || customers[0];
    if (!customer) {
      setReportError('No customers available. Please add a customer first.');
      return;
    }
    const product = products.find((p) => p.id === customer.productId);

    let start = salesStart;
    let end = salesEnd;
    let periodLabel = 'Custom Range';
    if (salesPeriodMode === 'month') {
      const r = getMonthRange(salesMonth);
      start = r.start;
      end = r.end;
      periodLabel = `Month (${salesMonth})`;
    } else if (salesPeriodMode === 'ten_days') {
      const r = getTenDayRange(salesMonth, salesCycle);
      start = r.start;
      end = r.end;
      periodLabel = `10-Day Cycle (${salesCycle} of ${salesMonth})`;
    } else if (start > end) {
      setReportError('From Date cannot be after To Date.');
      return;
    }

    const custOrders = orders.filter(
      (o) => o.customerId === customer.id && o.date >= start && o.date <= end
    );
    const prevOrdersTotal = +orders
      .filter((o) => o.customerId === customer.id && o.date < start && o.status === 'Delivered')
      .reduce((s, o) => {
        const matchedProd = products.find((p) => p.id === o.productId);
        const gstRate = matchedProd?.gstRate ?? 0;
        const base = o.unitPrice * o.quantity;
        return s + base + base * (gstRate / 100);
      }, 0)
      .toFixed(2);
    const prevPaidTotal = payments
      .filter((p) => p.customerId === customer.id && p.date < start)
      .reduce((s, p) => s + p.amount, 0);
    const prevRemaining = +(prevOrdersTotal - prevPaidTotal).toFixed(2);

    const res = await generateSalesBillPDF({
      profile,
      customer,
      product,
      products,
      startDate: start,
      endDate: end,
      periodLabel,
      orders: custOrders,
      previousBilled: prevOrdersTotal,
      previousPaid: prevPaidTotal,
      previousRemaining: prevRemaining,
    });
    setPdfPreview(res);
  };

  const handleGeneratePurchaseBill = async () => {
    setReportError('');
    const validItems = purchaseItems.filter((i) => i.description.trim() !== '');
    if (validItems.length === 0) {
      setReportError('Please enter at least one purchase item description.');
      return;
    }
    const res = await generatePurchaseBillPDF({
      profile,
      vendorName: vendorName.trim() || 'Supplier',
      vendorPhone,
      vendorGst,
      billNumber: billNumber.trim() || 'PB-001',
      billDate,
      items: validItems,
    });
    setPdfPreview(res);
  };

  const activeTitle = activeReport
    ? REPORT_MENU.find((m) => m.id === activeReport)?.title || 'Report'
    : 'Reports';

  if (!isAdminOrOwner) {
    return (
      <div className="bg-[#F4F8F5] min-h-full pb-24 px-4 pt-4">
        <div className="flex items-center gap-2.5 mb-4">
          <button
            type="button"
            onClick={() => navigate('/app/admin')}
            className="p-1.5 -ml-1.5 rounded-full text-slate-700 hover:bg-emerald-100/60 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-[20px] font-bold text-slate-900">Reports</h1>
        </div>
        <div className="bg-white rounded-2xl border border-rose-200 p-6 text-center">
          <p className="text-[15px] font-bold text-slate-900">Restricted Access</p>
          <p className="text-[13px] text-slate-500 mt-1">
            Only Owner or Admin users can access Reports.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F4F8F5] min-h-full pb-24">
      {/* Header */}
      <div className="px-4 pt-4 pb-2 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() =>
            activeReport ? navigate('/app/admin/reports') : navigate('/app/admin')
          }
          className="p-1.5 -ml-1.5 rounded-full text-slate-700 hover:bg-emerald-100/60 transition-colors cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-[20px] font-bold text-slate-900 tracking-tight">{activeTitle}</h1>
          <p className="text-[12px] text-slate-400 font-medium">
            {activeReport ? `Admin / Reports / ${activeTitle}` : 'Admin / Reports'}
          </p>
        </div>
      </div>

      {/* Validation Error Banner */}
      {reportError && (
        <div className="mx-4 mt-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-[12.5px] font-semibold text-rose-600">
          {reportError}
        </div>
      )}

      {/* Reports Hub */}
      {!activeReport && (
        <div className="px-4 space-y-3 mt-2">
          {REPORT_MENU.map(({ id, title, subtitle, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => navigate(`/app/admin/reports/${id}`)}
              className="w-full bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3 shadow-[0_1px_3px_rgba(15,23,42,0.02)] hover:border-emerald-300 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#15803D] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[15.5px] font-bold text-slate-900">{title}</p>
                  <p className="text-[12px] text-slate-400 truncate mt-0.5">{subtitle}</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* 1. Sales Bill Generation */}
      {activeReport === 'sales' && (
        <div className="px-4 space-y-3.5 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5">
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                Select Customer
              </label>
              <select
                value={salesCustomerId}
                onChange={(e) => setSalesCustomerId(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] font-medium bg-white focus:outline-none focus:border-[#15803D]"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.schedule} • Due {formatINR(c.dueAmount)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                Billing Period
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'month', label: 'Month-wise' },
                  { id: 'ten_days', label: 'Every 10 Days' },
                  { id: 'custom', label: 'Custom Dates' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSalesPeriodMode(m.id as SalesPeriodMode)}
                    className={`py-2 px-2 rounded-xl text-[12.5px] font-semibold border cursor-pointer ${
                      salesPeriodMode === m.id
                        ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {(salesPeriodMode === 'month' || salesPeriodMode === 'ten_days') && (
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Select Month
                </label>
                <input
                  type="month"
                  value={salesMonth}
                  onChange={(e) => setSalesMonth(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>
            )}

            {salesPeriodMode === 'ten_days' && (
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                  10-Day Cycle
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: '1-10', label: '1st – 10th' },
                    { id: '11-20', label: '11th – 20th' },
                    { id: '21-end', label: '21st – End' },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSalesCycle(c.id as TenDayCycle)}
                      className={`py-2 rounded-xl text-[12.5px] font-semibold border cursor-pointer ${
                        salesCycle === c.id
                          ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {salesPeriodMode === 'custom' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={salesStart}
                    onChange={(e) => setSalesStart(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={salesEnd}
                    onChange={(e) => setSalesEnd(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px]"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateSalesBill}
              className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Generate Sales Bill (PDF)</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Customers Report */}
      {activeReport === 'customers' && (
        <div className="px-4 space-y-3.5 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5">
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                Filter Customers
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: `All (${customers.length})` },
                  { id: 'Morning', label: 'Morning' },
                  { id: 'Evening', label: 'Evening' },
                  { id: 'due', label: 'Has Due' },
                  { id: 'advance', label: 'Advances' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCustFilter(f.id as typeof custFilter)}
                    className={`px-3 py-1.5 rounded-full text-[12.5px] font-semibold border cursor-pointer ${
                      custFilter === f.id
                        ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () =>
                  setPdfPreview(
                    await generateCustomersPDF(
                      profile,
                      filteredCustomersForReport,
                      products,
                      custFilter.toUpperCase()
                    )
                  )
                }
                className="py-2.5 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Generate PDF</span>
              </button>
              <button
                type="button"
                onClick={() => exportCustomersExcel(filteredCustomersForReport, products)}
                className="py-2.5 rounded-full border border-[#15803D] text-[#15803D] hover:bg-emerald-50 text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Download Excel</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Products Report */}
      {activeReport === 'products' && (
        <div className="px-4 space-y-3.5 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            <p className="text-[13.5px] font-semibold text-slate-700">
              {products.length} Products configured in catalog
            </p>
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {products.map((p) => (
                <div key={p.id} className="py-2 flex items-center justify-between text-[13px]">
                  <span className="font-medium text-slate-800">
                    {p.name} ({p.unit})
                  </span>
                  <span className="font-bold text-slate-900">{formatINR(p.price)}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={async () => setPdfPreview(await generateProductsPDF(profile, products))}
                className="py-2.5 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Generate PDF</span>
              </button>
              <button
                type="button"
                onClick={() => exportProductsExcel(products)}
                className="py-2.5 rounded-full border border-[#15803D] text-[#15803D] hover:bg-emerald-50 text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Download Excel</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Payments Report (Split into Sales Payments & Purchase Payments) */}
      {activeReport === 'payments' && (
        <div className="px-4 space-y-3.5 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5">
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Select Month
              </label>
              <input
                type="month"
                value={payMonth}
                onChange={(e) => setPayMonth(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
              />
            </div>

            {/* Section Switcher: Sales Payments vs Purchase Payments */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => setPaySection('sales')}
                className={`py-2 px-3 rounded-lg text-[12.5px] font-bold transition-colors cursor-pointer ${
                  paySection === 'sales'
                    ? 'bg-white text-[#15803D] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sales Payments Report
              </button>
              <button
                type="button"
                onClick={() => setPaySection('purchase')}
                className={`py-2 px-3 rounded-lg text-[12.5px] font-bold transition-colors cursor-pointer ${
                  paySection === 'purchase'
                    ? 'bg-white text-amber-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Purchase Payment Report
              </button>
            </div>

            {/* Month Totals & Pending Bills Summary */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <p className="text-[10.5px] font-bold uppercase text-slate-500">
                  {paySection === 'sales' ? 'Month Sales Billed' : 'Month Purchases'}
                </p>
                <p className="text-[16px] font-extrabold text-slate-900 mt-0.5">
                  {formatINR(paySummary.monthTotal)}
                </p>
                <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                  {paySection === 'sales' ? 'Received' : 'Paid'}: {formatINR(paySummary.monthSettled)}
                </p>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  paySection === 'sales'
                    ? 'bg-rose-50/70 border-rose-200/80'
                    : 'bg-amber-50/70 border-amber-200/80'
                }`}
              >
                <p
                  className={`text-[10.5px] font-bold uppercase ${
                    paySection === 'sales' ? 'text-rose-700' : 'text-amber-800'
                  }`}
                >
                  {paySection === 'sales' ? 'Pending to Get' : 'Pending to Pay'} ({paySummary.pendingCount} bills)
                </p>
                <p className="text-[16px] font-extrabold text-slate-900 mt-0.5">
                  {formatINR(paySummary.monthPending)}
                </p>
                <p className="text-[11px] text-slate-600 font-semibold mt-0.5">
                  Total Overall Due: {formatINR(paySummary.overallDue)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  const label = formatMonthLabel(payMonth);
                  if (paySection === 'sales') {
                    setPdfPreview(
                      await generateSalesPaymentsPDF({
                        profile,
                        periodLabel: label,
                        customerRows: salesPaymentRows,
                        payments: filteredPaymentsForReport,
                      })
                    );
                  } else {
                    setPdfPreview(
                      await generatePurchasePaymentsPDF({
                        profile,
                        periodLabel: label,
                        farmerRows: purchasePaymentRows,
                        payments: filteredPurchasePaymentsForReport,
                      })
                    );
                  }
                }}
                className="py-2.5 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Generate PDF</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const label = formatMonthLabel(payMonth);
                  if (paySection === 'sales') {
                    exportSalesPaymentsExcel({
                      periodLabel: label,
                      customerRows: salesPaymentRows,
                      payments: filteredPaymentsForReport,
                    });
                  } else {
                    exportPurchasePaymentsExcel({
                      periodLabel: label,
                      farmerRows: purchasePaymentRows,
                      payments: filteredPurchasePaymentsForReport,
                    });
                  }
                }}
                className="py-2.5 rounded-full border border-[#15803D] text-[#15803D] hover:bg-emerald-50 text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Download Excel</span>
              </button>
            </div>
          </div>

          {/* Party-wise Verification List */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
              <p className="text-[12.5px] font-bold text-slate-800">
                {paySection === 'sales'
                  ? `Customers to Collect From (${visiblePartyRows.length})`
                  : `Suppliers to Pay (${visiblePartyRows.length})`}
              </p>
              <button
                type="button"
                onClick={() => setPayOnlyPending((prev) => !prev)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                  payOnlyPending
                    ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                {payOnlyPending ? 'Showing Pending Only' : 'Showing All'}
              </button>
            </div>
            {visiblePartyRows.length === 0 ? (
              <p className="p-6 text-center text-[13px] text-slate-400">
                {payOnlyPending
                  ? `No pending ${paySection === 'sales' ? 'customer collections' : 'purchase payouts'} in ${formatMonthLabel(payMonth)}.`
                  : `No records found in ${formatMonthLabel(payMonth)}.`}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {visiblePartyRows.map((row) => (
                  <div key={row.id} className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-slate-900 truncate">
                          {row.name}
                          {row.code ? ` (${row.code})` : ''}
                        </p>
                        {row.phone && <p className="text-[11px] text-slate-500">{row.phone}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`text-[13.5px] font-extrabold ${
                            row.monthPending > 0.01
                              ? paySection === 'sales'
                                ? 'text-rose-600'
                                : 'text-amber-700'
                              : 'text-[#15803D]'
                          }`}
                        >
                          {row.monthPending > 0.01
                            ? `Due: ${formatINR(row.monthPending)}`
                            : row.overallDue > 0.01
                              ? `Old Due: ${formatINR(row.overallDue)}`
                              : 'Paid'}
                        </p>
                        {row.overallDue > row.monthPending + 0.01 && (
                          <p className="text-[10.5px] text-slate-500">
                            Total Due: {formatINR(row.overallDue)}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11.5px] text-slate-600 pt-0.5">
                      <span>
                        {paySection === 'sales' ? 'Month Sales' : 'Month Pur.'}:{' '}
                        <strong>{formatINR(row.monthAmount)}</strong>
                      </span>
                      <span>
                        {paySection === 'sales' ? 'Recd' : 'Paid'}:{' '}
                        <strong className="text-emerald-700">{formatINR(row.monthSettled)}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Deliveries Report */}
      {activeReport === 'deliveries' && (
        <div className="px-4 space-y-3.5 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={delStart}
                  onChange={(e) => setDelStart(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={delEnd}
                  onChange={(e) => setDelEnd(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Schedule
                </label>
                <select
                  value={delSchedule}
                  onChange={(e) => setDelSchedule(e.target.value as typeof delSchedule)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px] bg-white"
                >
                  <option value="All">All</option>
                  <option value="Morning">Morning</option>
                  <option value="Evening">Evening</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Status
                </label>
                <select
                  value={delStatus}
                  onChange={(e) => setDelStatus(e.target.value as typeof delStatus)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px] bg-white"
                >
                  <option value="All">All</option>
                  <option value="Pending">Pending</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Rider Cancelled">Rider Cancelled</option>
                  <option value="Customer Cancelled">Customer Cancelled</option>
                </select>
              </div>
            </div>

            <p className="text-[12.5px] text-slate-500">
              {filteredDeliveriesForReport.length} matching delivery records
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () =>
                  setPdfPreview(
                    await generateDeliveriesPDF(
                      profile,
                      filteredDeliveriesForReport,
                      `${delStart} to ${delEnd} (${delSchedule}, ${delStatus})`
                    )
                  )
                }
                className="py-2.5 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Generate PDF</span>
              </button>
              <button
                type="button"
                onClick={() => exportDeliveriesExcel(filteredDeliveriesForReport)}
                className="py-2.5 rounded-full border border-[#15803D] text-[#15803D] hover:bg-emerald-50 text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Download Excel</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Purchase Bill Generation */}
      {activeReport === 'purchase' && (
        <div className="px-4 space-y-3.5 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Vendor / Supplier Name
              </label>
              <input
                type="text"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Vendor Phone
                </label>
                <input
                  type="tel"
                  value={vendorPhone}
                  onChange={(e) => setVendorPhone(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Vendor GST (optional)
                </label>
                <input
                  type="text"
                  value={vendorGst}
                  onChange={(e) => setVendorGst(e.target.value)}
                  placeholder="GSTIN"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Bill Number
                </label>
                <input
                  type="text"
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Bill Date
                </label>
                <input
                  type="date"
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px]"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12.5px] font-bold text-slate-700">Purchase Items</span>
                <button
                  type="button"
                  onClick={() =>
                    setPurchaseItems((prev) => [
                      ...prev,
                      {
                        id: `pi-${Date.now()}`,
                        description: '',
                        qty: 1,
                        unit: 'Kg',
                        rate: 50,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#15803D] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Row
                </button>
              </div>

              <div className="space-y-2">
                {purchaseItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          setPurchaseItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, description: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Item description"
                        className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[13px]"
                      />
                      {purchaseItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPurchaseItems((prev) => prev.filter((x) => x.id !== item.id))
                          }
                          className="p-1 text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        min={1}
                        value={item.qty}
                        onChange={(e) =>
                          setPurchaseItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, qty: Number(e.target.value) || 0 } : x
                            )
                          )
                        }
                        placeholder="Qty"
                        className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[12.5px]"
                      />
                      <input
                        type="text"
                        value={item.unit}
                        onChange={(e) =>
                          setPurchaseItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, unit: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Unit"
                        className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[12.5px]"
                      />
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={item.rate}
                        onChange={(e) =>
                          setPurchaseItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, rate: Number(e.target.value) || 0 } : x
                            )
                          )
                        }
                        placeholder="Rate ₹"
                        className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[12.5px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleGeneratePurchaseBill}
              className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Generate Purchase Bill (PDF)</span>
            </button>
          </div>
        </div>
      )}

      {/* 7. P&L Report (Month-wise Sales vs Purchase, Paid & Pending) */}
      {activeReport === 'pnl' && (
        <div className="px-4 space-y-3.5 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5">
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Filter by Month
              </label>
              <select
                value={pnlMonthFilter}
                onChange={(e) => setPnlMonthFilter(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] bg-white"
              >
                <option value="ALL">All Months ({pnlRows.length})</option>
                {pnlRows.map((r) => (
                  <option key={r.monthISO} value={r.monthISO}>
                    {r.monthLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* P&L & Cash Flow Summary Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3 space-y-1">
                <p className="text-[10.5px] font-bold uppercase text-[#15803D]">Sales Cash Flow</p>
                <div className="flex items-baseline justify-between text-[11.5px] text-slate-600">
                  <span>Sales Done</span>
                  <span className="font-bold text-slate-900">{formatINR(pnlTotals.salesBilled)}</span>
                </div>
                <div className="flex items-baseline justify-between text-[11.5px] text-emerald-700">
                  <span>Amt Received</span>
                  <span className="font-bold">{formatINR(pnlTotals.salesReceived)}</span>
                </div>
                <div className="flex items-baseline justify-between text-[11.5px] text-rose-600 pt-1 border-t border-emerald-200/60">
                  <span className="font-semibold">Pending to Get</span>
                  <span className="font-extrabold">{formatINR(pnlTotals.salesPending)}</span>
                </div>
              </div>
              <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3 space-y-1">
                <p className="text-[10.5px] font-bold uppercase text-amber-800">Purchase Cash Flow</p>
                <div className="flex items-baseline justify-between text-[11.5px] text-slate-600">
                  <span>Purchases Done</span>
                  <span className="font-bold text-slate-900">{formatINR(pnlTotals.purchaseTotal)}</span>
                </div>
                <div className="flex items-baseline justify-between text-[11.5px] text-emerald-700">
                  <span>Amt Paid</span>
                  <span className="font-bold">{formatINR(pnlTotals.purchasePaid)}</span>
                </div>
                <div className="flex items-baseline justify-between text-[11.5px] text-amber-700 pt-1 border-t border-amber-200/60">
                  <span className="font-semibold">Pending to Pay</span>
                  <span className="font-extrabold">{formatINR(pnlTotals.purchasePending)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-900 text-white px-4 py-3 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Net P&amp;L (Sales − Pur)
                </p>
                <p
                  className={`text-[16px] font-extrabold mt-0.5 ${
                    pnlTotals.netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {formatINR(pnlTotals.netProfit)}
                </p>
              </div>
              <div className="border-l border-slate-700 pl-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Net Cash Flow (Recd − Paid)
                </p>
                <p
                  className={`text-[16px] font-extrabold mt-0.5 ${
                    pnlTotals.netCashflow >= 0 ? 'text-sky-300' : 'text-rose-300'
                  }`}
                >
                  {formatINR(pnlTotals.netCashflow)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGeneratePnLPDF}
              className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Generate P&amp;L Report (PDF)</span>
            </button>
          </div>

          {/* Month-wise Breakdown List */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-100">
              <p className="text-[12.5px] font-bold text-slate-800">
                Month-wise P&amp;L Breakdown ({visiblePnlRows.length} months)
              </p>
            </div>
            {visiblePnlRows.length === 0 ? (
              <p className="p-6 text-center text-[13px] text-slate-400">
                No sales or purchase data available yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {visiblePnlRows.map((r) => (
                  <div key={r.monthISO} className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-bold text-slate-900">
                        {r.monthLabel}
                      </span>
                      <div className="flex items-center gap-2.5 text-[11.5px] font-extrabold">
                        <span className={r.netProfit >= 0 ? 'text-[#15803D]' : 'text-rose-600'}>
                          P&amp;L: {formatINR(r.netProfit)}
                        </span>
                        <span className={r.netCashflow >= 0 ? 'text-sky-700' : 'text-rose-600'}>
                          Cash: {formatINR(r.netCashflow)}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-[11.5px]">
                      <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 space-y-0.5 text-slate-600">
                        <div className="flex justify-between">
                          <span>Sales Done:</span>
                          <strong className="text-slate-900">{formatINR(r.salesBilled)}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>Amt Received:</span>
                          <span className="text-emerald-700 font-semibold">
                            {formatINR(r.salesReceived)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Pending In:</span>
                          <span className="text-rose-600 font-semibold">
                            {formatINR(r.salesPending)}
                          </span>
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 space-y-0.5 text-slate-600">
                        <div className="flex justify-between">
                          <span>Purchases Done:</span>
                          <strong className="text-slate-900">{formatINR(r.purchaseTotal)}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>Amt Paid:</span>
                          <span className="text-emerald-700 font-semibold">
                            {formatINR(r.purchasePaid)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Pending Out:</span>
                          <span className="text-amber-700 font-semibold">
                            {formatINR(r.purchasePending)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* On-Screen PDF Preview & Download Section */}
      {pdfPreview && (
        <div className="px-4 mt-4">
          <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-slate-900 truncate">
                  PDF Preview Ready
                </p>
                <p className="text-[11.5px] text-slate-400 truncate">
                  {pdfPreview.filename}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={pdfPreview.blobUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                  title="Open PDF in new tab"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={pdfPreview.download}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-emerald-700 text-white text-[13px] font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </button>
              </div>
            </div>

            <div className="w-full h-[420px] rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
              <iframe
                src={pdfPreview.blobUrl}
                title="PDF Preview"
                className="w-full h-full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
