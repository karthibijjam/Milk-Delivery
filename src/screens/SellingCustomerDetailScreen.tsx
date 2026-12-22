import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  IndianRupee,
  MapPin,
  Moon,
  PauseCircle,
  Phone,
  Plus,
  Send,
  ShoppingBag,
  Sun,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { CustomerSubscription } from '../types';
import { formatINR, formatMonthLabel, getCurrentMonthISO, getDateISO, pad2 } from '../utils/format';
import { GeneratedPdfResult, generateSalesBillPDF } from '../utils/reportGenerator';
import { computeMonthlyLedger } from '../utils/ledger';
import { MonthPicker } from '../components/MonthPicker';
import { PdfCanvasPreview } from '../components/PdfCanvasPreview';
import {
  formatSingleSubscriptionFrequency,
  getCustomerSubscriptions,
  isSingleSubscriptionActiveOnDate,
  isSubscriptionActiveOnDate,
} from '../utils/subscription';
import { SubscriptionModal } from '../components/SubscriptionModal';
import { CustomSaleModal } from '../components/CustomSaleModal';

export const SellingCustomerDetailScreen: React.FC = () => {
  const { customerId } = useParams<{ customerId: string }>();
  const navigate = useNavigate();
  const {
    profile,
    customers,
    products,
    routes,
    orders,
    payments,
    places,
    updateCustomer,
    deleteCustomer,
    saveCustomerSubscriptions,
    addPlace,
    recordPayment,
    addSpotOrder,
  } = useApp();

  const customer = customers.find((c) => c.id === customerId);

  const [activeSubTab, setActiveSubTab] = useState<
    'calendar' | 'ledger' | 'deliveries' | 'payments' | 'edit'
  >('calendar');
  const [calMonth, setCalMonth] = useState(getCurrentMonthISO());
  const [selectedDate, setSelectedDate] = useState<string | null>(
    getDateISO(0)
  );
  const [billMonth, setBillMonth] = useState(getCurrentMonthISO());
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [salesPdfPreview, setSalesPdfPreview] = useState<GeneratedPdfResult | null>(null);

  useEffect(() => {
    return () => {
      if (salesPdfPreview?.blobUrl) URL.revokeObjectURL(salesPdfPreview.blobUrl);
    };
  }, [salesPdfPreview]);
  const [showSubModal, setShowSubModal] = useState(false);
  const [editingSub, setEditingSub] = useState<CustomerSubscription | null>(null);
  const [isNewSub, setIsNewSub] = useState(false);
  const [showCustomSaleModal, setShowCustomSaleModal] = useState(false);
  const [saleNotice, setSaleNotice] = useState<string | null>(null);
  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'UPI' | 'Cash' | 'Bank'>('UPI');
  const [payNote, setPayNote] = useState('');

  // Edit state
  const [editName, setEditName] = useState(customer?.name || '');
  const [editPhone, setEditPhone] = useState(customer?.phone || '');
  const [editPlace, setEditPlace] = useState(customer?.place || places?.[0] || 'Bhadrachalam');
  const [showEditNewPlace, setShowEditNewPlace] = useState(false);
  const [editNewPlaceInput, setEditNewPlaceInput] = useState('');
  const [editAddress, setEditAddress] = useState(customer?.address || '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (!customer) return;
    setEditName(customer.name || '');
    setEditPhone(customer.phone || '');
    setEditPlace(customer.place || places?.[0] || 'Bhadrachalam');
    setEditAddress(customer.address || '');
  }, [customer]);

  if (!customer) {
    return (
      <div className="bg-[#F4F8F5] min-h-full p-4">
        <button
          type="button"
          onClick={() => navigate('/app/admin/customers')}
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#15803D] cursor-pointer mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Selling Customers</span>
        </button>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
          <p className="text-[15px] font-bold text-slate-800">Customer not found</p>
        </div>
      </div>
    );
  }

  const custOrders = orders
    .filter((o) => o.customerId === customer.id)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const deliveredOrders = custOrders.filter((o) => o.status === 'Delivered');
  const pendingOrders = custOrders.filter((o) => o.status === 'Pending');
  const cancelledOrders = custOrders.filter(
    (o) => o.status === 'Customer Cancelled' || o.status === 'Rider Cancelled'
  );
  const lifetimeSales = +deliveredOrders
    .reduce((s, o) => {
      const matchedProd = products.find((p) => p.id === o.productId);
      const gstRate = matchedProd?.gstRate ?? 0;
      const base = o.unitPrice * o.quantity;
      return s + base + base * (gstRate / 100);
    }, 0)
    .toFixed(2);
  const custPayments = payments.filter((p) => p.customerId === customer.id);
  const totalPaid = custPayments.reduce((s, p) => s + p.amount, 0);
  const prod = products.find((p) => p.id === customer.productId);

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim() || !editPhone.trim()) return;
    updateCustomer({
      ...customer,
      name: editName.trim(),
      phone: editPhone.trim(),
      place: editPlace || 'Bhadrachalam',
      address: editAddress.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="bg-[#F4F8F5] min-h-full pb-24">
      {/* Top Hero Header */}
      <div className="bg-gradient-to-br from-[#14532D] via-[#166534] to-[#15803D] px-4 pt-4 pb-5 rounded-b-[26px] text-white shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={() => navigate('/app/admin/customers')}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-100 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Selling Customers</span>
          </button>
          <button
            type="button"
            onClick={() =>
              updateCustomer({ ...customer, isOnVacation: !customer.isOnVacation })
            }
            className={`px-3 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer ${
              customer.isOnVacation
                ? 'bg-amber-400/20 text-amber-100 border border-amber-300/40'
                : 'bg-white/15 text-emerald-100 border border-white/20'
            }`}
          >
            {customer.isOnVacation ? 'On Vacation' : 'Active'}
          </button>
        </div>

        <h1 className="text-[21px] font-extrabold tracking-tight">{customer.name}</h1>
        {customer.place && (
          <p className="text-[12.5px] font-semibold text-emerald-200 flex items-center gap-1 mt-0.5">
            <MapPin className="w-3.5 h-3.5" />
            <span>{customer.place}</span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-emerald-100/90 mt-1">
          <span className="inline-flex items-center gap-1">
            <Phone className="w-3.5 h-3.5" />
            {customer.phone || 'No mobile'}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            {customer.address || 'No address'}
          </span>
        </div>
      </div>

      <div className="px-4 space-y-4 mt-4">
        {/* Financial & Lifetime Metrics */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl border border-rose-200/80 p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600">
              Pending to Collect
            </p>
            <p className="text-[20px] font-extrabold text-rose-600 mt-1">
              {formatINR(customer.dueAmount)}
            </p>
            <button
              type="button"
              onClick={() => {
                setPayAmount(customer.dueAmount > 0 ? String(customer.dueAmount) : '');
                setPayMode('UPI');
                setPayNote('');
                setShowPayModal(true);
              }}
              className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[#15803D] bg-emerald-50 px-2.5 py-1 rounded-lg hover:bg-emerald-100 cursor-pointer"
            >
              <IndianRupee className="w-3 h-3" />
              <span>Collect Payment</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-emerald-200/80 p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
              Lifetime Sales
            </p>
            <p className="text-[20px] font-extrabold text-[#15803D] mt-1">
              {formatINR(lifetimeSales)}
            </p>
            <p className="text-[11.5px] text-slate-500 mt-1.5">
              Paid: <span className="font-semibold text-slate-700">{formatINR(totalPaid)}</span>
              {customer.advanceAmount > 0 && ` • Adv: ${formatINR(customer.advanceAmount)}`}
            </p>
          </div>
        </div>

        {/* Subscription & Order Stats Strip */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 grid grid-cols-4 divide-x divide-slate-100 text-center">
          <div>
            <p className="text-[16px] font-extrabold text-slate-900">{custOrders.length}</p>
            <p className="text-[10.5px] text-slate-400 font-semibold uppercase">Orders</p>
          </div>
          <div>
            <p className="text-[16px] font-extrabold text-emerald-600">
              {deliveredOrders.length}
            </p>
            <p className="text-[10.5px] text-slate-400 font-semibold uppercase">Delivered</p>
          </div>
          <div>
            <p className="text-[16px] font-extrabold text-amber-600">{pendingOrders.length}</p>
            <p className="text-[10.5px] text-slate-400 font-semibold uppercase">Pending</p>
          </div>
          <div>
            <p className="text-[16px] font-extrabold text-rose-500">{cancelledOrders.length}</p>
            <p className="text-[10.5px] text-slate-400 font-semibold uppercase">Cancelled</p>
          </div>
        </div>

        {/* Subscriptions List & Quick Actions */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-[#15803D]" />
              Subscriptions ({getCustomerSubscriptions(customer).length})
            </span>
            <button
              type="button"
              onClick={() => {
                setEditingSub(null);
                setIsNewSub(true);
                setShowSubModal(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#15803D] text-[11.5px] font-bold cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Add Subscription</span>
            </button>
          </div>

          {getCustomerSubscriptions(customer).length === 0 ? (
            <p className="text-[12.5px] text-slate-400 py-1">
              No subscriptions yet. Tap &ldquo;Add Subscription&rdquo; to set up Morning/Evening delivery.
            </p>
          ) : (
            <div className="space-y-2">
              {getCustomerSubscriptions(customer).map((sub) => {
                const subProd = products.find((p) => p.id === sub.productId);
                const subRoute = routes.find((r) => r.id === sub.routeId);
                return (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {sub.schedule === 'Morning' ? (
                        <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                      ) : (
                        <Moon className="w-4 h-4 text-indigo-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-slate-800 truncate">
                          {subProd
                            ? `${subProd.name} (${subProd.unit}) × ${sub.quantity}`
                            : 'Product'}
                          {sub.paused ? ' • Paused' : ''}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {sub.schedule}
                          {subRoute ? ` (${subRoute.name})` : ''} •{' '}
                          {formatSingleSubscriptionFrequency(sub)} • From {sub.startDate}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSub(sub);
                        setIsNewSub(false);
                        setShowSubModal(true);
                      }}
                      className="shrink-0 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[#15803D] text-[11px] font-bold cursor-pointer"
                    >
                      Manage
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShowCustomSaleModal(true)}
              className="py-2.5 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[12px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="truncate">+ Custom Sale</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('ledger')}
              className="py-2.5 px-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-[12px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-100 shrink-0" />
              <span className="truncate">Sales Bill & Send</span>
            </button>
          </div>

          {saleNotice && (
            <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[12px] font-semibold text-emerald-700">
              {saleNotice}
            </div>
          )}
        </div>

        {/* Sub-Tabs */}
        <div className="bg-emerald-100/70 p-1 rounded-full grid grid-cols-5 gap-0.5">
          {[
            { id: 'calendar', label: 'Calendar' },
            { id: 'ledger', label: 'Ledger' },
            { id: 'deliveries', label: `Orders (${custOrders.length})` },
            { id: 'payments', label: `Paid (${custPayments.length})` },
            { id: 'edit', label: 'Edit' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveSubTab(t.id as typeof activeSubTab)}
              className={`py-2 px-1 rounded-full text-[11.5px] font-semibold transition-all cursor-pointer truncate ${
                activeSubTab === t.id
                  ? 'bg-white text-[#15803D] shadow-sm'
                  : 'text-emerald-900/70'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 0: Subscription History Monthly Calendar */}
        {activeSubTab === 'calendar' && (() => {
          const [cy, cm] = calMonth.split('-').map(Number);
          const daysInMonth = new Date(cy, cm, 0).getDate();
          const firstWeekday = new Date(cy, cm - 1, 1).getDay(); // 0=Sun
          const todayISO = getDateISO(0);

          const shiftCalMonth = (delta: number) => {
            const d = new Date(cy, cm - 1 + delta, 1);
            const next = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
            setCalMonth(next);
            setSelectedDate(null);
          };

          const getDayStatus = (dateStr: string) => {
            const dayOrders = custOrders.filter((o) => o.date === dateStr);
            if (dayOrders.some((o) => o.status === 'Delivered')) return 'delivered' as const;
            if (
              dayOrders.some(
                (o) => o.status === 'Customer Cancelled' || o.status === 'Rider Cancelled'
              )
            ) {
              return 'cancelled' as const;
            }
            if (dayOrders.some((o) => o.status === 'Pending')) return 'subscribed' as const;
            if (dateStr >= todayISO && isSubscriptionActiveOnDate(customer, dateStr)) {
              return 'subscribed' as const;
            }
            return 'no_service' as const;
          };

          const selectedDayOrders = selectedDate
            ? custOrders.filter((o) => o.date === selectedDate)
            : [];
          const selectedStatus = selectedDate ? getDayStatus(selectedDate) : null;
          const formattedSelectedTitle = selectedDate
            ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            : '';

          return (
            <div className="space-y-3">
              {/* Calendar Card */}
              <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <button
                    type="button"
                    onClick={() => shiftCalMonth(-1)}
                    className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#15803D]" />
                    <span className="text-[15.5px] font-bold text-slate-900">
                      {formatMonthLabel(calMonth)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => shiftCalMonth(1)}
                    className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Weekday Headers */}
                <div className="grid grid-cols-7 gap-1 text-center mb-2">
                  {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((d) => (
                    <span key={d} className="text-[10.5px] font-bold text-slate-400">
                      {d}
                    </span>
                  ))}
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7 gap-y-2 gap-x-1 place-items-center">
                  {Array.from({ length: firstWeekday }).map((_, i) => (
                    <div key={`empty-${i}`} className="w-9 h-9" />
                  ))}
                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const dayNum = idx + 1;
                    const dateStr = `${calMonth}-${pad2(dayNum)}`;
                    const status = getDayStatus(dateStr);
                    const isSelected = selectedDate === dateStr;

                    let circleClass =
                      'border border-slate-200 text-slate-400 bg-white';
                    if (isSelected) {
                      circleClass =
                        'bg-[#155EAB] text-white border-[#155EAB] shadow-sm font-bold';
                    } else if (status === 'delivered') {
                      circleClass =
                        'bg-[#3B9C3E] text-white border-[#3B9C3E] font-semibold';
                    } else if (status === 'subscribed') {
                      circleClass =
                        'border-[1.8px] border-[#3B9C3E] text-slate-800 bg-white font-medium';
                    } else if (status === 'cancelled') {
                      circleClass =
                        'bg-rose-500 text-white border-rose-500 font-semibold';
                    }

                    return (
                      <button
                        key={dateStr}
                        type="button"
                        onClick={() => setSelectedDate(dateStr)}
                        className={`w-9 h-9 rounded-full border text-[13px] flex items-center justify-center transition-all cursor-pointer ${circleClass}`}
                      >
                        {dayNum}
                      </button>
                    );
                  })}
                </div>

                <p className="text-center text-[11.5px] text-slate-400 mt-3.5">
                  Tap a date to see details
                </p>
              </div>

              {/* Selected Day Detail Card */}
              {selectedDate && selectedDate.startsWith(calMonth) && (
                <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-sm">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <p className="text-[15px] font-bold text-slate-900">
                      {formattedSelectedTitle}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(null)}
                      className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="pt-3 space-y-2.5">
                    {selectedDayOrders.length > 0 ? (
                      selectedDayOrders.map((o) => (
                        <div key={o.id} className="flex items-center justify-between">
                          <div>
                            <p className="text-[13.5px] font-semibold text-slate-800 flex items-center gap-1.5">
                              {o.schedule === 'Morning' ? (
                                <Sun className="w-3.5 h-3.5 text-amber-500" />
                              ) : (
                                <Moon className="w-3.5 h-3.5 text-indigo-500" />
                              )}
                              <span>{o.productName}</span>
                            </p>
                            <p className="text-[12px] text-slate-400 mt-0.5">
                              Qty: {o.quantity} • {o.productUnit} • {formatINR(o.unitPrice * o.quantity)}
                            </p>
                          </div>
                          <span
                            className={`text-[11.5px] font-semibold px-3 py-1 rounded-full ${
                              o.status === 'Delivered'
                                ? 'bg-emerald-50 text-emerald-700'
                                : o.status === 'Pending'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-600'
                            }`}
                          >
                            {o.status === 'Delivered' ? '✓ Delivered' : o.status}
                          </span>
                        </div>
                      ))
                    ) : selectedStatus === 'subscribed' && selectedDate ? (
                      <div className="space-y-2">
                        {getCustomerSubscriptions(customer)
                          .filter((s) => isSingleSubscriptionActiveOnDate(s, selectedDate, customer.active))
                          .map((sub) => {
                            const subProd = products.find((p) => p.id === sub.productId);
                            return (
                              <div key={sub.id} className="flex items-center justify-between">
                                <div>
                                  <p className="text-[13.5px] font-semibold text-slate-800 flex items-center gap-1.5">
                                    {sub.schedule === 'Morning' ? (
                                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                                    ) : (
                                      <Moon className="w-3.5 h-3.5 text-indigo-500" />
                                    )}
                                    <span>{subProd ? subProd.name : 'Active Subscription'}</span>
                                  </p>
                                  <p className="text-[12px] text-slate-400 mt-0.5">
                                    Qty: {sub.quantity} {subProd ? `• ${subProd.unit}` : ''} • {sub.schedule}
                                  </p>
                                </div>
                                <span className="text-[11.5px] font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700">
                                  Subscribed
                                </span>
                              </div>
                            );
                          })}
                      </div>
                    ) : (
                      <p className="text-[13px] text-slate-400">
                        No delivery or service scheduled on this date.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Legend Bar */}
              <div className="bg-white rounded-2xl border border-slate-200/80 px-3 py-2.5 flex items-center justify-between text-[11px] font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3B9C3E]" />
                  Delivered
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full border-2 border-[#3B9C3E]" />
                  Subscribed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  Cancelled
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                  No Service
                </span>
              </div>
            </div>
          );
        })()}

        {/* Tab 1: Ledger & Merged Bill */}
        {activeSubTab === 'ledger' && (() => {
          const [by, bm] = billMonth.split('-').map(Number);
          const monthStart = `${billMonth}-01`;
          const lastDay = new Date(by, bm, 0).getDate();
          const monthEnd = `${billMonth}-${pad2(lastDay)}`;

          const shiftBillMonth = (delta: number) => {
            const d = new Date(by, bm - 1 + delta, 1);
            setBillMonth(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`);
          };

          const getOrderAmounts = (o: typeof deliveredOrders[number]) => {
            const matchedProd = products.find((p) => p.id === o.productId);
            const gstRate = matchedProd?.gstRate ?? 0;
            const base = o.unitPrice * o.quantity;
            const gst = +(base * (gstRate / 100)).toFixed(2);
            return { base, gst, total: +(base + gst).toFixed(2) };
          };

          const monthlyLedger = computeMonthlyLedger(
            deliveredOrders.map((o) => ({ date: o.date, amount: getOrderAmounts(o).total })),
            custPayments.map((p) => ({ date: p.date, amount: p.amount }))
          );
          const selectedMonthData = monthlyLedger.months.find((m) => m.monthISO === billMonth);

          // Column 1: Previous Balance (strictly before monthStart)
          const prevDelivered = deliveredOrders.filter((o) => o.date < monthStart);
          const prevBilled = prevDelivered.reduce(
            (s, o) => s + getOrderAmounts(o).total,
            0
          );
          const prevPaid = +(
            prevBilled - (selectedMonthData ? selectedMonthData.openingDue : Math.max(0, prevBilled - custPayments.filter((p) => p.date < monthStart).reduce((s, p) => s + p.amount, 0)))
          ).toFixed(2);
          const prevRemaining = selectedMonthData
            ? selectedMonthData.openingDue
            : +(prevBilled - custPayments.filter((p) => p.date < monthStart).reduce((s, p) => s + p.amount, 0)).toFixed(2);

          // Column 2: This Month Bill
          const monthDelivered = deliveredOrders.filter(
            (o) => o.date >= monthStart && o.date <= monthEnd
          );
          const monthTaxable = monthDelivered.reduce(
            (s, o) => s + getOrderAmounts(o).base,
            0
          );
          const monthGst = monthDelivered.reduce(
            (s, o) => s + getOrderAmounts(o).gst,
            0
          );
          const monthTotal = monthTaxable + monthGst;
          const monthPaid = custPayments
            .filter((p) => p.date >= monthStart && p.date <= monthEnd)
            .reduce((s, p) => s + p.amount, 0);

          const totalSumPayable = prevRemaining + monthTotal - monthPaid;

          // Chronological Ledger Entries
          type LedgerRow = {
            id: string;
            date: string;
            particulars: string;
            debit: number;
            credit: number;
          };
          const rawRows: LedgerRow[] = [
            ...deliveredOrders.map((o) => {
              const amt = getOrderAmounts(o);
              const matchedProd = products.find((p) => p.id === o.productId);
              const hsn = matchedProd?.hsnCode || '0401';
              return {
                id: `ord-${o.id}`,
                date: o.date,
                particulars: `${o.productName} × ${o.quantity} (HSN ${hsn}${
                  amt.gst > 0 ? ` + GST ${formatINR(amt.gst)}` : ''
                })`,
                debit: amt.total,
                credit: 0,
              };
            }),
            ...custPayments.map((p) => ({
              id: `pay-${p.id}`,
              date: p.date,
              particulars: `Payment (${p.mode})${p.note ? ` • ${p.note}` : ''}`,
              debit: 0,
              credit: p.amount,
            })),
          ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

          let runningBal = 0;
          const ledgerWithBal = rawRows
            .map((r) => {
              runningBal += r.debit - r.credit;
              return { ...r, balance: runningBal };
            })
            .reverse();

          const handleDownloadMergedBill = async (targetMonthISO = billMonth) => {
            const [ty, tm] = targetMonthISO.split('-').map(Number);
            const tStart = `${targetMonthISO}-01`;
            const tLastDay = new Date(ty, tm, 0).getDate();
            const tEnd = `${targetMonthISO}-${pad2(tLastDay)}`;
            const targetMonthData = monthlyLedger.months.find(
              (m) => m.monthISO === targetMonthISO
            );
            const tPrevBilled = deliveredOrders
              .filter((o) => o.date < tStart)
              .reduce((s, o) => s + getOrderAmounts(o).total, 0);
            const tPrevRemaining = targetMonthData
              ? targetMonthData.openingDue
              : +(
                  tPrevBilled -
                  custPayments
                    .filter((p) => p.date < tStart)
                    .reduce((s, p) => s + p.amount, 0)
                ).toFixed(2);
            const tPrevPaid = +(tPrevBilled - tPrevRemaining).toFixed(2);

            const monthOrdersAll = custOrders.filter(
              (o) => o.date >= tStart && o.date <= tEnd
            );
            const res = await generateSalesBillPDF({
              profile,
              customer,
              product: prod,
              products,
              startDate: tStart,
              endDate: tEnd,
              periodLabel: `${formatMonthLabel(targetMonthISO)} (1st – ${tLastDay}${tLastDay === 31 ? 'st' : 'th'})`,
              orders: monthOrdersAll,
              previousBilled: tPrevBilled,
              previousPaid: tPrevPaid,
              previousRemaining: tPrevRemaining,
            });
            setSalesPdfPreview(res);
            setPdfNotice(`Sales Bill ready (1st – ${tLastDay} ${formatMonthLabel(targetMonthISO)}): ${res.filename}`);
            setTimeout(() => setPdfNotice(null), 4000);
          };

          const handleSendWhatsAppBill = (targetMonthISO = billMonth) => {
            const [ty, tm] = targetMonthISO.split('-').map(Number);
            const tStart = `${targetMonthISO}-01`;
            const tLastDay = new Date(ty, tm, 0).getDate();
            const tEnd = `${targetMonthISO}-${pad2(tLastDay)}`;
            const targetMonthData = monthlyLedger.months.find(
              (m) => m.monthISO === targetMonthISO
            );
            const tMonthDelivered = deliveredOrders.filter(
              (o) => o.date >= tStart && o.date <= tEnd
            );
            const tPrevDue = targetMonthData ? targetMonthData.openingDue : prevRemaining;
            const tMonthBill = targetMonthData ? targetMonthData.billed : monthTotal;
            const tPaid = targetMonthData ? targetMonthData.allocatedPaid : monthPaid;
            const tTotalPayable = targetMonthData ? targetMonthData.closingDue : totalSumPayable;

            const msg = [
              `*${profile.farmName || 'Bijjam Farms'} — Monthly Sales Bill*`,
              `Customer: *${customer.name}*${customer.place ? ` (${customer.place})` : ''}`,
              `Period: *${formatMonthLabel(targetMonthISO)}*`,
              `Deliveries: ${tMonthDelivered.length}`,
              `Previous Due: ${formatINR(tPrevDue)}`,
              `This Month Bill (incl. GST): ${formatINR(tMonthBill)}`,
              `Paid: ${formatINR(tPaid)}`,
              `*Total Payable: ${formatINR(tTotalPayable)}*`,
              `Thank you!`,
            ].join('\n');

            const digits = (customer.phone || '').replace(/\D/g, '');
            const waPhone =
              digits.length === 10 ? `91${digits}` : digits.length > 10 ? digits : '';
            const waUrl = waPhone
              ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
              : `https://wa.me/?text=${encodeURIComponent(msg)}`;
            window.open(waUrl, '_blank', 'noopener,noreferrer');
          };

          return (
            <div className="space-y-3">
              {/* Month Switcher */}
              <div className="bg-white rounded-2xl border border-slate-200/80 px-3 py-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    shiftBillMonth(-1);
                    setSalesPdfPreview(null);
                  }}
                  className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex flex-col items-center gap-1">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    Monthly Bill (1st – {lastDay})
                  </p>
                  <MonthPicker
                    value={billMonth}
                    onChange={(m) => {
                      setBillMonth(m);
                      setSalesPdfPreview(null);
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    shiftBillMonth(1);
                    setSalesPdfPreview(null);
                  }}
                  className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* 2-Column Merged Bill Card */}
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm">
                <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between">
                  <span className="text-[12px] font-bold text-[#15803D] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    Merged Bill Summary
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    With Carry-Forward & GST
                  </span>
                </div>

                <div className="grid grid-cols-2 divide-x divide-slate-100">
                  {/* Column 1: Previous Balance */}
                  <div className="p-3.5 space-y-1.5">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                      1. Previous Balance
                    </p>
                    <div className="flex justify-between text-[12px] text-slate-600">
                      <span>Billed:</span>
                      <span className="font-semibold">{formatINR(prevBilled)}</span>
                    </div>
                    <div className="flex justify-between text-[12px] text-emerald-700">
                      <span>Paid:</span>
                      <span className="font-semibold">-{formatINR(prevPaid)}</span>
                    </div>
                    <div className="pt-1.5 border-t border-slate-100 flex justify-between text-[13px] font-bold">
                      <span className="text-slate-700">Remaining:</span>
                      <span
                        className={
                          prevRemaining > 0 ? 'text-rose-600' : 'text-emerald-700'
                        }
                      >
                        {formatINR(prevRemaining)}
                      </span>
                    </div>
                  </div>

                  {/* Column 2: This Month Bill */}
                  <div className="p-3.5 space-y-1.5">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                      2. This Month Bill
                    </p>
                    <div className="flex justify-between text-[12px] text-slate-600">
                      <span>Deliveries:</span>
                      <span className="font-semibold">{monthDelivered.length}</span>
                    </div>
                    <div className="flex justify-between text-[12px] text-slate-600">
                      <span>Taxable:</span>
                      <span className="font-semibold">{formatINR(monthTaxable)}</span>
                    </div>
                    <div className="flex justify-between text-[12px] text-slate-600">
                      <span>GST Amt:</span>
                      <span className="font-semibold">{formatINR(monthGst)}</span>
                    </div>
                    <div className="pt-1.5 border-t border-slate-100 flex justify-between text-[13px] font-bold text-slate-900">
                      <span>Month Bill:</span>
                      <span>{formatINR(monthTotal)}</span>
                    </div>
                  </div>
                </div>

                {/* Total Sum Below */}
                <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
                  <div>
                    <p className="text-[10.5px] uppercase tracking-wider text-slate-300 font-semibold">
                      Total Sum Payable
                    </p>
                    <p className="text-[11px] text-slate-300">
                      Prev ({formatINR(prevRemaining)}) + Month ({formatINR(monthTotal)})
                      {(selectedMonthData?.allocatedPaid ?? monthPaid) > 0
                        ? ` - FIFO Paid (${formatINR(selectedMonthData?.allocatedPaid ?? monthPaid)})`
                        : ''}
                    </p>
                  </div>
                  <p className="text-[18px] font-extrabold text-emerald-300">
                    {formatINR(selectedMonthData?.closingDue ?? totalSumPayable)}
                  </p>
                </div>
              </div>

              {/* Month-wise Bill & Payment Status (FIFO Allocation) */}
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-100">
                  <p className="text-[12.5px] font-bold text-slate-800">
                    Month-wise Payment Status ({monthlyLedger.months.length} months)
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Payments settle the oldest unpaid month first; remaining due carries forward.
                  </p>
                </div>

                {monthlyLedger.months.length === 0 ? (
                  <p className="p-5 text-center text-[13px] text-slate-400">
                    No monthly bills generated yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {monthlyLedger.months.map((m) => (
                      <div
                        key={m.monthISO}
                        onClick={() => setBillMonth(m.monthISO)}
                        className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                          m.monthISO === billMonth ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5 gap-2">
                          <span className="text-[13.5px] font-bold text-slate-900">
                            {m.monthLabel}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                                m.status === 'Paid'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : m.status === 'Partial'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {m.status}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDownloadMergedBill(m.monthISO);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[#15803D] text-[10.5px] font-bold cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              <span>PDF</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSendWhatsAppBill(m.monthISO);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#15803D] text-white text-[10.5px] font-bold cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>Send</span>
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-[11px]">
                          <div>
                            <p className="text-slate-400">Bill</p>
                            <p className="font-bold text-slate-800">{formatINR(m.billed)}</p>
                          </div>
                          <div>
                            <p className="text-slate-400">Carry-Fwd</p>
                            <p className="font-semibold text-slate-600">{formatINR(m.openingDue)}</p>
                          </div>
                          <div>
                            <p className="text-slate-400">Paid (FIFO)</p>
                            <p className="font-bold text-emerald-700">{formatINR(m.allocatedPaid)}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-slate-400">Due</p>
                            <p
                              className={`font-bold ${
                                m.closingDue > 0 ? 'text-rose-600' : 'text-emerald-700'
                              }`}
                            >
                              {formatINR(m.closingDue)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {pdfNotice && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[12px] font-semibold text-emerald-700">
                  {pdfNotice}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadMergedBill(billMonth)}
                  className="py-3 px-2 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white text-[12px] font-bold flex items-center justify-center gap-1 shadow-sm cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>Generate Bill</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSendWhatsAppBill(billMonth)}
                  className="py-3 px-2 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-[12px] font-bold flex items-center justify-center gap-1 shadow-sm cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>Send WA</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPayAmount(customer.dueAmount > 0 ? String(customer.dueAmount) : '');
                    setShowPayModal(true);
                  }}
                  className="py-3 px-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-[12px] font-bold flex items-center justify-center gap-1 shadow-sm cursor-pointer"
                >
                  <IndianRupee className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>+ Pay</span>
                </button>
              </div>

              {salesPdfPreview && (
                <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-slate-900 truncate">
                        Monthly Sales Bill Ready
                      </p>
                      <p className="text-[11.5px] text-slate-400 truncate">
                        {salesPdfPreview.filename}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!Capacitor.isNativePlatform() && (
                        <a
                          href={salesPdfPreview.blobUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                          title="Open PDF in new tab"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={salesPdfPreview.download}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-emerald-700 text-white text-[13px] font-semibold cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{Capacitor.isNativePlatform() ? 'Share / Save' : 'Download'}</span>
                      </button>
                    </div>
                  </div>
                  <PdfCanvasPreview blobUrl={salesPdfPreview.blobUrl} />
                </div>
              )}

              {/* Simple Chronological Ledger */}
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
                  <p className="text-[12.5px] font-bold text-slate-800">
                    Customer Ledger ({ledgerWithBal.length} entries)
                  </p>
                  <span className="text-[11px] text-slate-400">Newest first</span>
                </div>

                {ledgerWithBal.length === 0 ? (
                  <p className="p-6 text-center text-[13px] text-slate-400">
                    No ledger entries yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {ledgerWithBal.map((row) => (
                      <div
                        key={row.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-slate-800 truncate">
                            {row.particulars}
                          </p>
                          <p className="text-[11px] text-slate-400">{row.date}</p>
                        </div>
                        <div className="text-right shrink-0">
                          {row.debit > 0 ? (
                            <p className="text-[13px] font-bold text-rose-600">
                              +{formatINR(row.debit)}
                            </p>
                          ) : (
                            <p className="text-[13px] font-bold text-emerald-600">
                              -{formatINR(row.credit)}
                            </p>
                          )}
                          <p className="text-[10.5px] text-slate-500 font-medium">
                            Bal: {formatINR(row.balance)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Tab 2: Deliveries History */}
        {activeSubTab === 'deliveries' && (
          <div className="space-y-2.5">
            {custOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
                <Truck className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="text-[13.5px] text-slate-400">No deliveries recorded yet.</p>
              </div>
            ) : (
              custOrders.map((o) => (
                <div
                  key={o.id}
                  className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-[14px] font-bold text-slate-800">
                      {o.productName} ({o.productUnit}) × {o.quantity}
                    </p>
                    <p className="text-[12px] text-slate-400 mt-0.5">
                      {o.date} • {o.schedule} • {o.agentName}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[14px] font-bold text-slate-900">
                      {formatINR(o.unitPrice * o.quantity)}
                    </p>
                    <span
                      className={`inline-block mt-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        o.status === 'Delivered'
                          ? 'bg-emerald-50 text-emerald-700'
                          : o.status === 'Pending'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {o.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 2: Payments History */}
        {activeSubTab === 'payments' && (
          <div className="space-y-2.5">
            {custPayments.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
                <Wallet className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="text-[13.5px] text-slate-400">No payments recorded yet.</p>
              </div>
            ) : (
              custPayments.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-[14px] font-bold text-slate-800">{p.mode} Payment</p>
                    <p className="text-[12px] text-slate-400 mt-0.5">
                      {p.date} {p.note ? `• ${p.note}` : ''}
                    </p>
                  </div>
                  <span className="text-[15.5px] font-extrabold text-emerald-600">
                    +{formatINR(p.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Edit Profile & Subscription */}
        {activeSubTab === 'edit' && (
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3"
          >
            {savedNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[12.5px] font-semibold text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Customer profile updated.</span>
              </div>
            )}
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Name *
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Mobile Number *
              </label>
              <input
                type="tel"
                required
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[12px] font-semibold text-slate-500">
                  Place
                </label>
                <button
                  type="button"
                  onClick={() => setShowEditNewPlace((s) => !s)}
                  className="text-[11.5px] font-bold text-[#15803D] cursor-pointer"
                >
                  {showEditNewPlace ? 'Cancel' : '+ Add New Place'}
                </button>
              </div>
              {showEditNewPlace ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editNewPlaceInput}
                    onChange={(e) => setEditNewPlaceInput(e.target.value)}
                    placeholder="Enter new place name"
                    className="flex-1 border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = editNewPlaceInput.trim();
                      if (!clean) return;
                      addPlace(clean);
                      setEditPlace(clean);
                      setEditNewPlaceInput('');
                      setShowEditNewPlace(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#15803D] text-white text-[13px] font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select
                  value={editPlace}
                  onChange={(e) => setEditPlace(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px] bg-white"
                >
                  {(places && places.length > 0
                    ? places
                    : ['Bhadrachalam', 'Sarapaka']
                  ).map((pl) => (
                    <option key={pl} value={pl}>
                      {pl}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Address (Optional)
              </label>
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
              />
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-700">
                <PauseCircle className="w-4 h-4 text-amber-500" />
                Vacation / Pause
              </span>
              <button
                type="button"
                onClick={() =>
                  updateCustomer({ ...customer, isOnVacation: !customer.isOnVacation })
                }
                className={`px-3 py-1 rounded-full text-[12px] font-semibold cursor-pointer ${
                  customer.isOnVacation
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {customer.isOnVacation ? 'Paused' : 'Active'}
              </button>
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14.5px] font-semibold cursor-pointer"
            >
              Save Profile
            </button>
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="w-full py-2.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[13.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Customer</span>
            </button>
          </form>
        )}
      </div>

      {/* Delete Customer Confirmation Modal */}
      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="space-y-1">
              <h3 className="text-[16px] font-bold text-slate-900">Delete Selling Customer?</h3>
              <p className="text-[13px] text-slate-500">
                Are you sure you want to delete <strong>{customer.name}</strong>? This will also
                remove their delivery orders and payment history.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="py-2.5 rounded-full border border-slate-200 text-slate-700 text-[13.5px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCustomer(customer.id);
                  navigate('/app/admin/customers');
                }}
                className="py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[13.5px] font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collect Payment Modal */}
      {showPayModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setShowPayModal(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Number(payAmount);
              if (!amt || amt <= 0) return;
              recordPayment(customer.id, amt, payMode, payNote.trim() || undefined);
              setShowPayModal(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[17px] font-bold text-slate-900">Collect Payment</h3>
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="number"
                min={1}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Amount (₹)"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[16px] font-bold"
              />
              <div className="grid grid-cols-3 gap-2">
                {(['UPI', 'Cash', 'Bank'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayMode(m)}
                    className={`py-2 rounded-xl text-[13px] font-semibold border cursor-pointer ${
                      payMode === m
                        ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Note (optional)"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[13.5px]"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold cursor-pointer"
              >
                Save Payment
              </button>
            </div>
          </form>
        </div>
      )}

      <SubscriptionModal
        isOpen={showSubModal}
        onClose={() => {
          setShowSubModal(false);
          setEditingSub(null);
          setIsNewSub(false);
        }}
        customers={customers}
        products={products}
        routes={routes}
        initialCustomer={customer}
        editingSubscription={editingSub}
        isNewSubscription={isNewSub}
        onSaveSubscriptions={(custId, subs, effectiveFrom) => {
          saveCustomerSubscriptions(custId, subs, effectiveFrom);
          setSaleNotice(`Subscription updated effective from ${effectiveFrom}.`);
          setTimeout(() => setSaleNotice(null), 3500);
        }}
      />

      <CustomSaleModal
        isOpen={showCustomSaleModal}
        onClose={() => setShowCustomSaleModal(false)}
        customer={customer}
        products={products}
        onAddSale={(params) => {
          addSpotOrder(params);
          setSaleNotice(
            `Custom sale added (${params.status === 'Delivered' ? 'Delivered immediately' : 'Added to route'}).`
          );
          setTimeout(() => setSaleNotice(null), 3500);
        }}
      />
    </div>
  );
};
