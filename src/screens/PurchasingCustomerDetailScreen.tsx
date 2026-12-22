import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Droplets,
  ExternalLink,
  FileText,
  IndianRupee,
  MapPin,
  Phone,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { formatINR, formatMonthLabel, getCurrentMonthISO, pad2 } from '../utils/format';
import { computeMonthlyLedger } from '../utils/ledger';
import { MonthPicker } from '../components/MonthPicker';
import { PdfCanvasPreview } from '../components/PdfCanvasPreview';
import { GeneratedPdfResult, generateFarmer10DayBillPDF } from '../utils/reportGenerator';

export const PurchasingCustomerDetailScreen: React.FC = () => {
  const { farmerId } = useParams<{ farmerId: string }>();
  const navigate = useNavigate();
  const {
    profile,
    purchasingCustomers,
    purchases,
    farmerPayments,
    places,
    updatePurchasingCustomer,
    deletePurchasingCustomer,
    togglePurchasePaid,
    recordFarmerPayment,
    addPlace,
  } = useApp();

  const farmer = purchasingCustomers.find((pc) => pc.id === farmerId);

  const [subTab, setSubTab] = useState<'history' | 'ledger' | 'edit'>('history');
  const [billMonth, setBillMonth] = useState(getCurrentMonthISO());
  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'UPI' | 'Cash' | 'Bank'>('UPI');
  const [payNote, setPayNote] = useState('');
  const [editFarmerCode, setEditFarmerCode] = useState(farmer?.farmerCode || '');
  const [editName, setEditName] = useState(farmer?.name || '');
  const [editPhone, setEditPhone] = useState(farmer?.phone || '');
  const [editPlace, setEditPlace] = useState(farmer?.place || places?.[0] || 'Bhadrachalam');
  const [showEditNewPlace, setShowEditNewPlace] = useState(false);
  const [editNewPlaceInput, setEditNewPlaceInput] = useState('');
  const [editAddress, setEditAddress] = useState(farmer?.address || '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [editError, setEditError] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showLedgerDropdown, setShowLedgerDropdown] = useState(false);
  const [cycleMonth, setCycleMonth] = useState(getCurrentMonthISO);
  const [cycleSlot, setCycleSlot] = useState<'1-10' | '11-20' | '21-end'>('1-10');
  const [cyclePdfPreview, setCyclePdfPreview] = useState<GeneratedPdfResult | null>(null);

  useEffect(() => {
    return () => {
      if (cyclePdfPreview?.blobUrl) URL.revokeObjectURL(cyclePdfPreview.blobUrl);
    };
  }, [cyclePdfPreview]);

  useEffect(() => {
    if (!farmer) return;
    setEditFarmerCode(farmer.farmerCode || '');
    setEditName(farmer.name || '');
    setEditPhone(farmer.phone || '');
    setEditPlace(farmer.place || places?.[0] || 'Bhadrachalam');
    setEditAddress(farmer.address || '');
  }, [farmer]);

  if (!farmer) {
    return (
      <div className="bg-[#F4F8F5] min-h-full p-4">
        <button
          type="button"
          onClick={() => navigate('/app/admin/purchasing-customers')}
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#15803D] cursor-pointer mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Purchasing Customers</span>
        </button>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
          <p className="text-[15px] font-bold text-slate-800">Purchasing customer not found</p>
        </div>
      </div>
    );
  }

  const farmerPurchases = purchases
    .filter(
      (p) =>
        p.farmerId === farmer.id ||
        p.farmerName.toLowerCase() === farmer.name.toLowerCase()
    )
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const thisFarmerPayments = (farmerPayments || []).filter(
    (p) => p.farmerId === farmer.id
  );
  const legacyPaidEntries = farmerPurchases
    .filter((p) => p.paymentStatus === 'Paid')
    .map((p) => ({
      id: `legacy-${p.id}`,
      date: p.date,
      amount: p.totalAmount,
      label: `Paid for ${p.milkType} (${p.quantityLitres} L)`,
    }));
  const allFarmerPayments = [
    ...thisFarmerPayments.map((p) => ({
      id: p.id,
      date: p.date,
      amount: p.amount,
      label: `Payment (${p.mode})${p.note ? ` • ${p.note}` : ''}`,
    })),
    ...legacyPaidEntries,
  ];

  const monthlyLedger = computeMonthlyLedger(
    farmerPurchases.map((p) => ({ date: p.date, amount: p.totalAmount })),
    allFarmerPayments.map((p) => ({ date: p.date, amount: p.amount }))
  );

  const lifetimePurchase = monthlyLedger.totalBilled;
  const totalPaid = monthlyLedger.totalPaid;
  const pendingPayable = monthlyLedger.totalDue;
  const totalLitres = farmerPurchases.reduce((s, p) => s + p.quantityLitres, 0);
  const avgRate = totalLitres > 0 ? Math.round(lifetimePurchase / totalLitres) : 0;

  const milkBreakdown = new Map<string, { litres: number; amount: number; count: number }>();
  farmerPurchases.forEach((p) => {
    const cur = milkBreakdown.get(p.milkType) || { litres: 0, amount: 0, count: 0 };
    cur.litres += p.quantityLitres;
    cur.amount += p.totalAmount;
    cur.count += 1;
    milkBreakdown.set(p.milkType, cur);
  });

  return (
    <div className="bg-[#F4F8F5] min-h-full pb-24">
      {/* Top Hero */}
      <div className="bg-gradient-to-br from-[#14532D] via-[#166534] to-[#15803D] px-4 pt-4 pb-5 rounded-b-[26px] text-white shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={() => navigate('/app/admin/purchasing-customers')}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-100 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Purchasing Customers</span>
          </button>
          <button
            type="button"
            onClick={() => updatePurchasingCustomer({ ...farmer, active: !farmer.active })}
            className={`px-3 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer ${
              farmer.active
                ? 'bg-white/15 text-emerald-100 border border-white/20'
                : 'bg-rose-400/20 text-rose-100 border border-rose-300/40'
            }`}
          >
            {farmer.active ? 'Active' : 'Inactive'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <h1 className="text-[21px] font-extrabold tracking-tight">{farmer.name}</h1>
          {farmer.farmerCode && (
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[12px] font-bold text-white">
              ID #{farmer.farmerCode}
            </span>
          )}
        </div>
        {farmer.place && (
          <p className="text-[12.5px] font-semibold text-emerald-200 flex items-center gap-1 mt-0.5">
            <MapPin className="w-3.5 h-3.5" />
            <span>{farmer.place}</span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-emerald-100/90 mt-1">
          <span className="inline-flex items-center gap-1">
            <Phone className="w-3.5 h-3.5" />
            {farmer.phone || 'No mobile'}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            {farmer.address || 'No address'}
          </span>
        </div>
      </div>

      <div className="px-4 space-y-4 mt-4">
        {/* Financial & Lifetime Procurement Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl border border-amber-200/80 p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
              Pending to Pay
            </p>
            <p className="text-[20px] font-extrabold text-amber-600 mt-1">
              {formatINR(pendingPayable)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Paid: <span className="font-semibold text-emerald-700">{formatINR(totalPaid)}</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setPayAmount(pendingPayable > 0 ? String(pendingPayable) : '');
                setShowPayModal(true);
              }}
              className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-bold text-[#15803D] cursor-pointer"
            >
              <IndianRupee className="w-3 h-3" />
              <span>Pay Farmer</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-emerald-200/80 p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
              Lifetime Purchase
            </p>
            <p className="text-[20px] font-extrabold text-[#15803D] mt-1">
              {formatINR(lifetimePurchase)}
            </p>
            <p className="text-[11.5px] text-slate-500 mt-1.5">
              {totalLitres.toFixed(1)} L • Avg ₹{avgRate}/L
            </p>
          </div>
        </div>

        {/* Milk Type Breakdown */}
        {milkBreakdown.size > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2">
            <p className="text-[12px] font-bold uppercase tracking-wider text-slate-400">
              Procurement Breakdown
            </p>
            {Array.from(milkBreakdown.entries()).map(([type, stats]) => (
              <div key={type} className="flex items-center justify-between text-[13.5px]">
                <span className="font-semibold text-slate-800">
                  {type} ({stats.count} entries)
                </span>
                <span className="font-bold text-[#15803D]">
                  {stats.litres.toFixed(1)} L • {formatINR(stats.amount)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Sub-Tabs */}
        <div className="bg-emerald-100/70 p-1 rounded-full grid grid-cols-3">
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`py-2 rounded-full text-[12.5px] font-semibold cursor-pointer ${
              subTab === 'history' ? 'bg-white text-[#15803D] shadow-sm' : 'text-emerald-900/70'
            }`}
          >
            Purchases ({farmerPurchases.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ledger')}
            className={`py-2 rounded-full text-[12.5px] font-semibold cursor-pointer ${
              subTab === 'ledger' ? 'bg-white text-[#15803D] shadow-sm' : 'text-emerald-900/70'
            }`}
          >
            Ledger & Bill
          </button>
          <button
            type="button"
            onClick={() => setSubTab('edit')}
            className={`py-2 rounded-full text-[12.5px] font-semibold cursor-pointer ${
              subTab === 'edit' ? 'bg-white text-[#15803D] shadow-sm' : 'text-emerald-900/70'
            }`}
          >
            Edit Profile
          </button>
        </div>

        {/* Ledger & Merged Payout Bill */}
        {subTab === 'ledger' && (() => {
          const [by, bm] = billMonth.split('-').map(Number);
          const monthStart = `${billMonth}-01`;
          const lastDay = new Date(by, bm, 0).getDate();
          const monthEnd = `${billMonth}-${pad2(lastDay)}`;

          const shiftBillMonth = (delta: number) => {
            const d = new Date(by, bm - 1 + delta, 1);
            setBillMonth(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`);
          };

          const selectedMonthData = monthlyLedger.months.find((m) => m.monthISO === billMonth);

          const prevPurchases = farmerPurchases.filter((p) => p.date < monthStart);
          const prevTotal = prevPurchases.reduce((s, p) => s + p.totalAmount, 0);
          const prevRemaining = selectedMonthData
            ? selectedMonthData.openingDue
            : +(prevTotal - allFarmerPayments.filter((p) => p.date < monthStart).reduce((s, p) => s + p.amount, 0)).toFixed(2);
          const prevPaid = +(prevTotal - prevRemaining).toFixed(2);

          const monthPurchases = farmerPurchases.filter(
            (p) => p.date >= monthStart && p.date <= monthEnd
          );
          const monthLitres = monthPurchases.reduce((s, p) => s + p.quantityLitres, 0);
          const monthTotal = monthPurchases.reduce((s, p) => s + p.totalAmount, 0);
          const monthPaid = selectedMonthData?.allocatedPaid ?? 0;
          const monthPending = selectedMonthData?.remainingDue ?? monthTotal;

          const totalSumPayable = selectedMonthData?.closingDue ?? (prevRemaining + monthPending);

          // Chronological ledger combining purchases (+) and all payments (-)
          type FarmerLedgerRow = {
            id: string;
            date: string;
            particulars: string;
            amountPlus: number;
            paidMinus: number;
          };
          const rawLedger: FarmerLedgerRow[] = [
            ...farmerPurchases.map((fp) => ({
              id: `pur-${fp.id}`,
              date: fp.date,
              particulars: `${fp.milkType} • ${fp.quantityLitres} L @ ₹${fp.ratePerLitre}/L`,
              amountPlus: fp.totalAmount,
              paidMinus: 0,
            })),
            ...allFarmerPayments.map((pay) => ({
              id: `pay-${pay.id}`,
              date: pay.date,
              particulars: pay.label,
              amountPlus: 0,
              paidMinus: pay.amount,
            })),
          ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

          let running = 0;
          const ledgerNewestFirst = rawLedger
            .map((r) => {
              running = +(running + r.amountPlus - r.paidMinus).toFixed(2);
              return { ...r, balance: running };
            })
            .reverse();

          const [cy, cm] = cycleMonth.split('-').map(Number);
          const cycleMonthLastDay = new Date(cy, cm, 0).getDate();
          const cycleStart =
            cycleSlot === '1-10'
              ? `${cycleMonth}-01`
              : cycleSlot === '11-20'
              ? `${cycleMonth}-11`
              : `${cycleMonth}-21`;
          const cycleEnd =
            cycleSlot === '1-10'
              ? `${cycleMonth}-10`
              : cycleSlot === '11-20'
              ? `${cycleMonth}-20`
              : `${cycleMonth}-${pad2(cycleMonthLastDay)}`;
          const cycleRangeLabel =
            cycleSlot === '1-10'
              ? '1st – 10th'
              : cycleSlot === '11-20'
              ? '11th – 20th'
              : `21st – ${cycleMonthLastDay}${cycleMonthLastDay === 31 ? 'st' : 'th'}`;
          const cyclePeriodLabel = `${formatMonthLabel(cycleMonth)} (${cycleRangeLabel})`;

          const cyclePurchases = farmerPurchases.filter(
            (p) => p.date >= cycleStart && p.date <= cycleEnd
          );
          const cycleLitres = cyclePurchases.reduce((s, p) => s + p.quantityLitres, 0);
          const cycleAmount = cyclePurchases.reduce((s, p) => s + p.totalAmount, 0);
          const cyclePaid = allFarmerPayments
            .filter((p) => p.date >= cycleStart && p.date <= cycleEnd)
            .reduce((s, p) => s + p.amount, 0);
          const cycleNetPayable = Math.max(0, +(cycleAmount - cyclePaid).toFixed(2));

          const handleGenerate10DayBill = async () => {
            const res = await generateFarmer10DayBillPDF({
              profile,
              farmer,
              startDate: cycleStart,
              endDate: cycleEnd,
              periodLabel: cyclePeriodLabel,
              purchases: cyclePurchases,
              paidInPeriod: cyclePaid,
            });
            setCyclePdfPreview(res);
          };

          const handleSend10DayWhatsApp = () => {
            const msg = [
              `*${profile.farmName || 'Bijjam Farms'} — 10-Day Purchase Bill*`,
              `Farmer: *${farmer.farmerCode ? `#${farmer.farmerCode} ` : ''}${farmer.name}*`,
              `Period: *${cyclePeriodLabel}* (${cycleStart} to ${cycleEnd})`,
              `Entries: ${cyclePurchases.length} • Milk: ${cycleLitres.toFixed(1)} L`,
              `Total Purchase: ${formatINR(cycleAmount)}`,
              `Paid in Period: ${formatINR(cyclePaid)}`,
              `*Net Payable: ${formatINR(cycleNetPayable)}*`,
              `Thank you!`,
            ].join('\n');
            const digits = (farmer.phone || '').replace(/\D/g, '');
            const waPhone =
              digits.length === 10 ? `91${digits}` : digits.length > 10 ? digits : '';
            const waUrl = waPhone
              ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
              : `https://wa.me/?text=${encodeURIComponent(msg)}`;
            window.open(waUrl, '_blank', 'noopener,noreferrer');
          };

          return (
            <div className="space-y-3">
              {/* Collapsible Dropdown: Merged Farmer Bill & Chronological Ledger */}
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm">
                <button
                  type="button"
                  onClick={() => setShowLedgerDropdown((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-50 cursor-pointer"
                >
                  <div>
                    <p className="text-[13.5px] font-bold text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#15803D]" />
                      <span>Merged Farmer Bill &amp; Ledger</span>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Carry-forward + current ({formatINR(totalSumPayable)}) • {ledgerNewestFirst.length} entries
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 transition-transform ${
                      showLedgerDropdown ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showLedgerDropdown && (
                  <div className="p-3 pt-1 space-y-3 border-t border-slate-100 bg-[#F4F8F5]/60">
                    {/* Month Switcher */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 px-3 py-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => shiftBillMonth(-1)}
                        className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <div className="text-center">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Merged Payout Period
                        </p>
                        <p className="text-[14.5px] font-bold text-slate-900">
                          {formatMonthLabel(billMonth)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => shiftBillMonth(1)}
                        className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    {/* 2-Column Merged Payout Card */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm">
                      <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between">
                        <span className="text-[12px] font-bold text-[#15803D] flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5" />
                          Merged Farmer Bill
                        </span>
                        <span className="text-[11px] font-semibold text-emerald-700">
                          Carry-Forward + Current
                        </span>
                      </div>

                      <div className="grid grid-cols-2 divide-x divide-slate-100">
                        <div className="p-3.5 space-y-1.5">
                          <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                            1. Previous Balance
                          </p>
                          <div className="flex justify-between text-[12px] text-slate-600">
                            <span>Purchased:</span>
                            <span className="font-semibold">{formatINR(prevTotal)}</span>
                          </div>
                          <div className="flex justify-between text-[12px] text-emerald-700">
                            <span>Paid:</span>
                            <span className="font-semibold">-{formatINR(prevPaid)}</span>
                          </div>
                          <div className="pt-1.5 border-t border-slate-100 flex justify-between text-[13px] font-bold">
                            <span className="text-slate-700">Unpaid:</span>
                            <span
                              className={
                                prevRemaining > 0 ? 'text-amber-600' : 'text-emerald-700'
                              }
                            >
                              {formatINR(prevRemaining)}
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 space-y-1.5">
                          <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                            2. This Month
                          </p>
                          <div className="flex justify-between text-[12px] text-slate-600">
                            <span>Milk Qty:</span>
                            <span className="font-semibold">{monthLitres.toFixed(1)} L</span>
                          </div>
                          <div className="flex justify-between text-[12px] text-slate-600">
                            <span>Total:</span>
                            <span className="font-semibold">{formatINR(monthTotal)}</span>
                          </div>
                          <div className="flex justify-between text-[12px] text-emerald-700">
                            <span>Paid:</span>
                            <span className="font-semibold">-{formatINR(monthPaid)}</span>
                          </div>
                          <div className="pt-1.5 border-t border-slate-100 flex justify-between text-[13px] font-bold text-slate-900">
                            <span>Month Due:</span>
                            <span>{formatINR(monthPending)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
                        <div>
                          <p className="text-[10.5px] uppercase tracking-wider text-slate-300 font-semibold">
                            Total Sum Payable to Farmer
                          </p>
                          <p className="text-[11px] text-slate-300">
                            Prev ({formatINR(prevRemaining)}) + Month Due ({formatINR(monthPending)})
                          </p>
                        </div>
                        <p className="text-[18px] font-extrabold text-amber-300">
                          {formatINR(totalSumPayable)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setPayAmount(pendingPayable > 0 ? String(pendingPayable) : '');
                        setShowPayModal(true);
                      }}
                      className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-[13px] font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <IndianRupee className="w-4 h-4 text-amber-300" />
                      <span>+ Add Payout to {farmer.name}</span>
                    </button>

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
                          No monthly procurement bills yet.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {monthlyLedger.months.map((m) => (
                            <button
                              key={m.monthISO}
                              type="button"
                              onClick={() => setBillMonth(m.monthISO)}
                              className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                                m.monthISO === billMonth ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[13.5px] font-bold text-slate-900">
                                  {m.monthLabel}
                                </span>
                                <span
                                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                    m.status === 'Paid'
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : m.status === 'Partial'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  {m.status}
                                </span>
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
                                      m.closingDue > 0 ? 'text-amber-600' : 'text-emerald-700'
                                    }`}
                                  >
                                    {formatINR(m.closingDue)}
                                  </p>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Farmer Chronological Ledger */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
                        <p className="text-[12.5px] font-bold text-slate-800">
                          Farmer Ledger ({ledgerNewestFirst.length} entries)
                        </p>
                        <span className="text-[11px] text-slate-400">Newest first</span>
                      </div>

                      {ledgerNewestFirst.length === 0 ? (
                        <p className="p-6 text-center text-[13px] text-slate-400">
                          No ledger entries yet.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {ledgerNewestFirst.map((row) => (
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
                                {row.amountPlus > 0 ? (
                                  <p className="text-[13px] font-bold text-amber-600">
                                    +{formatINR(row.amountPlus)}
                                  </p>
                                ) : (
                                  <p className="text-[13px] font-bold text-emerald-600">
                                    -{formatINR(row.paidMinus)}
                                  </p>
                                )}
                                <p className="text-[10.5px] text-slate-500 font-medium">
                                  Due: {formatINR(row.balance)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 10-Day Bills Generator */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-bold text-slate-900">10-Day Purchase Bills</p>
                    <p className="text-[11.5px] text-slate-500">
                      Select month &amp; 10-day cycle to generate PDF bill
                    </p>
                  </div>
                  <MonthPicker
                    value={cycleMonth}
                    onChange={(m) => {
                      setCycleMonth(m);
                      setCyclePdfPreview(null);
                    }}
                  />
                </div>

                {/* 10-Day Cycle Selector */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: '1-10' as const, label: '1st – 10th' },
                    { id: '11-20' as const, label: '11th – 20th' },
                    {
                      id: '21-end' as const,
                      label: `21st – ${cycleMonthLastDay}${cycleMonthLastDay === 31 ? 'st' : 'th'}`,
                    },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCycleSlot(c.id);
                        setCyclePdfPreview(null);
                      }}
                      className={`py-2 px-2 rounded-xl text-[12.5px] font-bold border cursor-pointer transition-colors ${
                        cycleSlot === c.id
                          ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                {/* Cycle Summary */}
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-[10.5px] font-bold uppercase text-slate-400">Milk Qty</p>
                    <p className="text-[14px] font-extrabold text-slate-900 mt-0.5">
                      {cycleLitres.toFixed(1)} L
                    </p>
                    <p className="text-[10.5px] text-slate-500">{cyclePurchases.length} entries</p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold uppercase text-slate-400">Total Bill</p>
                    <p className="text-[14px] font-extrabold text-[#15803D] mt-0.5">
                      {formatINR(cycleAmount)}
                    </p>
                    <p className="text-[10.5px] text-emerald-700">Paid: {formatINR(cyclePaid)}</p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold uppercase text-slate-400">Net Payable</p>
                    <p className="text-[14px] font-extrabold text-amber-700 mt-0.5">
                      {formatINR(cycleNetPayable)}
                    </p>
                    <p className="text-[10.5px] text-slate-500">{cycleRangeLabel}</p>
                  </div>
                </div>

                {/* Generate & Share Actions */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleGenerate10DayBill()}
                    className="py-2.5 px-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>Generate Bill</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSend10DayWhatsApp}
                    className="py-2.5 px-3 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-4 h-4 shrink-0" />
                    <span>Share on WA</span>
                  </button>
                </div>
              </div>

              {/* Generated 10-Day PDF Preview & Download/Share */}
              {cyclePdfPreview && (
                <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-slate-900 truncate">
                        10-Day Bill Ready
                      </p>
                      <p className="text-[11.5px] text-slate-400 truncate">
                        {cyclePdfPreview.filename}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!Capacitor.isNativePlatform() && (
                        <a
                          href={cyclePdfPreview.blobUrl}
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
                        onClick={cyclePdfPreview.download}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-emerald-700 text-white text-[13px] font-semibold cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{Capacitor.isNativePlatform() ? 'Share / Save' : 'Download'}</span>
                      </button>
                    </div>
                  </div>
                  <PdfCanvasPreview blobUrl={cyclePdfPreview.blobUrl} />
                </div>
              )}
            </div>
          );
        })()}

        {/* Purchase History */}
        {subTab === 'history' && (
          <div className="space-y-2.5">
            {farmerPurchases.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
                <Droplets className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="text-[13.5px] text-slate-400">
                  No milk purchases recorded from this farmer yet.
                </p>
              </div>
            ) : (
              farmerPurchases.map((fp) => (
                <div
                  key={fp.id}
                  className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-[14px] font-bold text-slate-800">
                      {fp.milkType} • {fp.quantityLitres} L @ ₹{fp.ratePerLitre}/L
                    </p>
                    <p className="text-[12px] text-slate-400 mt-0.5">
                      {fp.date} • {fp.schedule}
                      {fp.fatPercent !== undefined ? ` • ${fp.fatPercent}% Fat` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[14.5px] font-bold text-slate-900">
                      {formatINR(fp.totalAmount)}
                    </p>
                    <button
                      type="button"
                      onClick={() => togglePurchasePaid(fp.id)}
                      className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full cursor-pointer ${
                        fp.paymentStatus === 'Paid'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {fp.paymentStatus === 'Paid' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      <span>{fp.paymentStatus}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Edit Profile */}
        {subTab === 'edit' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setEditError('');
              if (!editName.trim() || !editPhone.trim()) return;
              const cleanCode = editFarmerCode.trim();
              if (cleanCode) {
                const dup = purchasingCustomers.find(
                  (x) => x.id !== farmer.id && x.farmerCode === cleanCode
                );
                if (dup) {
                  setEditError(`Unique Farmer ID #${cleanCode} is already assigned to ${dup.name}.`);
                  return;
                }
              }
              updatePurchasingCustomer({
                ...farmer,
                farmerCode: cleanCode || undefined,
                name: editName.trim(),
                phone: editPhone.trim(),
                place: editPlace || 'Bhadrachalam',
                address: editAddress.trim(),
              });
              setSavedNotice(true);
              setTimeout(() => setSavedNotice(false), 2500);
            }}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3"
          >
            {editError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[12.5px] font-semibold text-rose-700">
                {editError}
              </div>
            )}
            {savedNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[12.5px] font-semibold text-emerald-700">
                Purchasing customer profile updated.
              </div>
            )}
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Unique Farmer ID (Numeric)
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={editFarmerCode}
                onChange={(e) => setEditFarmerCode(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="e.g. 101"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px] font-semibold"
              />
            </div>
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
              <span>Delete Purchasing Customer</span>
            </button>
          </form>
        )}
      </div>

      {/* Delete Confirmation Modal */}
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
              <h3 className="text-[16px] font-bold text-slate-900">
                Delete Purchasing Customer?
              </h3>
              <p className="text-[13px] text-slate-500">
                Are you sure you want to delete <strong>{farmer.name}</strong>? Existing purchase
                records will stay in history, and this profile will be removed.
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
                  deletePurchasingCustomer(farmer.id);
                  navigate('/app/admin/purchasing-customers');
                }}
                className="py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[13.5px] font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pay Farmer Modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Number(payAmount);
              if (!amt || amt <= 0) return;
              recordFarmerPayment(farmer.id, amt, payMode, payNote.trim() || undefined);
              setPayAmount('');
              setPayNote('');
              setShowPayModal(false);
            }}
            className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 shadow-xl"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-[17px] font-bold text-slate-900">Record Farmer Payout</h3>
                <p className="text-[12px] text-slate-400">
                  {farmer.name} • Pending: {formatINR(pendingPayable)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Amount paid (₹)"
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
                Save Payout
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
