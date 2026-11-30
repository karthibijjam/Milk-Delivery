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
  Truck,
  Users,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { DeliveryStatus, ScheduleType } from '../types';
import { formatINR, getCurrentMonthISO, getDateISO, pad2 } from '../utils/format';
import {
  exportCustomersExcel,
  exportDeliveriesExcel,
  exportPaymentsExcel,
  exportProductsExcel,
  GeneratedPdfResult,
  generateCustomersPDF,
  generateDeliveriesPDF,
  generatePaymentsPDF,
  generateProductsPDF,
  generatePurchaseBillPDF,
  generateSalesBillPDF,
  PurchaseLineItem,
} from '../utils/reportGenerator';

type ReportType = 'sales' | 'customers' | 'products' | 'payments' | 'deliveries' | 'purchase';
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
    subtitle: 'Collections & pending dues report (PDF / Excel)',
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
  const { profile, currentUser, customers, products, payments, orders } = useApp();
  const navigate = useNavigate();
  const { reportType } = useParams<{ reportType?: string }>();
  const isAdminOrOwner = currentUser.role === 'Owner' || currentUser.role === 'Admin';

  const activeReport = (
    ['sales', 'customers', 'products', 'payments', 'deliveries', 'purchase'].includes(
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

      {/* 4. Payments Report */}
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
            <p className="text-[12.5px] text-slate-500">
              {filteredPaymentsForReport.length} payment records in {payMonth}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () =>
                  setPdfPreview(
                    await generatePaymentsPDF(
                      profile,
                      filteredPaymentsForReport,
                      customers,
                      payMonth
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
                onClick={() => exportPaymentsExcel(filteredPaymentsForReport)}
                className="py-2.5 rounded-full border border-[#15803D] text-[#15803D] hover:bg-emerald-50 text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Download Excel</span>
              </button>
            </div>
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
