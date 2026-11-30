import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Droplets,
  Moon,
  Phone,
  Plus,
  Search,
  SquarePen,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MeasurementUnit, MilkPurchase, ScheduleType } from '../types';
import { formatINR, getDateISO } from '../utils/format';
import { DateStepper } from '../components/DateStepper';

function toBaseQuantity(qty: number, unit: MeasurementUnit): number {
  if (unit === 'ml' || unit === 'gm') {
    return Number((qty / 1000).toFixed(4));
  }
  return qty;
}

function formatPurchaseQty(baseLitres: number): string {
  if (baseLitres > 0 && baseLitres < 1) {
    return `${Math.round(baseLitres * 1000)} ml (${baseLitres} L)`;
  }
  return `${baseLitres} L`;
}

export const PurchaseScreen: React.FC = () => {
  const {
    purchases,
    farmerPayments,
    purchasingCustomers,
    addPurchase,
    updatePurchase,
    deletePurchase,
    togglePurchasePaid,
  } = useApp();

  const [dateOffset, setDateOffset] = useState(0);
  const [viewScope, setViewScope] = useState<'day' | 'month'>('day');
  const [slotFilter, setSlotFilter] = useState<'All' | ScheduleType>('All');
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<MilkPurchase | null>(null);

  // Add Purchase Form State
  const [selectedFarmerId, setSelectedFarmerId] = useState('');
  const [farmerName, setFarmerName] = useState('');
  const [farmerPhone, setFarmerPhone] = useState('');
  const [milkType, setMilkType] = useState<MilkPurchase['milkType']>('Buffalo Milk');
  const [schedule, setSchedule] = useState<ScheduleType>('Morning');
  const [qty, setQty] = useState('10');
  const [inputUnit, setInputUnit] = useState<MeasurementUnit>('lit');
  const [fatPercent, setFatPercent] = useState('');
  const [rate, setRate] = useState('65');
  const [paymentStatus, setPaymentStatus] = useState<'Pending' | 'Paid'>('Pending');

  const selectedDateISO = getDateISO(dateOffset);
  const selectedMonthISO = selectedDateISO.slice(0, 7);

  const dayPurchases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return purchases.filter((p) => {
      if (viewScope === 'day' && p.date !== selectedDateISO) return false;
      if (viewScope === 'month' && !p.date.startsWith(selectedMonthISO)) return false;
      if (slotFilter !== 'All' && p.schedule !== slotFilter) return false;
      if (q && !`${p.farmerName} ${p.farmerPhone} ${p.milkType}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [purchases, viewScope, selectedDateISO, selectedMonthISO, slotFilter, query]);

  const summary = useMemo(() => {
    const totalLitres = dayPurchases.reduce((s, p) => s + p.quantityLitres, 0);
    const totalAmount = dayPurchases.reduce((s, p) => s + p.totalAmount, 0);
    const legacyPaid = dayPurchases
      .filter((p) => p.paymentStatus === 'Paid')
      .reduce((s, p) => s + p.totalAmount, 0);
    const lumpPaid =
      slotFilter === 'All' && !query.trim()
        ? (farmerPayments || [])
            .filter((fp) =>
              viewScope === 'day'
                ? fp.date === selectedDateISO
                : fp.date.startsWith(selectedMonthISO)
            )
            .reduce((s, fp) => s + fp.amount, 0)
        : 0;
    const rawPaid = +(legacyPaid + lumpPaid).toFixed(2);
    const paidAmount =
      viewScope === 'day' ? Math.min(totalAmount, rawPaid) : rawPaid;
    const pendingAmount = Math.max(0, +(totalAmount - paidAmount).toFixed(2));
    return { totalLitres, totalAmount, paidAmount, pendingAmount };
  }, [dayPurchases, farmerPayments, slotFilter, query, viewScope, selectedDateISO, selectedMonthISO]);

  const openNewPurchaseModal = () => {
    setEditingPurchase(null);
    setSelectedFarmerId('');
    setFarmerName('');
    setFarmerPhone('');
    setMilkType('Buffalo Milk');
    setSchedule('Morning');
    setQty('10');
    setInputUnit('lit');
    setFatPercent('');
    setRate('65');
    setPaymentStatus('Pending');
    setShowAddModal(true);
  };

  const openEditPurchaseModal = (p: MilkPurchase) => {
    setEditingPurchase(p);
    setSelectedFarmerId(p.farmerId || '');
    setFarmerName(p.farmerName);
    setFarmerPhone(p.farmerPhone);
    setMilkType(p.milkType);
    setSchedule(p.schedule);
    if (p.quantityLitres > 0 && p.quantityLitres < 1) {
      setQty(String(Math.round(p.quantityLitres * 1000)));
      setInputUnit('ml');
    } else {
      setQty(String(p.quantityLitres));
      setInputUnit('lit');
    }
    setFatPercent(p.fatPercent !== undefined ? String(p.fatPercent) : '');
    setRate(String(p.ratePerLitre));
    setPaymentStatus(p.paymentStatus);
    setShowAddModal(true);
  };

  const normalizedQty = toBaseQuantity(Math.max(0, Number(qty) || 0), inputUnit);

  const handleAddPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmerName.trim()) return;
    const rawNum = Math.max(0.01, Number(qty) || 0);
    const qNum = toBaseQuantity(rawNum, inputUnit);
    const rNum = Math.max(1, Number(rate) || 0);
    const fatNum = fatPercent.trim() ? Number(fatPercent) : undefined;
    const cleanFat = fatNum !== undefined && !Number.isNaN(fatNum) ? fatNum : undefined;

    if (editingPurchase) {
      updatePurchase({
        ...editingPurchase,
        farmerId: selectedFarmerId || undefined,
        farmerName: farmerName.trim(),
        farmerPhone: farmerPhone.trim(),
        milkType,
        schedule,
        quantityLitres: qNum,
        fatPercent: cleanFat,
        ratePerLitre: rNum,
        totalAmount: Math.round(qNum * rNum),
        paymentStatus,
      });
    } else {
      addPurchase({
        date: selectedDateISO,
        farmerId: selectedFarmerId || undefined,
        farmerName: farmerName.trim(),
        farmerPhone: farmerPhone.trim(),
        milkType,
        schedule,
        quantityLitres: qNum,
        fatPercent: cleanFat,
        ratePerLitre: rNum,
        totalAmount: Math.round(qNum * rNum),
        paymentStatus,
      });
    }

    setEditingPurchase(null);
    setSelectedFarmerId('');
    setFarmerName('');
    setFarmerPhone('');
    setFatPercent('');
    setShowAddModal(false);
  };

  return (
    <div className="bg-[#F4F8F5] min-h-full pb-24">
      <div className="sticky top-0 z-20 bg-[#F4F8F5]/95 backdrop-blur-sm px-4 pt-4 pb-2">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Purchase</h1>
            <p className="text-[12px] text-slate-400 font-medium">
              Milk procurement from farmers
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSearch((s) => !s)}
              className="p-2 rounded-full text-slate-600 hover:bg-slate-200/60 cursor-pointer"
              aria-label="Search purchases"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={openNewPurchaseModal}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#15803D] text-white text-[13px] font-semibold hover:bg-emerald-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {showSearch && (
          <div className="mb-3 relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search farmer name, phone, or milk type..."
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

        <div className="flex items-center justify-between gap-2 pb-1">
          <DateStepper offsetDays={dateOffset} onChange={setDateOffset} />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewScope((s) => (s === 'day' ? 'month' : 'day'))}
              className={`px-2.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer ${
                viewScope === 'month'
                  ? 'bg-emerald-50 text-[#15803D] border-[#15803D]'
                  : 'bg-white/80 text-slate-600 border-slate-200/80'
              }`}
            >
              {viewScope === 'month' ? 'Month' : 'Day'}
            </button>
            {(['All', 'Morning', 'Evening'] as const).map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => setSlotFilter(slot)}
                className={`px-2.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer ${
                  slotFilter === slot
                    ? 'bg-white text-[#15803D] border-[#15803D] shadow-sm'
                    : 'bg-white/80 text-slate-500 border-slate-200/80'
                }`}
              >
                {slot}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="px-4 space-y-3 mt-2">
        {/* Daily Procurement Summary */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-medium text-slate-500">Total Milk Purchased</p>
              <p className="text-[22px] font-extrabold text-slate-900 mt-0.5">
                {summary.totalLitres.toFixed(1)} L
              </p>
            </div>
            <div className="text-right">
              <p className="text-[12px] font-medium text-slate-500">Total Value</p>
              <p className="text-[22px] font-extrabold text-[#15803D] mt-0.5">
                {formatINR(summary.totalAmount)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-slate-100">
            <div>
              <p className="text-[11.5px] text-slate-500">Paid to Farmers</p>
              <p className="text-[15px] font-bold text-emerald-600">
                {formatINR(summary.paidAmount)}
              </p>
            </div>
            <div>
              <p className="text-[11.5px] text-slate-500">Pending Payment</p>
              <p className="text-[15px] font-bold text-amber-600">
                {formatINR(summary.pendingAmount)}
              </p>
            </div>
          </div>
        </div>

        {/* Purchase List */}
        {dayPurchases.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
            <Droplets className="w-8 h-8 text-emerald-300 mx-auto mb-2" />
            <p className="text-[14px] font-semibold text-slate-600">
              No farmer milk purchases recorded
            </p>
            <p className="text-[12.5px] text-slate-400 mt-1">
              Tap + Add to record milk procured from a farmer.
            </p>
          </div>
        ) : (
          dayPurchases.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[15.5px] font-bold text-slate-900 truncate">
                    {p.farmerName}
                  </p>
                  <p className="text-[12.5px] text-slate-500 mt-1 flex items-center gap-1.5">
                    {p.schedule === 'Morning' ? (
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-indigo-500" />
                    )}
                    <span>
                      {p.milkType} • {formatPurchaseQty(p.quantityLitres)} @ ₹{p.ratePerLitre}/L
                      {p.fatPercent !== undefined ? ` • ${p.fatPercent}% Fat` : ''}
                    </span>
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-[16px] font-extrabold text-slate-900">
                    {formatINR(p.totalAmount)}
                  </p>
                  <button
                    type="button"
                    onClick={() => togglePurchasePaid(p.id)}
                    className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full cursor-pointer ${
                      p.paymentStatus === 'Paid'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {p.paymentStatus === 'Paid' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                    <span>{p.paymentStatus}</span>
                  </button>
                </div>
              </div>

              <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[12px] text-slate-400">
                <span className="flex items-center gap-1.5 truncate">
                  {p.farmerPhone && (
                    <>
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>{p.farmerPhone}</span>
                    </>
                  )}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditPurchaseModal(p)}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-[#15803D] font-semibold cursor-pointer"
                  >
                    <SquarePen className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePurchase(p.id)}
                    className="inline-flex items-center gap-1 text-rose-500 hover:text-rose-700 font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Farmer Milk Purchase Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleAddPurchase}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up max-h-[88vh] overflow-y-auto"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[17px] font-bold text-slate-900">
                {editingPurchase ? 'Edit Milk Purchase' : 'Add Farmer Milk Purchase'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              {purchasingCustomers.length > 0 && (
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Select Purchasing Customer (optional)
                  </label>
                  <select
                    value={selectedFarmerId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSelectedFarmerId(id);
                      const pc = purchasingCustomers.find((x) => x.id === id);
                      if (pc) {
                        setFarmerName(pc.name);
                        setFarmerPhone(pc.phone);
                        setMilkType(pc.milkType);
                        setSchedule(pc.schedule);
                        if (pc.defaultRate > 0) setRate(String(pc.defaultRate));
                      }
                    }}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[13.5px] bg-white focus:outline-none focus:border-[#15803D]"
                  >
                    <option value="">-- Enter manually or select farmer --</option>
                    {purchasingCustomers
                      .filter((pc) => pc.active)
                      .map((pc) => (
                        <option key={pc.id} value={pc.id}>
                          {pc.farmerCode ? `#${pc.farmerCode} • ` : ''}
                          {pc.name}
                          {pc.place ? ` (${pc.place})` : ''}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Farmer Name *
                </label>
                <input
                  type="text"
                  required
                  value={farmerName}
                  onChange={(e) => setFarmerName(e.target.value)}
                  placeholder="Enter farmer name"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={farmerPhone}
                    onChange={(e) => setFarmerPhone(e.target.value)}
                    placeholder="Mobile number"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[13.5px] focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Slot
                  </label>
                  <select
                    value={schedule}
                    onChange={(e) => setSchedule(e.target.value as ScheduleType)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[13.5px] bg-white focus:outline-none focus:border-[#15803D]"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Evening">Evening</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Milk Type
                  </label>
                  <select
                    value={milkType}
                    onChange={(e) => setMilkType(e.target.value as MilkPurchase['milkType'])}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[13.5px] bg-white focus:outline-none focus:border-[#15803D]"
                  >
                    <option value="Buffalo Milk">Buffalo Milk</option>
                    <option value="Cow Milk">Cow Milk</option>
                    <option value="Mixed Milk">Mixed Milk</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Fat % (optional)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={fatPercent}
                    onChange={(e) => setFatPercent(e.target.value)}
                    placeholder="e.g. 6.5"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[13.5px] focus:outline-none focus:border-[#15803D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    required
                    step="any"
                    min={0.1}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    placeholder="3.6 or 600"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px] font-bold focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Unit *
                  </label>
                  <select
                    value={inputUnit}
                    onChange={(e) => setInputUnit(e.target.value as MeasurementUnit)}
                    className="w-full border border-slate-200 rounded-xl px-2.5 py-2.5 text-[14px] bg-white focus:outline-none focus:border-[#15803D]"
                  >
                    <option value="lit">lit</option>
                    <option value="ml">ml</option>
                    <option value="kg">kg</option>
                    <option value="gm">gm</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Rate / {inputUnit === 'kg' || inputUnit === 'gm' ? 'Kg' : 'L'} (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    step="any"
                    min={1}
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px] font-bold focus:outline-none focus:border-[#15803D]"
                  />
                </div>
              </div>

              {(inputUnit === 'ml' || inputUnit === 'gm') && (
                <p className="text-[11.5px] font-semibold text-[#15803D] -mt-1.5">
                  Converted: {qty || 0} {inputUnit} = {normalizedQty}{' '}
                  {inputUnit === 'ml' ? 'lit' : 'kg'}
                </p>
              )}

              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70 flex items-center justify-between">
                <span className="text-[13px] font-semibold text-slate-700">Total Payable</span>
                <span className="text-[17px] font-extrabold text-[#15803D]">
                  {formatINR(normalizedQty * (Number(rate) || 0))}
                </span>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                  Payment Status
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Pending', 'Paid'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setPaymentStatus(st)}
                      className={`py-2 rounded-xl text-[13px] font-semibold border cursor-pointer ${
                        paymentStatus === st
                          ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14.5px] font-semibold cursor-pointer mt-1"
              >
                Save Milk Purchase
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
