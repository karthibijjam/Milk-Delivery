import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Droplets,
  IndianRupee,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  MeasurementUnit,
  MilkPurchase,
  PurchasingCustomer,
  ScheduleType,
} from '../types';
import { formatINR, getDateISO } from '../utils/format';
import { DateStepper } from '../components/DateStepper';

function toBaseQuantity(qty: number, unit: MeasurementUnit): number {
  if (unit === 'ml' || unit === 'gm') {
    return Number((qty / 1000).toFixed(4));
  }
  return qty;
}

function formatShortQty(baseLitres: number): string {
  if (baseLitres <= 0) return '0 L';
  if (baseLitres < 1) {
    return `${Math.round(baseLitres * 1000)} ml`;
  }
  return `${Number(baseLitres.toFixed(2))} L`;
}

export const PurchaseScreen: React.FC = () => {
  const {
    purchases,
    farmerPayments,
    purchasingCustomers,
    addPurchase,
    updatePurchase,
    deletePurchase,
    recordFarmerPayment,
    addPurchasingCustomer,
  } = useApp();
  const navigate = useNavigate();

  const [dateOffset, setDateOffset] = useState(0);
  const [query, setQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<MilkPurchase | null>(null);
  const [cellLocked, setCellLocked] = useState(false);

  // Add / Edit Purchase Form State
  const [selectedFarmerId, setSelectedFarmerId] = useState('');
  const [farmerName, setFarmerName] = useState('');
  const [farmerPhone, setFarmerPhone] = useState('');
  const [milkType, setMilkType] = useState<MilkPurchase['milkType']>('Buffalo Milk');
  const [schedule, setSchedule] = useState<ScheduleType>('Morning');
  const [qty, setQty] = useState('');
  const [inputUnit, setInputUnit] = useState<MeasurementUnit>('lit');
  const [fatPercent, setFatPercent] = useState('');
  const [rate, setRate] = useState('65');
  const [paymentStatus, setPaymentStatus] = useState<'Pending' | 'Paid'>('Pending');

  // Quick Add Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [payFarmerId, setPayFarmerId] = useState('');
  const [payFarmerQuery, setPayFarmerQuery] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'Cash' | 'UPI' | 'Bank'>('Cash');
  const [payDate, setPayDate] = useState(getDateISO(0));
  const [payNote, setPayNote] = useState('');

  const selectedPayFarmer = useMemo(
    () => purchasingCustomers.find((f) => f.id === payFarmerId) || null,
    [purchasingCustomers, payFarmerId]
  );

  const matchedPayFarmers = useMemo(() => {
    const q = payFarmerQuery.trim().toLowerCase();
    if (!q) return [];
    return purchasingCustomers.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.farmerCode || '').toLowerCase().includes(q) ||
        (f.phone || '').toLowerCase().includes(q) ||
        (f.place || '').toLowerCase().includes(q)
    );
  }, [purchasingCustomers, payFarmerQuery]);

  // Quick Add New Purchasing Customer Modal State
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [newCustCode, setNewCustCode] = useState('');
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustPlace, setNewCustPlace] = useState('');
  const [newCustMilkType, setNewCustMilkType] =
    useState<PurchasingCustomer['milkType']>('Buffalo Milk');
  const [newCustRate, setNewCustRate] = useState('65');
  const [newCustSchedule, setNewCustSchedule] = useState<ScheduleType>('Morning');

  const openQuickPaymentModal = () => {
    setPayFarmerId('');
    setPayFarmerQuery('');
    setPayAmount('');
    setPayMode('Cash');
    setPayDate(selectedDateISO);
    setPayNote('');
    setShowPaymentModal(true);
  };

  const handleSaveQuickPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(payAmount) || 0;
    if (!payFarmerId || amt <= 0) return;
    recordFarmerPayment(payFarmerId, amt, payMode, payNote.trim() || undefined, payDate);
    setShowPaymentModal(false);
  };

  const openQuickCustomerModal = () => {
    setNewCustCode('');
    setNewCustName('');
    setNewCustPhone('');
    setNewCustPlace('');
    setNewCustMilkType('Buffalo Milk');
    setNewCustRate('65');
    setNewCustSchedule('Morning');
    setShowCustomerModal(true);
  };

  const handleSaveQuickCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;
    addPurchasingCustomer({
      farmerCode: newCustCode.trim() || undefined,
      name: newCustName.trim(),
      phone: newCustPhone.trim(),
      place: newCustPlace.trim() || undefined,
      address: newCustPlace.trim(),
      milkType: newCustMilkType,
      defaultRate: Number(newCustRate) || 65,
      schedule: newCustSchedule,
      active: true,
    });
    setQuery('');
    setShowCustomerModal(false);
  };

  const selectedDateISO = getDateISO(dateOffset);

  const dayPurchases = useMemo(
    () => purchases.filter((p) => p.date === selectedDateISO),
    [purchases, selectedDateISO]
  );

  // Build unified sheet rows: all purchasing customers + any walk-in farmers on selectedDateISO
  const sheetRows = useMemo(() => {
    const q = query.trim().toLowerCase();

    const rows: {
      key: string;
      farmerCode?: string;
      farmerId?: string;
      name: string;
      phone: string;
      place?: string;
      customerObj?: PurchasingCustomer;
      morningList: MilkPurchase[];
      eveningList: MilkPurchase[];
    }[] = purchasingCustomers.map((pc) => {
      const matches = dayPurchases.filter(
        (p) =>
          p.farmerId === pc.id ||
          p.farmerName.toLowerCase() === pc.name.toLowerCase()
      );
      return {
        key: pc.id,
        farmerCode: pc.farmerCode,
        farmerId: pc.id,
        name: pc.name,
        phone: pc.phone,
        place: pc.place,
        customerObj: pc,
        morningList: matches.filter((m) => m.schedule === 'Morning'),
        eveningList: matches.filter((m) => m.schedule === 'Evening'),
      };
    });

    // Include ad-hoc purchases not linked to any PurchasingCustomer
    const orphanMap = new Map<string, MilkPurchase[]>();
    dayPurchases.forEach((p) => {
      const linked = purchasingCustomers.some(
        (pc) =>
          p.farmerId === pc.id ||
          p.farmerName.toLowerCase() === pc.name.toLowerCase()
      );
      if (!linked) {
        const k = p.farmerName.toLowerCase();
        const arr = orphanMap.get(k) || [];
        arr.push(p);
        orphanMap.set(k, arr);
      }
    });
    orphanMap.forEach((list, k) => {
      rows.push({
        key: `adhoc-${k}`,
        name: list[0].farmerName,
        phone: list[0].farmerPhone,
        morningList: list.filter((m) => m.schedule === 'Morning'),
        eveningList: list.filter((m) => m.schedule === 'Evening'),
      });
    });

    return rows.filter((r) => {
      if (!q) return true;
      return `${r.farmerCode || ''} ${r.name} ${r.phone} ${r.place || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [purchasingCustomers, dayPurchases, query]);

  const summary = useMemo(() => {
    const morningLitres = dayPurchases
      .filter((p) => p.schedule === 'Morning')
      .reduce((s, p) => s + p.quantityLitres, 0);
    const eveningLitres = dayPurchases
      .filter((p) => p.schedule === 'Evening')
      .reduce((s, p) => s + p.quantityLitres, 0);
    const totalLitres = morningLitres + eveningLitres;
    const totalAmount = dayPurchases.reduce((s, p) => s + p.totalAmount, 0);
    const legacyPaid = dayPurchases
      .filter((p) => p.paymentStatus === 'Paid')
      .reduce((s, p) => s + p.totalAmount, 0);
    const lumpPaid = (farmerPayments || [])
      .filter((fp) => fp.date === selectedDateISO)
      .reduce((s, fp) => s + fp.amount, 0);
    const paidAmount = Math.min(totalAmount, +(legacyPaid + lumpPaid).toFixed(2));
    const pendingAmount = Math.max(0, +(totalAmount - paidAmount).toFixed(2));
    return {
      morningLitres,
      eveningLitres,
      totalLitres,
      totalAmount,
      paidAmount,
      pendingAmount,
    };
  }, [dayPurchases, farmerPayments, selectedDateISO]);

  const openNewPurchaseModal = () => {
    setEditingPurchase(null);
    setCellLocked(false);
    setSelectedFarmerId('');
    setFarmerName('');
    setFarmerPhone('');
    setMilkType('Buffalo Milk');
    setSchedule('Morning');
    setQty('');
    setInputUnit('lit');
    setFatPercent('');
    setRate('65');
    setPaymentStatus('Pending');
    setShowAddModal(true);
  };

  const openCellEntryModal = (
    row: (typeof sheetRows)[number],
    slot: ScheduleType
  ) => {
    const existingList = slot === 'Morning' ? row.morningList : row.eveningList;
    if (existingList.length > 0) {
      const p = existingList[0];
      setEditingPurchase(p);
      setCellLocked(true);
      setSelectedFarmerId(p.farmerId || row.farmerId || '');
      setFarmerName(p.farmerName);
      setFarmerPhone(p.farmerPhone);
      setMilkType(p.milkType);
      setSchedule(slot);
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
      return;
    }

    setEditingPurchase(null);
    setCellLocked(true);
    setSelectedFarmerId(row.farmerId || '');
    setFarmerName(row.name);
    setFarmerPhone(row.phone);
    setMilkType(row.customerObj?.milkType || 'Buffalo Milk');
    setSchedule(slot);
    setQty('');
    setInputUnit('lit');
    setFatPercent('');
    setRate(
      row.customerObj && row.customerObj.defaultRate > 0
        ? String(row.customerObj.defaultRate)
        : '65'
    );
    setPaymentStatus('Pending');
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
      <div className="sticky top-0 z-20 bg-[#F4F8F5]/95 backdrop-blur-sm px-4 pt-4 pb-2 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">
              Purchase Sheet
            </h1>
            <p className="text-[12px] text-slate-400 font-medium">
              Tap Morning or Evening cell to enter qty
            </p>
          </div>
          <button
            type="button"
            onClick={openNewPurchaseModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#15803D] text-white text-[13px] font-semibold hover:bg-emerald-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </div>

        {/* Date Stepper + Search */}
        <div className="flex items-center justify-between gap-2">
          <DateStepper offsetDays={dateOffset} onChange={setDateOffset} />
          <div className="relative flex-1 max-w-[190px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID or name..."
              className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-7 py-1.5 text-[12.5px] focus:outline-none focus:border-[#15803D]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 space-y-3 mt-1">
        {/* Daily Summary Strip */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
          <div className="grid grid-cols-3 divide-x divide-slate-100 text-center">
            <div>
              <p className="text-[10.5px] font-bold uppercase text-amber-600 flex items-center justify-center gap-1">
                <Sun className="w-3 h-3" /> Morning
              </p>
              <p className="text-[16px] font-extrabold text-slate-900 mt-0.5">
                {summary.morningLitres.toFixed(1)} L
              </p>
            </div>
            <div>
              <p className="text-[10.5px] font-bold uppercase text-indigo-600 flex items-center justify-center gap-1">
                <Moon className="w-3 h-3" /> Evening
              </p>
              <p className="text-[16px] font-extrabold text-slate-900 mt-0.5">
                {summary.eveningLitres.toFixed(1)} L
              </p>
            </div>
            <div>
              <p className="text-[10.5px] font-bold uppercase text-[#15803D]">Total Value</p>
              <p className="text-[16px] font-extrabold text-[#15803D] mt-0.5">
                {formatINR(summary.totalAmount)}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions Above Customers: Add Payment & Add New Customer */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={openQuickPaymentModal}
            className="py-3 px-3 rounded-2xl bg-white border border-emerald-200 hover:bg-emerald-50 text-[#15803D] text-[13.5px] font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <IndianRupee className="w-4 h-4" />
            <span>Add Payment</span>
          </button>
          <button
            type="button"
            onClick={openQuickCustomerModal}
            className="py-3 px-3 rounded-2xl bg-[#16A34A] hover:bg-emerald-700 text-white text-[13.5px] font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add New Customer</span>
          </button>
        </div>

        {/* Excel-Style Procurement Table */}
        {sheetRows.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
            <Droplets className="w-8 h-8 text-emerald-300 mx-auto mb-2" />
            <p className="text-[14px] font-semibold text-slate-600">
              No purchasing customers found
            </p>
            <p className="text-[12.5px] text-slate-400 mt-1">
              Add farmers in Admin → Purchasing Customers or tap + Add above.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
            {/* Table Header */}
            <div className="grid grid-cols-12 bg-slate-100 border-b border-slate-200 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600">
              <div className="col-span-2 px-2 py-2.5 border-r border-slate-200 text-center">
                ID
              </div>
              <div className="col-span-4 px-2.5 py-2.5 border-r border-slate-200">
                Customer
              </div>
              <div className="col-span-3 px-2 py-2.5 border-r border-slate-200 text-center text-amber-700">
                Morning
              </div>
              <div className="col-span-3 px-2 py-2.5 text-center text-indigo-700">
                Evening
              </div>
            </div>

            {/* Table Rows */}
            <div className="divide-y divide-slate-200">
              {sheetRows.map((row) => {
                const amQty = row.morningList.reduce((s, p) => s + p.quantityLitres, 0);
                const amAmt = row.morningList.reduce((s, p) => s + p.totalAmount, 0);
                const amFat = row.morningList[0]?.fatPercent;

                const pmQty = row.eveningList.reduce((s, p) => s + p.quantityLitres, 0);
                const pmAmt = row.eveningList.reduce((s, p) => s + p.totalAmount, 0);
                const pmFat = row.eveningList[0]?.fatPercent;

                return (
                  <div key={row.key} className="grid grid-cols-12 items-stretch min-h-[54px]">
                    {/* ID Cell */}
                    <div className="col-span-2 px-1.5 py-2 border-r border-slate-200 flex items-center justify-center bg-slate-50/50">
                      <span className="text-[11.5px] font-bold text-slate-700">
                        {row.farmerCode ? `#${row.farmerCode}` : '—'}
                      </span>
                    </div>

                    {/* Farmer Name Cell */}
                    <button
                      type="button"
                      onClick={() => {
                        if (row.farmerId) {
                          navigate(`/app/admin/purchasing-customers/${row.farmerId}`);
                        }
                      }}
                      className="col-span-4 px-2.5 py-2 border-r border-slate-200 text-left flex flex-col justify-center hover:bg-slate-50 cursor-pointer min-w-0"
                    >
                      <p className="text-[12.5px] font-bold text-slate-900 truncate">
                        {row.name}
                      </p>
                      {row.place && (
                        <p className="text-[10.5px] font-medium text-[#15803D] truncate">
                          {row.place}
                        </p>
                      )}
                    </button>

                    {/* Morning Cell */}
                    <button
                      type="button"
                      onClick={() => openCellEntryModal(row, 'Morning')}
                      className={`col-span-3 px-1.5 py-2 border-r border-slate-200 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                        amQty > 0
                          ? 'bg-emerald-50/70 hover:bg-emerald-100/70'
                          : 'bg-white hover:bg-amber-50/50'
                      }`}
                    >
                      {amQty > 0 ? (
                        <>
                          <span className="text-[12.5px] font-extrabold text-[#15803D]">
                            {formatShortQty(amQty)}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500">
                            {formatINR(amAmt)}
                            {amFat !== undefined ? ` • ${amFat}%` : ''}
                          </span>
                        </>
                      ) : (
                        <span className="text-[11.5px] font-semibold text-slate-300">
                          + Enter
                        </span>
                      )}
                    </button>

                    {/* Evening Cell */}
                    <button
                      type="button"
                      onClick={() => openCellEntryModal(row, 'Evening')}
                      className={`col-span-3 px-1.5 py-2 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                        pmQty > 0
                          ? 'bg-emerald-50/70 hover:bg-emerald-100/70'
                          : 'bg-white hover:bg-indigo-50/50'
                      }`}
                    >
                      {pmQty > 0 ? (
                        <>
                          <span className="text-[12.5px] font-extrabold text-[#15803D]">
                            {formatShortQty(pmQty)}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500">
                            {formatINR(pmAmt)}
                            {pmFat !== undefined ? ` • ${pmFat}%` : ''}
                          </span>
                        </>
                      ) : (
                        <span className="text-[11.5px] font-semibold text-slate-300">
                          + Enter
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Totals Footer Row */}
            <div className="grid grid-cols-12 bg-slate-900 text-white text-[11.5px] font-bold">
              <div className="col-span-6 px-3 py-2.5 border-r border-slate-700 flex items-center justify-between">
                <span>Total ({sheetRows.length})</span>
                <span className="text-emerald-300">{summary.totalLitres.toFixed(1)} L</span>
              </div>
              <div className="col-span-3 px-2 py-2.5 border-r border-slate-700 text-center text-amber-300">
                {summary.morningLitres.toFixed(1)} L
              </div>
              <div className="col-span-3 px-2 py-2.5 text-center text-indigo-300">
                {summary.eveningLitres.toFixed(1)} L
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Milk Purchase Popup */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleAddPurchase}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl sm:rounded-3xl p-5 animate-slide-up max-h-[88vh] overflow-y-auto"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-[17px] font-bold text-slate-900">
                  {editingPurchase ? `Edit ${schedule} Purchase` : `${schedule} Milk Entry`}
                </h3>
                {cellLocked && (
                  <p className="text-[12px] text-[#15803D] font-semibold">
                    {farmerName} • {schedule} ({selectedDateISO})
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              {!cellLocked && (
                <>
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
                </>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    required
                    autoFocus
                    step="any"
                    min={0.1}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    placeholder="0"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[15px] font-bold focus:outline-none focus:border-[#15803D]"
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
                    Price / {inputUnit === 'kg' || inputUnit === 'gm' ? 'Kg' : 'L'} (₹) *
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

              <div className="flex items-center gap-2 pt-1">
                {editingPurchase && (
                  <button
                    type="button"
                    onClick={() => {
                      deletePurchase(editingPurchase.id);
                      setShowAddModal(false);
                      setEditingPurchase(null);
                    }}
                    className="px-4 py-3 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-[13px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14.5px] font-semibold cursor-pointer"
                >
                  Save Milk Purchase
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Add Payment Popup */}
      {showPaymentModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowPaymentModal(false)}
        >
          <form
            onSubmit={handleSaveQuickPayment}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-slate-900">Record Farmer Payment</h3>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
              {purchasingCustomers.length === 0 ? (
                <p className="text-[13px] text-slate-500 text-center py-4">
                  Please add a purchasing customer first before recording a payment.
                </p>
              ) : (
                <>
                  <div>
                    <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                      Search Purchasing Customer *
                    </label>
                    {selectedPayFarmer ? (
                      <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-bold text-slate-900 truncate">
                            {selectedPayFarmer.farmerCode ? `#${selectedPayFarmer.farmerCode} ` : ''}
                            {selectedPayFarmer.name}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {[selectedPayFarmer.place, selectedPayFarmer.phone].filter(Boolean).join(' • ') ||
                              selectedPayFarmer.milkType}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPayFarmerId('');
                            setPayFarmerQuery('');
                          }}
                          className="text-[11.5px] font-bold text-[#15803D] hover:underline shrink-0 cursor-pointer"
                        >
                          Change
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="relative">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={payFarmerQuery}
                            onChange={(e) => setPayFarmerQuery(e.target.value)}
                            placeholder="Type name, ID, phone, or place..."
                            autoFocus
                            className="w-full border border-slate-200 rounded-xl pl-9 pr-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                          />
                        </div>
                        {payFarmerQuery.trim() && (
                          <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white">
                            {matchedPayFarmers.length === 0 ? (
                              <p className="px-3.5 py-3 text-[12.5px] text-slate-400 text-center">
                                No matching customers found.
                              </p>
                            ) : (
                              matchedPayFarmers.map((f) => (
                                <button
                                  key={f.id}
                                  type="button"
                                  onClick={() => {
                                    setPayFarmerId(f.id);
                                    setPayFarmerQuery(f.name);
                                  }}
                                  className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50 flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <p className="text-[13.5px] font-semibold text-slate-900 truncate">
                                      {f.farmerCode ? `#${f.farmerCode} ` : ''}
                                      {f.name}
                                    </p>
                                    {(f.place || f.phone) && (
                                      <p className="text-[11px] text-slate-500 truncate">
                                        {[f.place, f.phone].filter(Boolean).join(' • ')}
                                      </p>
                                    )}
                                  </div>
                                  <span className="text-[11px] font-bold text-[#15803D] shrink-0">
                                    Select
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                        Amount (₹) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        step="0.01"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder="0"
                        required
                        className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                        Date
                      </label>
                      <input
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                      Payment Mode
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['Cash', 'UPI', 'Bank'] as const).map((m) => (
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
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                      Note (optional)
                    </label>
                    <input
                      type="text"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="e.g., Weekly settlement"
                      className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[13.5px]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!payFarmerId || (Number(payAmount) || 0) <= 0}
                    className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-[14.5px] font-semibold cursor-pointer"
                  >
                    Save Payment
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Add New Purchasing Customer Popup */}
      {showCustomerModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowCustomerModal(false)}
        >
          <form
            onSubmit={handleSaveQuickCustomer}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-slate-900">Add Purchasing Customer</h3>
              <button
                type="button"
                onClick={() => setShowCustomerModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="p-5 space-y-3 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Farmer ID
                  </label>
                  <input
                    type="text"
                    value={newCustCode}
                    onChange={(e) => setNewCustCode(e.target.value)}
                    placeholder="e.g. 101"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[14px]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Customer / Farmer Name *
                  </label>
                  <input
                    type="text"
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                    placeholder="Full name"
                    required
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[14px]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={newCustPhone}
                    onChange={(e) => setNewCustPhone(e.target.value)}
                    placeholder="Mobile number"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Place / Village
                  </label>
                  <input
                    type="text"
                    value={newCustPlace}
                    onChange={(e) => setNewCustPlace(e.target.value)}
                    placeholder="Village / Area"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[14px]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Milk Type
                  </label>
                  <select
                    value={newCustMilkType}
                    onChange={(e) =>
                      setNewCustMilkType(e.target.value as PurchasingCustomer['milkType'])
                    }
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px] bg-white"
                  >
                    <option value="Buffalo Milk">Buffalo Milk</option>
                    <option value="Cow Milk">Cow Milk</option>
                    <option value="Mixed Milk">Mixed Milk</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Default Rate (₹/L)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    value={newCustRate}
                    onChange={(e) => setNewCustRate(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[14px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                  Default Schedule
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Morning', 'Evening'] as const).map((sch) => (
                    <button
                      key={sch}
                      type="button"
                      onClick={() => setNewCustSchedule(sch)}
                      className={`py-2 rounded-xl text-[13px] font-semibold border cursor-pointer ${
                        newCustSchedule === sch
                          ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {sch}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14.5px] font-semibold cursor-pointer"
              >
                Add Customer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
