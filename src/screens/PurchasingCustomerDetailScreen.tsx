import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  FileText,
  MapPin,
  Phone,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { formatINR, formatMonthLabel, getCurrentMonthISO, pad2 } from '../utils/format';

export const PurchasingCustomerDetailScreen: React.FC = () => {
  const { farmerId } = useParams<{ farmerId: string }>();
  const navigate = useNavigate();
  const {
    purchasingCustomers,
    purchases,
    updatePurchasingCustomer,
    togglePurchasePaid,
  } = useApp();

  const farmer = purchasingCustomers.find((pc) => pc.id === farmerId);

  const [subTab, setSubTab] = useState<'history' | 'ledger' | 'edit'>('history');
  const [billMonth, setBillMonth] = useState(getCurrentMonthISO());
  const [editName, setEditName] = useState(farmer?.name || '');
  const [editPhone, setEditPhone] = useState(farmer?.phone || '');
  const [editAddress, setEditAddress] = useState(farmer?.address || '');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!farmer) return;
    setEditName(farmer.name || '');
    setEditPhone(farmer.phone || '');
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

  const lifetimePurchase = farmerPurchases.reduce((s, p) => s + p.totalAmount, 0);
  const pendingPayable = farmerPurchases
    .filter((p) => p.paymentStatus === 'Pending')
    .reduce((s, p) => s + p.totalAmount, 0);
  const totalPaid = lifetimePurchase - pendingPayable;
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

        <h1 className="text-[21px] font-extrabold tracking-tight">{farmer.name}</h1>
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
            <p className="text-[11.5px] text-slate-500 mt-1.5">
              Paid: <span className="font-semibold text-emerald-700">{formatINR(totalPaid)}</span>
            </p>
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

          const prevPurchases = farmerPurchases.filter((p) => p.date < monthStart);
          const prevTotal = prevPurchases.reduce((s, p) => s + p.totalAmount, 0);
          const prevPaid = prevPurchases
            .filter((p) => p.paymentStatus === 'Paid')
            .reduce((s, p) => s + p.totalAmount, 0);
          const prevRemaining = prevTotal - prevPaid;

          const monthPurchases = farmerPurchases.filter(
            (p) => p.date >= monthStart && p.date <= monthEnd
          );
          const monthLitres = monthPurchases.reduce((s, p) => s + p.quantityLitres, 0);
          const monthTotal = monthPurchases.reduce((s, p) => s + p.totalAmount, 0);
          const monthPaid = monthPurchases
            .filter((p) => p.paymentStatus === 'Paid')
            .reduce((s, p) => s + p.totalAmount, 0);
          const monthPending = monthTotal - monthPaid;

          const totalSumPayable = prevRemaining + monthPending;

          // Chronological ledger
          const ascPurchases = [...farmerPurchases].sort((a, b) =>
            a.date < b.date ? -1 : a.date > b.date ? 1 : 0
          );
          type FarmerLedgerRow = {
            id: string;
            date: string;
            particulars: string;
            amountPlus: number;
            paidMinus: number;
            balance: number;
          };
          const ledgerRows: FarmerLedgerRow[] = [];
          let running = 0;
          ascPurchases.forEach((fp) => {
            running += fp.totalAmount;
            ledgerRows.push({
              id: `pur-${fp.id}`,
              date: fp.date,
              particulars: `${fp.milkType} • ${fp.quantityLitres} L @ ₹${fp.ratePerLitre}/L`,
              amountPlus: fp.totalAmount,
              paidMinus: 0,
              balance: running,
            });
            if (fp.paymentStatus === 'Paid') {
              running -= fp.totalAmount;
              ledgerRows.push({
                id: `paid-${fp.id}`,
                date: fp.date,
                particulars: `Paid for ${fp.milkType} (${fp.quantityLitres} L)`,
                amountPlus: 0,
                paidMinus: fp.totalAmount,
                balance: running,
              });
            }
          });
          const ledgerNewestFirst = ledgerRows.reverse();

          return (
            <div className="space-y-3">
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
              if (!editName.trim()) return;
              updatePurchasingCustomer({
                ...farmer,
                name: editName.trim(),
                phone: editPhone.trim(),
                address: editAddress.trim(),
              });
              setSavedNotice(true);
              setTimeout(() => setSavedNotice(false), 2500);
            }}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3"
          >
            {savedNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[12.5px] font-semibold text-emerald-700">
                Purchasing customer profile updated.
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
                Mobile Number
              </label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Address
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
          </form>
        )}
      </div>
    </div>
  );
};
