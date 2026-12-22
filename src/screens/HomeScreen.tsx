import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Moon,
  Sun,
  UserX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ScheduleType } from '../types';
import { formatINR, getCurrentMonthISO, getDateISO, getGreeting, pad2 } from '../utils/format';
import { DoodhLogo } from '../components/DoodhLogo';
import { DateStepper } from '../components/DateStepper';
import { PeriodFilter, PeriodMode } from '../components/MonthPicker';
import { InstallAppBanner } from '../components/InstallAppBanner';

export const HomeScreen: React.FC = () => {
  const {
    profile,
    currentUser,
    customers,
    orders,
    payments,
    farmerPayments,
    purchases,
    products,
    agents,
    baseMonthBill,
    setActiveTab,
    setQuickGlanceFilter,
    ensureOrdersForDate,
  } = useApp();

  const navigate = useNavigate();
  const [paymentScope, setPaymentScope] = useState<'All' | ScheduleType>('All');
  const [salesPeriodMode, setSalesPeriodMode] = useState<PeriodMode>('monthly');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO);
  const [salesFilterDate, setSalesFilterDate] = useState(() => getDateISO(0));
  const [dateOffset, setDateOffset] = useState(0);
  const [scheduleTab, setScheduleTab] = useState<ScheduleType>('Morning');
  const [expandedAgentId, setExpandedAgentId] = useState<string | null>(null);
  const [showCancelledModal, setShowCancelledModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Part 2: Purchase dashboard state
  const [purchaseScope, setPurchaseScope] = useState<'All' | ScheduleType>('All');
  const [purchasePeriodMode, setPurchasePeriodMode] = useState<PeriodMode>('monthly');
  const [purchaseMonth, setPurchaseMonth] = useState(getCurrentMonthISO);
  const [purchaseFilterDate, setPurchaseFilterDate] = useState(() => getDateISO(0));
  const [purchaseDateOffset, setPurchaseDateOffset] = useState(0);
  const [purchaseScheduleTab, setPurchaseScheduleTab] = useState<ScheduleType>('Morning');

  const selectedDateISO = getDateISO(dateOffset);

  const handleDateChange = (nextOffset: number) => {
    setDateOffset(nextOffset);
    ensureOrdersForDate(getDateISO(nextOffset));
  };

  // Payments calculations
  const paymentStats = useMemo(() => {
    const currentMonth = getCurrentMonthISO();
    const matchesPeriod = (dateStr: string) =>
      salesPeriodMode === 'monthly'
        ? dateStr.startsWith(selectedMonth)
        : dateStr === salesFilterDate;

    const deliveredOrdersValue = orders
      .filter(
        (o) =>
          o.status === 'Delivered' &&
          matchesPeriod(o.date) &&
          (paymentScope === 'All' || o.schedule === paymentScope)
      )
      .reduce((sum, o) => {
        const matchedProd = products.find((p) => p.id === o.productId);
        const gstRate = matchedProd?.gstRate ?? 0;
        const base = o.unitPrice * o.quantity;
        return sum + +(base + base * (gstRate / 100)).toFixed(2);
      }, 0);

    const scopeCustomerIds =
      paymentScope === 'All'
        ? null
        : new Set(customers.filter((c) => c.schedule === paymentScope).map((c) => c.id));

    const received = payments
      .filter(
        (p) =>
          matchesPeriod(p.date) &&
          (!scopeCustomerIds || scopeCustomerIds.has(p.customerId))
      )
      .reduce((sum, p) => sum + p.amount, 0);
    const activeBase =
      salesPeriodMode === 'monthly' && selectedMonth === currentMonth ? baseMonthBill : 0;
    const scopeBase =
      paymentScope === 'All'
        ? activeBase
        : Math.round(activeBase * (paymentScope === 'Morning' ? 0.74 : 0.26));
    const billSoFar = scopeBase + deliveredOrdersValue;
    const pending = Math.max(0, billSoFar - received);
    return { billSoFar, received, pending };
  }, [
    orders,
    payments,
    products,
    customers,
    paymentScope,
    baseMonthBill,
    salesPeriodMode,
    selectedMonth,
    salesFilterDate,
  ]);

  // Purchase Payments & Quick Glance calculations
  const purchaseStats = useMemo(() => {
    const matchesPeriod = (dateStr: string) =>
      purchasePeriodMode === 'monthly'
        ? dateStr.startsWith(purchaseMonth)
        : dateStr === purchaseFilterDate;

    const periodPurchases = purchases.filter(
      (p) =>
        matchesPeriod(p.date) &&
        (purchaseScope === 'All' || p.schedule === purchaseScope)
    );
    const totalPurchase = periodPurchases.reduce((s, p) => s + p.totalAmount, 0);
    const legacyPaid = periodPurchases
      .filter((p) => p.paymentStatus === 'Paid')
      .reduce((s, p) => s + p.totalAmount, 0);
    const lumpPaid =
      purchaseScope === 'All'
        ? (farmerPayments || [])
            .filter((fp) => matchesPeriod(fp.date))
            .reduce((s, fp) => s + fp.amount, 0)
        : 0;
    const paid = +(legacyPaid + lumpPaid).toFixed(2);
    const pending = Math.max(0, +(totalPurchase - paid).toFixed(2));
    const totalLitres = periodPurchases.reduce((s, p) => s + p.quantityLitres, 0);
    const pendingRecords = periodPurchases.filter((p) => p.paymentStatus === 'Pending').length;
    const uniqueFarmers = new Set(periodPurchases.map((p) => p.farmerName.toLowerCase())).size;
    return { totalPurchase, paid, pending, totalLitres, pendingRecords, uniqueFarmers };
  }, [
    purchases,
    farmerPayments,
    purchasePeriodMode,
    purchaseMonth,
    purchaseFilterDate,
    purchaseScope,
  ]);

  const purchaseDateISO = getDateISO(purchaseDateOffset);
  const purchaseProgress = useMemo(() => {
    const map = new Map<
      string,
      { milkType: string; litres: number; totalAmt: number; count: number; paidCount: number }
    >();
    purchases
      .filter((p) => p.date === purchaseDateISO && p.schedule === purchaseScheduleTab)
      .forEach((p) => {
        const cur = map.get(p.milkType) || {
          milkType: p.milkType,
          litres: 0,
          totalAmt: 0,
          count: 0,
          paidCount: 0,
        };
        cur.litres += p.quantityLitres;
        cur.totalAmt += p.totalAmount;
        cur.count += 1;
        if (p.paymentStatus === 'Paid') cur.paidCount += 1;
        map.set(p.milkType, cur);
      });
    return Array.from(map.values());
  }, [purchases, purchaseDateISO, purchaseScheduleTab]);

  // Quick Glance calculations
  const quickGlance = useMemo(() => {
    const dueCustomers = customers.filter((c) => c.dueAmount > 0);
    const advCustomers = customers.filter((c) => c.advanceAmount > 0);
    return {
      totalDue: dueCustomers.reduce((s, c) => s + c.dueAmount, 0),
      dueCount: dueCustomers.length,
      totalAdvance: advCustomers.reduce((s, c) => s + c.advanceAmount, 0),
      advCount: advCustomers.length,
    };
  }, [customers]);

  // Selected date orders
  const dayOrders = useMemo(
    () => orders.filter((o) => o.date === selectedDateISO),
    [orders, selectedDateISO]
  );

  const todaySummary = useMemo(() => {
    const todayISO = getDateISO(0);
    const todayOrders = orders.filter((o) => o.date === todayISO);
    const delivered = todayOrders.filter((o) => o.status === 'Delivered').length;
    const pending = todayOrders.filter((o) => o.status === 'Pending').length;
    return { total: todayOrders.length, delivered, pending };
  }, [orders]);

  // Cancelled today
  const cancelledSummary = useMemo(() => {
    const cancelled = dayOrders.filter(
      (o) => o.status === 'Customer Cancelled' || o.status === 'Rider Cancelled'
    );
    const vacations = cancelled.filter((o) => o.isVacationCancel).length;
    const direct = cancelled.length - vacations;
    return { total: cancelled.length, vacations, direct, list: cancelled };
  }, [dayOrders]);

  // Product progress for selected schedule
  const productProgress = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; unit: string; total: number; delivered: number }
    >();
    dayOrders
      .filter((o) => o.schedule === scheduleTab)
      .forEach((o) => {
        const existing = map.get(o.productId) || {
          id: o.productId,
          name: o.productName,
          unit: o.productUnit,
          total: 0,
          delivered: 0,
        };
        existing.total += 1;
        if (o.status === 'Delivered') existing.delivered += 1;
        map.set(o.productId, existing);
      });
    return Array.from(map.values());
  }, [dayOrders, scheduleTab]);

  // Delivery agent progress for selected schedule
  const agentProgress = useMemo(() => {
    return agents
      .filter((a) => a.active)
      .map((agent) => {
        const agentOrders = dayOrders.filter(
          (o) => o.agentId === agent.id && o.schedule === scheduleTab
        );
        const ord = agentOrders.length;
        const del = agentOrders.filter((o) => o.status === 'Delivered').length;
        const can = agentOrders.filter(
          (o) => o.status === 'Customer Cancelled' || o.status === 'Rider Cancelled'
        ).length;
        const productIds = new Set(agentOrders.map((o) => o.productId));
        const pct = ord > 0 ? Math.round((del / ord) * 100) : 0;

        // breakdown by product
        const breakdownMap = new Map<string, { label: string; ord: number; del: number }>();
        agentOrders.forEach((o) => {
          const key = `${o.productName} (${o.productUnit})`;
          const item = breakdownMap.get(key) || { label: key, ord: 0, del: 0 };
          item.ord += 1;
          if (o.status === 'Delivered') item.del += 1;
          breakdownMap.set(key, item);
        });

        return {
          agent,
          ord,
          del,
          can,
          pct,
          productCount: productIds.size,
          breakdown: Array.from(breakdownMap.values()),
        };
      })
      .filter((item) => item.ord > 0);
  }, [agents, dayOrders, scheduleTab]);

  return (
    <div className="pb-6 bg-[#F4F8F5] min-h-full">
      {/* Bijjam Farms Hero Header */}
      <header className="relative overflow-hidden bg-gradient-to-br from-[#14532D] via-[#166534] to-[#15803D] px-4 pt-5 pb-5 rounded-b-[28px] shadow-md">
        <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute -left-10 bottom-0 w-28 h-28 rounded-full bg-emerald-400/10 pointer-events-none" />

        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <DoodhLogo brandName={profile.farmName} logoUrl={profile.logoUrl} size="lg" />
            <div className="min-w-0">
              <h1 className="text-[20px] text-white font-extrabold tracking-tight truncate leading-tight">
                {profile.farmName}
              </h1>
              <p className="text-[12.5px] text-emerald-100 font-medium leading-snug mt-0.5">
                {getGreeting()} 👋
              </p>
              <p className="text-[12.5px] text-white/95 font-semibold truncate leading-snug">
                {currentUser.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowNotifications(true)}
            className="relative p-2 rounded-full text-white/95 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Notifications"
          >
            <Bell className="w-[22px] h-[22px]" />
            {cancelledSummary.total > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-400 ring-2 ring-[#166534]" />
            )}
          </button>
        </div>

        {/* Today's Farm Snapshot Strip (display-only, updates daily) */}
        <div className="relative mt-4 w-full grid grid-cols-3 divide-x divide-white/15 bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl py-2.5 px-2 text-center">
          <div>
            <p className="text-[10.5px] uppercase tracking-wider text-emerald-100 font-semibold">
              Today’s Orders
            </p>
            <p className="text-[17px] font-extrabold text-white mt-0.5">{todaySummary.total}</p>
          </div>
          <div>
            <p className="text-[10.5px] uppercase tracking-wider text-emerald-100 font-semibold">
              Delivered
            </p>
            <p className="text-[17px] font-extrabold text-lime-200 mt-0.5">
              {todaySummary.delivered}
            </p>
          </div>
          <div>
            <p className="text-[10.5px] uppercase tracking-wider text-emerald-100 font-semibold">
              Pending
            </p>
            <p className="text-[17px] font-extrabold text-amber-200 mt-0.5">
              {todaySummary.pending}
            </p>
          </div>
        </div>
      </header>

      <div className="px-4 space-y-5 mt-4">
        <InstallAppBanner />

        {/* Part 1 Header: Sales */}
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#15803D] bg-emerald-100/80 px-2.5 py-1 rounded-full">
            Part 1 • Sales
          </span>
          <span className="text-[12px] text-slate-400 font-medium">Customer Deliveries & Billing</span>
        </div>

        {/* Payments Section */}
        <section>
          <h2 className="text-[17px] font-bold text-slate-900 mb-2.5">Payments</h2>
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() =>
                setPaymentScope((prev) =>
                  prev === 'All' ? 'Morning' : prev === 'Morning' ? 'Evening' : 'All'
                )
              }
              className="inline-flex items-center gap-1.5 bg-emerald-100/70 hover:bg-emerald-100 text-emerald-900 text-[13px] font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <span>{paymentScope}</span>
              <ChevronDown className="w-3.5 h-3.5 text-emerald-700" />
            </button>

            <PeriodFilter
              mode={salesPeriodMode}
              monthValue={selectedMonth}
              dateValue={salesFilterDate}
              onChange={(next) => {
                setSalesPeriodMode(next.mode);
                setSelectedMonth(next.monthValue);
                setSalesFilterDate(next.dateValue);
              }}
            />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-slate-500">Bill so far</span>
              <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-600 text-[12px] font-semibold px-2.5 py-0.5 rounded-full border border-emerald-100">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            </div>
            <div className="text-[28px] font-extrabold text-slate-900 tracking-tight mt-0.5">
              {formatINR(paymentStats.billSoFar)}
            </div>

            <div className="border-t border-slate-100 mt-3.5 pt-3 grid grid-cols-2 divide-x divide-slate-100">
              <div className="pr-3">
                <p className="text-[12px] text-slate-500 font-medium">Received</p>
                <p className="text-[16px] font-bold text-emerald-600 mt-0.5">
                  {formatINR(paymentStats.received)}
                </p>
              </div>
              <div className="pl-4">
                <p className="text-[12px] text-slate-500 font-medium">Pending</p>
                <p className="text-[16px] font-bold text-amber-600 mt-0.5">
                  {formatINR(paymentStats.pending)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Glance Section */}
        <section>
          <h2 className="text-[17px] font-bold text-slate-900 mb-2.5">Quick Glance</h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setQuickGlanceFilter('due');
                navigate('/app/admin/customers');
              }}
              className="text-left bg-white rounded-2xl border border-rose-200/80 p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.02)] hover:border-rose-300 transition-colors cursor-pointer"
            >
              <p className="text-[12.5px] font-medium text-slate-500">Total Due</p>
              <div className="flex items-center justify-between mt-1">
                <span className="text-[18px] font-extrabold text-rose-600 tracking-tight">
                  {formatINR(quickGlance.totalDue)}
                </span>
                <ChevronRight className="w-4 h-4 text-rose-500 shrink-0" />
              </div>
              <p className="text-[12px] text-slate-400 mt-1 font-medium">
                {quickGlance.dueCount} Customers
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuickGlanceFilter('advance');
                navigate('/app/admin/customers');
              }}
              className="text-left bg-white rounded-2xl border border-emerald-200/80 p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.02)] hover:border-emerald-300 transition-colors cursor-pointer"
            >
              <p className="text-[12.5px] font-medium text-slate-500">Advances</p>
              <div className="flex items-center justify-between mt-1">
                <span className="text-[18px] font-extrabold text-emerald-600 tracking-tight">
                  {formatINR(quickGlance.totalAdvance)}
                </span>
                <ChevronRight className="w-4 h-4 text-emerald-500 shrink-0" />
              </div>
              <p className="text-[12px] text-slate-400 mt-1 font-medium">
                {quickGlance.advCount} Customers
              </p>
            </button>
          </div>
        </section>

        {/* Cancelled Orders Banner */}
        <button
          type="button"
          onClick={() => setShowCancelledModal(true)}
          className="w-full bg-white rounded-2xl border border-slate-200/80 px-4 py-3.5 flex items-center justify-between shadow-[0_1px_3px_rgba(15,23,42,0.03)] hover:bg-slate-50/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-500 shrink-0">
              <UserX className="w-4.5 h-4.5" />
            </div>
            <div className="text-left">
              <p className="text-[14.5px] font-semibold text-slate-800">
                {cancelledSummary.total} Orders Cancelled Today
              </p>
              <p className="text-[12px] text-slate-400 mt-0.5">
                {cancelledSummary.vacations} Vacations • {cancelledSummary.direct} Direct Cancel
              </p>
            </div>
          </div>
          <ChevronRight className="w-4.5 h-4.5 text-slate-400 shrink-0" />
        </button>

        {/* Products / Orders Progress */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-[17px] font-bold text-slate-900 leading-tight">Products</h2>
              <p className="text-[12.5px] text-slate-400 font-medium">Orders Progress</p>
            </div>
            <DateStepper offsetDays={dateOffset} onChange={handleDateChange} />
          </div>

          {/* Morning / Evening Toggle */}
          <div className="bg-emerald-100/70 p-1 rounded-full grid grid-cols-2 mb-3.5">
            <button
              type="button"
              onClick={() => setScheduleTab('Morning')}
              className={`flex items-center justify-center gap-2 py-2 rounded-full text-[13.5px] font-semibold transition-all cursor-pointer ${
                scheduleTab === 'Morning'
                  ? 'bg-white text-[#15803D] shadow-sm'
                  : 'text-emerald-900/70 hover:text-emerald-950'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Morning</span>
            </button>
            <button
              type="button"
              onClick={() => setScheduleTab('Evening')}
              className={`flex items-center justify-center gap-2 py-2 rounded-full text-[13.5px] font-semibold transition-all cursor-pointer ${
                scheduleTab === 'Evening'
                  ? 'bg-white text-[#15803D] shadow-sm'
                  : 'text-emerald-900/70 hover:text-emerald-950'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Evening</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {productProgress.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 text-center text-[13px] text-slate-400">
                No {scheduleTab.toLowerCase()} orders for this date.
              </div>
            ) : (
              productProgress.map((item) => {
                const pct = item.total > 0 ? Math.round((item.delivered / item.total) * 100) : 0;
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.02)]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[14.5px] font-semibold text-slate-800 leading-snug">
                          {item.name}
                        </p>
                        <p className="text-[12px] text-slate-400 font-medium mt-0.5">
                          {item.unit}
                        </p>
                      </div>
                      <div className="text-right min-w-[96px]">
                        <p className="text-[13px] font-semibold text-slate-700 mb-1.5">
                          {item.delivered} of {item.total}
                        </p>
                        <div className="h-1.5 w-24 bg-slate-100 rounded-full overflow-hidden ml-auto">
                          <div
                            className="h-full bg-[#16A34A] rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Deliveries By Delivery Agent */}
        <section>
          <div className="mb-2.5">
            <h2 className="text-[17px] font-bold text-slate-900 leading-tight">Deliveries</h2>
            <p className="text-[12.5px] text-slate-400 font-medium">By Delivery Agent</p>
          </div>

          <div className="space-y-2.5">
            {agentProgress.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 text-center text-[13px] text-slate-400">
                No agent deliveries scheduled for {scheduleTab}.
              </div>
            ) : (
              agentProgress.map(({ agent, ord, del, can, pct, productCount, breakdown }) => {
                const isExpanded = expandedAgentId === agent.id;
                return (
                  <div
                    key={agent.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedAgentId(isExpanded ? null : agent.id)}
                      className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-emerald-50 text-[#15803D] font-bold text-[15px] flex items-center justify-center shrink-0">
                          {agent.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-bold text-slate-800 truncate">
                            {agent.name}
                          </p>
                          <p className="text-[12px] text-slate-400 font-medium">
                            {productCount} {productCount === 1 ? 'Product' : 'Products'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-center">
                          <p className="text-[14px] font-bold text-[#15803D]">{pad2(ord)}</p>
                          <p className="text-[10px] font-semibold text-slate-400 tracking-wider">ORD</p>
                        </div>
                        <div className="text-center">
                          <p className="text-[14px] font-bold text-emerald-600">{pad2(del)}</p>
                          <p className="text-[10px] font-semibold text-slate-400 tracking-wider">DEL</p>
                        </div>
                        <div className="text-center">
                          <p className="text-[14px] font-bold text-rose-500">{pad2(can)}</p>
                          <p className="text-[10px] font-semibold text-slate-400 tracking-wider">CAN</p>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400 ml-0.5" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400 ml-0.5" />
                        )}
                      </div>
                    </button>

                    <div className="mt-3.5">
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#16A34A] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[12px] text-slate-500 font-medium mt-2">
                        <span>
                          {pad2(del)} of {pad2(ord)} Delivered
                        </span>
                        <span>{pct}%</span>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                        {breakdown.map((b) => (
                          <div
                            key={b.label}
                            className="flex items-center justify-between text-[12.5px]"
                          >
                            <span className="text-slate-600 font-medium">{b.label}</span>
                            <span className="text-slate-700 font-semibold">
                              {b.del} / {b.ord}
                            </span>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => setActiveTab('deliveries')}
                          className="w-full mt-2 py-2 rounded-xl bg-emerald-50 text-[#15803D] text-[13px] font-semibold hover:bg-emerald-100 transition-colors cursor-pointer"
                        >
                          View in Deliveries
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Part 2 Divider: Purchase */}
        <div className="pt-3 border-t border-slate-200/90 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#15803D] bg-emerald-100/80 px-2.5 py-1 rounded-full">
            Part 2 • Purchase
          </span>
          <span className="text-[12px] text-slate-400 font-medium">Farmer Milk Procurement</span>
        </div>

        {/* Purchase Payments Section */}
        <section>
          <h2 className="text-[17px] font-bold text-slate-900 mb-2.5">Purchase Payments</h2>
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() =>
                setPurchaseScope((prev) =>
                  prev === 'All' ? 'Morning' : prev === 'Morning' ? 'Evening' : 'All'
                )
              }
              className="inline-flex items-center gap-1.5 bg-emerald-100/70 hover:bg-emerald-100 text-emerald-900 text-[13px] font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <span>{purchaseScope}</span>
              <ChevronDown className="w-3.5 h-3.5 text-emerald-700" />
            </button>

            <PeriodFilter
              mode={purchasePeriodMode}
              monthValue={purchaseMonth}
              dateValue={purchaseFilterDate}
              onChange={(next) => {
                setPurchasePeriodMode(next.mode);
                setPurchaseMonth(next.monthValue);
                setPurchaseFilterDate(next.dateValue);
              }}
            />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-slate-500">Total Purchase</span>
              <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-600 text-[12px] font-semibold px-2.5 py-0.5 rounded-full border border-emerald-100">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            </div>
            <div className="text-[28px] font-extrabold text-slate-900 tracking-tight mt-0.5">
              {formatINR(purchaseStats.totalPurchase)}
            </div>

            <div className="border-t border-slate-100 mt-3.5 pt-3 grid grid-cols-2 divide-x divide-slate-100">
              <div className="pr-3">
                <p className="text-[12px] text-slate-500 font-medium">Paid</p>
                <p className="text-[16px] font-bold text-emerald-600 mt-0.5">
                  {formatINR(purchaseStats.paid)}
                </p>
              </div>
              <div className="pl-4">
                <p className="text-[12px] text-slate-500 font-medium">Pending</p>
                <p className="text-[16px] font-bold text-amber-600 mt-0.5">
                  {formatINR(purchaseStats.pending)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Purchase Quick Glance */}
        <section>
          <h2 className="text-[17px] font-bold text-slate-900 mb-2.5">Purchase Quick Glance</h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => navigate('/app/purchase')}
              className="text-left bg-white rounded-2xl border border-amber-200/80 p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.02)] hover:border-amber-300 transition-colors cursor-pointer"
            >
              <p className="text-[12.5px] font-medium text-slate-500">Pending Payout</p>
              <div className="flex items-center justify-between mt-1">
                <span className="text-[18px] font-extrabold text-amber-600 tracking-tight">
                  {formatINR(purchaseStats.pending)}
                </span>
                <ChevronRight className="w-4 h-4 text-amber-500 shrink-0" />
              </div>
              <p className="text-[12px] text-slate-400 mt-1 font-medium">
                {purchaseStats.pendingRecords} Pending Bills
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigate('/app/purchase')}
              className="text-left bg-white rounded-2xl border border-emerald-200/80 p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.02)] hover:border-emerald-300 transition-colors cursor-pointer"
            >
              <p className="text-[12.5px] font-medium text-slate-500">Milk Collected</p>
              <div className="flex items-center justify-between mt-1">
                <span className="text-[18px] font-extrabold text-emerald-600 tracking-tight">
                  {purchaseStats.totalLitres.toFixed(1)} L
                </span>
                <ChevronRight className="w-4 h-4 text-emerald-500 shrink-0" />
              </div>
              <p className="text-[12px] text-slate-400 mt-1 font-medium">
                {purchaseStats.uniqueFarmers} Farmers
              </p>
            </button>
          </div>
        </section>

        {/* Purchase Data by Milk Type */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-[17px] font-bold text-slate-900 leading-tight">
                Milk Procured
              </h2>
              <p className="text-[12.5px] text-slate-400 font-medium">Purchase Progress</p>
            </div>
            <DateStepper offsetDays={purchaseDateOffset} onChange={setPurchaseDateOffset} />
          </div>

          <div className="bg-emerald-100/70 p-1 rounded-full grid grid-cols-2 mb-3.5">
            <button
              type="button"
              onClick={() => setPurchaseScheduleTab('Morning')}
              className={`flex items-center justify-center gap-2 py-2 rounded-full text-[13.5px] font-semibold transition-all cursor-pointer ${
                purchaseScheduleTab === 'Morning'
                  ? 'bg-white text-[#15803D] shadow-sm'
                  : 'text-emerald-900/70 hover:text-emerald-950'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Morning</span>
            </button>
            <button
              type="button"
              onClick={() => setPurchaseScheduleTab('Evening')}
              className={`flex items-center justify-center gap-2 py-2 rounded-full text-[13.5px] font-semibold transition-all cursor-pointer ${
                purchaseScheduleTab === 'Evening'
                  ? 'bg-white text-[#15803D] shadow-sm'
                  : 'text-emerald-900/70 hover:text-emerald-950'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Evening</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {purchaseProgress.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 text-center text-[13px] text-slate-400">
                No {purchaseScheduleTab.toLowerCase()} purchases for this date.
              </div>
            ) : (
              purchaseProgress.map((item) => {
                const pct = item.count > 0 ? Math.round((item.paidCount / item.count) * 100) : 0;
                return (
                  <div
                    key={item.milkType}
                    className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.02)]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[14.5px] font-semibold text-slate-800 leading-snug">
                          {item.milkType}
                        </p>
                        <p className="text-[12px] text-slate-400 font-medium mt-0.5">
                          {item.litres.toFixed(1)} L • {formatINR(item.totalAmt)}
                        </p>
                      </div>
                      <div className="text-right min-w-[96px]">
                        <p className="text-[13px] font-semibold text-slate-700 mb-1.5">
                          {item.paidCount} of {item.count} Paid
                        </p>
                        <div className="h-1.5 w-24 bg-slate-100 rounded-full overflow-hidden ml-auto">
                          <div
                            className="h-full bg-[#16A34A] rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Cancelled Orders Modal */}
      {showCancelledModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center">
          <div className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up max-h-[75vh] flex flex-col">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[17px] font-bold text-slate-900">
                Cancelled Orders ({cancelledSummary.total})
              </h3>
              <button
                type="button"
                onClick={() => setShowCancelledModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 space-y-2.5 pb-2">
              {cancelledSummary.list.length === 0 ? (
                <p className="text-[13.5px] text-slate-400 text-center py-8">
                  No orders cancelled for {selectedDateISO}.
                </p>
              ) : (
                cancelledSummary.list.map((o) => (
                  <div
                    key={o.id}
                    className="p-3 rounded-xl border border-slate-200/80 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-[14px] font-semibold text-slate-800">{o.customerName}</p>
                      <p className="text-[12px] text-slate-500">
                        {o.productName} {o.productUnit} - {o.quantity}
                      </p>
                    </div>
                    <span className="text-[11.5px] font-semibold px-2.5 py-1 rounded-full bg-rose-50 text-rose-600">
                      {o.isVacationCancel ? 'Vacation' : o.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Notifications Modal */}
      {showNotifications && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center">
          <div className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[17px] font-bold text-slate-900">Notifications</h3>
              <button
                type="button"
                onClick={() => setShowNotifications(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5 pb-2">
              {agentProgress.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <p className="text-[13.5px] font-semibold text-slate-800">
                    No Active Deliveries Scheduled
                  </p>
                  <p className="text-[12px] text-slate-500 mt-0.5">
                    Add products, routes, agents, and customers in Admin to see live delivery alerts.
                  </p>
                </div>
              ) : (
                agentProgress.map(({ agent, ord, del }) => (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => {
                      setShowNotifications(false);
                      navigate('/app/deliveries');
                    }}
                    className="w-full text-left p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 hover:bg-emerald-100/60 transition-colors cursor-pointer"
                  >
                    <p className="text-[13.5px] font-semibold text-slate-800">
                      {scheduleTab} Route — {agent.name}
                    </p>
                    <p className="text-[12px] text-slate-500 mt-0.5">
                      {ord - del} pending out of {ord} {scheduleTab.toLowerCase()} deliveries.
                    </p>
                  </button>
                ))
              )}

              {cancelledSummary.total > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifications(false);
                    setShowCancelledModal(true);
                  }}
                  className="w-full text-left p-3 rounded-xl bg-rose-50/70 border border-rose-100 hover:bg-rose-100/50 transition-colors cursor-pointer"
                >
                  <p className="text-[13.5px] font-semibold text-rose-800">
                    {cancelledSummary.total} Cancelled Orders Today
                  </p>
                  <p className="text-[12px] text-rose-600 mt-0.5">
                    {cancelledSummary.vacations} Vacations • {cancelledSummary.direct} Direct Cancel
                  </p>
                </button>
              )}

              {purchaseStats.pendingRecords > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifications(false);
                    navigate('/app/purchase');
                  }}
                  className="w-full text-left p-3 rounded-xl bg-amber-50/70 border border-amber-100 hover:bg-amber-100/50 transition-colors cursor-pointer"
                >
                  <p className="text-[13.5px] font-semibold text-amber-900">
                    Pending Farmer Payouts
                  </p>
                  <p className="text-[12px] text-amber-700 mt-0.5">
                    {formatINR(purchaseStats.pending)} pending across {purchaseStats.pendingRecords} purchase bills.
                  </p>
                </button>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <p className="text-[13.5px] font-semibold text-slate-800">
                  Monthly Billing Live
                </p>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  Sales: {formatINR(paymentStats.billSoFar)} • Purchases: {formatINR(purchaseStats.totalPurchase)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
