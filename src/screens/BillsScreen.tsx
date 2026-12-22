import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  IndianRupee,
  Plus,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Customer } from '../types';
import { formatINR, getCurrentMonthISO } from '../utils/format';
import { MonthPicker } from '../components/MonthPicker';
import { PaymentEntryModal } from '../components/PaymentEntryModal';

type BillFilter = 'all' | 'due' | 'paid' | 'payments' | 'payouts' | 'selling_auto' | 'purchase_auto';

export const BillsScreen: React.FC = () => {
  const {
    customers,
    purchasingCustomers,
    products,
    payments,
    farmerPayments,
    orders,
    generatedBills,
    baseMonthBill,
    recordPayment,
    recordFarmerPayment,
  } = useApp();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<BillFilter>('all');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO);
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [showAddPayModal, setShowAddPayModal] = useState(false);

  // Collect payment modal
  const [payingCustomer, setPayingCustomer] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'UPI' | 'Cash' | 'Bank'>('UPI');
  const [payNote, setPayNote] = useState('');

  const summary = useMemo(() => {
    const currentMonth = getCurrentMonthISO();
    const deliveredVal = orders
      .filter((o) => o.status === 'Delivered' && o.date.startsWith(selectedMonth))
      .reduce((s, o) => {
        const matchedProd = products.find((p) => p.id === o.productId);
        const gstRate = matchedProd?.gstRate ?? 0;
        const base = o.unitPrice * o.quantity;
        return s + +(base + base * (gstRate / 100)).toFixed(2);
      }, 0);
    const activeBase = selectedMonth === currentMonth ? baseMonthBill : 0;
    const billSoFar = activeBase + deliveredVal;
    const received = payments
      .filter((p) => p.date.startsWith(selectedMonth))
      .reduce((s, p) => s + p.amount, 0);
    const pending = Math.max(0, billSoFar - received);
    return { billSoFar, received, pending };
  }, [orders, payments, baseMonthBill, selectedMonth]);

  const monthPayments = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payments.filter((p) => {
      if (!p.date.startsWith(selectedMonth)) return false;
      if (q && !`${p.customerName} ${p.mode} ${p.note || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [payments, selectedMonth, query]);

  const monthFarmerPayments = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (farmerPayments || []).filter((p) => {
      if (!p.date.startsWith(selectedMonth)) return false;
      if (q && !`${p.farmerName} ${p.mode} ${p.note || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [farmerPayments, selectedMonth, query]);

  const monthSellingAutoBills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (generatedBills || []).filter((gb) => {
      if (gb.billType !== 'selling_monthly') return false;
      if (!gb.periodKey.startsWith(selectedMonth)) return false;
      if (q && !`${gb.entityName} ${gb.entityPhone || ''} ${gb.periodLabel}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [generatedBills, selectedMonth, query]);

  const monthPurchaseAutoBills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (generatedBills || []).filter((gb) => {
      if (gb.billType !== 'purchase_10day') return false;
      if (!gb.periodKey.startsWith(selectedMonth)) return false;
      if (
        q &&
        !`${gb.entityName} ${gb.entityCode || ''} ${gb.entityPhone || ''} ${gb.periodLabel}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [generatedBills, selectedMonth, query]);

  const filteredCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((c) => {
      if (filter === 'due' && c.dueAmount <= 0) return false;
      if (filter === 'paid' && c.dueAmount > 0) return false;
      if (q && !`${c.name} ${c.phone} ${c.place || ''} ${c.address}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [customers, filter, query]);

  const openPayModal = (c: Customer) => {
    setPayingCustomer(c);
    setPayAmount(c.dueAmount > 0 ? String(c.dueAmount) : '');
    setPayMode('UPI');
    setPayNote('');
  };

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingCustomer) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    recordPayment(payingCustomer.id, amt, payMode, payNote.trim() || undefined);
    setPayingCustomer(null);
  };

  return (
    <div className="bg-[#F4F8F5] min-h-full pb-24">
      <div className="sticky top-0 z-20 bg-[#F4F8F5]/95 backdrop-blur-sm px-4 pt-4 pb-2">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Bills</h1>
          <div className="flex items-center gap-1.5">
            <MonthPicker value={selectedMonth} onChange={setSelectedMonth} />
            <button
              type="button"
              onClick={() => setShowAddPayModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#15803D] text-white text-[12px] font-bold shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Pay</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSearch((s) => !s)}
              className="p-2 rounded-full text-slate-600 hover:bg-slate-200/60 cursor-pointer"
              aria-label="Search bills"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
        </div>

        {showSearch && (
          <div className="mb-3 relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search customer name or phone..."
              autoFocus
              className="w-full bg-white border border-slate-200 rounded-xl pl-3.5 pr-9 py-2 text-[13.5px] focus:outline-none focus:border-[#15803D]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: 'all', label: `All (${customers.length})` },
            { id: 'due', label: `Due (${customers.filter((c) => c.dueAmount > 0).length})` },
            { id: 'paid', label: 'Cleared' },
            { id: 'payments', label: `Received (${monthPayments.length})` },
            { id: 'payouts', label: `Paid Farmers (${monthFarmerPayments.length})` },
            { id: 'selling_auto', label: `Monthly Bills (${monthSellingAutoBills.length})` },
            { id: 'purchase_auto', label: `10-Day Pur. Bills (${monthPurchaseAutoBills.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id as BillFilter)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-semibold border transition-colors cursor-pointer ${filter === t.id
                  ? 'bg-white text-[#15803D] border-[#15803D] shadow-sm'
                  : 'bg-white/80 text-slate-500 border-slate-200/80'
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 space-y-3 mt-2">
        {/* Monthly Summary */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-slate-500">Monthly Bill so far</span>
            <span className="text-[11.5px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
              ● Live
            </span>
          </div>
          <p className="text-[24px] font-extrabold text-slate-900 mt-0.5">
            {formatINR(summary.billSoFar)}
          </p>
          <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-slate-100">
            <div>
              <p className="text-[11.5px] text-slate-500">Received</p>
              <p className="text-[15px] font-bold text-emerald-600">{formatINR(summary.received)}</p>
            </div>
            <div>
              <p className="text-[11.5px] text-slate-500">Pending</p>
              <p className="text-[15px] font-bold text-amber-600">{formatINR(summary.pending)}</p>
            </div>
          </div>
        </div>

        {/* Auto-Generated Bills Views */}
        {filter === 'selling_auto' ? (
          monthSellingAutoBills.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-[14px] font-semibold text-slate-600">
                No auto-generated monthly bills for {selectedMonth}
              </p>
              <p className="text-[12.5px] text-slate-400 mt-1">
                Selling bills generate automatically at midnight on the 1st of the next month (1st to last date).
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {monthSellingAutoBills.map((gb) => (
                <button
                  key={gb.id}
                  type="button"
                  onClick={() => navigate(`/app/admin/customers/${gb.entityId}`)}
                  className="w-full text-left bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex items-center justify-between gap-2 hover:border-[#15803D] cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-slate-800 truncate">{gb.entityName}</p>
                    <p className="text-[12px] text-slate-500 mt-0.5">
                      {gb.periodLabel} • {gb.itemCount} deliveries ({gb.totalQty} units)
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[15px] font-extrabold text-[#15803D]">
                      {formatINR(gb.totalAmount)}
                    </p>
                    <p className="text-[10.5px] text-slate-400">Auto-generated</p>
                  </div>
                </button>
              ))}
            </div>
          )
        ) : filter === 'purchase_auto' ? (
          monthPurchaseAutoBills.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-[14px] font-semibold text-slate-600">
                No auto-generated 10-day purchase bills for {selectedMonth}
              </p>
              <p className="text-[12.5px] text-slate-400 mt-1">
                Purchase bills generate automatically at midnight after each cycle (1–10, 11–20, 21–End).
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {monthPurchaseAutoBills.map((gb) => (
                <button
                  key={gb.id}
                  type="button"
                  onClick={() => {
                    if (!gb.entityId.startsWith('name:')) {
                      navigate(`/app/admin/purchasing-customers/${gb.entityId}`);
                    }
                  }}
                  className="w-full text-left bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex items-center justify-between gap-2 hover:border-[#15803D] cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-slate-800 truncate">
                      {gb.entityCode ? `#${gb.entityCode} ` : ''}
                      {gb.entityName}
                    </p>
                    <p className="text-[12px] text-slate-500 mt-0.5">
                      {gb.periodLabel} • {gb.itemCount} entries ({gb.totalQty.toFixed(1)} L)
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[15px] font-extrabold text-amber-700">
                      {formatINR(gb.totalAmount)}
                    </p>
                    <p className="text-[10.5px] text-slate-400">Auto-generated</p>
                  </div>
                </button>
              ))}
            </div>
          )
        ) : filter === 'payouts' ? (
          monthFarmerPayments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
              <Wallet className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-[14px] font-semibold text-slate-600">
                No farmer payouts recorded in {selectedMonth}
              </p>
              <p className="text-[12.5px] text-slate-400 mt-1">
                Tap + Pay above to record a payout to any purchasing customer.
              </p>
            </div>
          ) : (
            monthFarmerPayments.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between"
              >
                <div>
                  <p className="text-[15px] font-bold text-slate-800">{p.farmerName}</p>
                  <p className="text-[12px] text-slate-400 mt-0.5">
                    {p.date} • {p.mode} {p.note ? `• ${p.note}` : ''}
                  </p>
                </div>
                <span className="text-[16px] font-extrabold text-amber-600">
                  -{formatINR(p.amount)}
                </span>
              </div>
            ))
          )
        ) : filter === 'payments' ? (
          monthPayments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
              <Wallet className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-[14px] font-semibold text-slate-600">
                No payments recorded in {selectedMonth}
              </p>
              <p className="text-[12.5px] text-slate-400 mt-1">
                Tap Collect on any customer bill to record a payment.
              </p>
            </div>
          ) : (
            monthPayments.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between"
              >
                <div>
                  <p className="text-[15px] font-bold text-slate-800">{p.customerName}</p>
                  <p className="text-[12px] text-slate-400 mt-0.5">
                    {p.date} • {p.mode} {p.note ? `• ${p.note}` : ''}
                  </p>
                </div>
                <span className="text-[16px] font-extrabold text-emerald-600">
                  +{formatINR(p.amount)}
                </span>
              </div>
            ))
          )
        ) : (
          <>
            {filteredCustomers.slice(0, visibleLimit).map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3 shadow-[0_1px_3px_rgba(15,23,42,0.02)]"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-slate-900 truncate">{c.name}</p>
                  <p className="text-[12px] text-slate-400 mt-0.5 truncate">{c.phone}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    {c.dueAmount > 0 ? (
                      <span className="text-[12.5px] font-bold text-rose-600">
                        Due: {formatINR(c.dueAmount)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Cleared
                      </span>
                    )}
                    {c.advanceAmount > 0 && (
                      <span className="text-[11.5px] font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
                        Adv: {formatINR(c.advanceAmount)}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openPayModal(c)}
                  className="shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#ECFDF5] text-[#15803D] text-[13px] font-semibold hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  <IndianRupee className="w-3.5 h-3.5" />
                  <span>Collect</span>
                </button>
              </div>
            ))}
            {filteredCustomers.length > visibleLimit && (
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + 60)}
                className="w-full py-2.5 rounded-xl bg-white border border-slate-200 text-[13px] font-semibold text-[#15803D] hover:bg-emerald-50 cursor-pointer"
              >
                Load More ({filteredCustomers.length - visibleLimit} remaining)
              </button>
            )}
          </>
        )}
      </div>

      {/* Record Payment Modal */}
      {payingCustomer && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setPayingCustomer(null)}
        >
          <form
            onSubmit={handleSavePayment}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-[17px] font-bold text-slate-900">Collect Payment</h3>
                <p className="text-[12.5px] text-slate-500">
                  {payingCustomer.name} • Due {formatINR(payingCustomer.dueAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingCustomer(null)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 mt-3">
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[16px] font-bold text-slate-900 focus:outline-none focus:border-[#15803D]"
                  placeholder="Enter amount"
                />
                {Number(payAmount) > 0 && (
                  <p className="text-[11.5px] font-semibold mt-1">
                    {Number(payAmount) > payingCustomer.dueAmount ? (
                      <span className="text-emerald-600">
                        {formatINR(Number(payAmount) - payingCustomer.dueAmount)} will be credited as Advance
                      </span>
                    ) : (
                      <span className="text-slate-500">
                        Remaining Due: {formatINR(payingCustomer.dueAmount - Number(payAmount))}
                      </span>
                    )}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                  Payment Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['UPI', 'Cash', 'Bank'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMode(m)}
                      className={`py-2 rounded-xl text-[13px] font-semibold border cursor-pointer ${payMode === m
                          ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                          : 'border-slate-200 text-slate-600'
                        }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="e.g. GPay ref or partial payment"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[13.5px] focus:outline-none focus:border-[#15803D]"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                Save Payment
              </button>
            </div>
          </form>
        </div>
      )}

      <PaymentEntryModal
        isOpen={showAddPayModal}
        onClose={() => setShowAddPayModal(false)}
        customers={customers}
        purchasingCustomers={purchasingCustomers}
        initialDirection={filter === 'payouts' ? 'farmer' : 'customer'}
        onSaveCustomerPayment={recordPayment}
        onSaveFarmerPayment={recordFarmerPayment}
      />
    </div>
  );
};
