import React, { useEffect, useState } from 'react';
import { IndianRupee, X } from 'lucide-react';
import { Customer, PurchasingCustomer } from '../types';
import { formatINR, getDateISO } from '../utils/format';

interface PaymentEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  customers: Customer[];
  purchasingCustomers: PurchasingCustomer[];
  initialDirection?: 'customer' | 'farmer';
  lockDirection?: boolean;
  initialEntityId?: string;
  onSaveCustomerPayment: (
    customerId: string,
    amount: number,
    mode: 'Cash' | 'UPI' | 'Bank',
    note?: string,
    date?: string
  ) => void;
  onSaveFarmerPayment: (
    farmerId: string,
    amount: number,
    mode: 'Cash' | 'UPI' | 'Bank',
    note?: string,
    date?: string
  ) => void;
}

export const PaymentEntryModal: React.FC<PaymentEntryModalProps> = ({
  isOpen,
  onClose,
  customers,
  purchasingCustomers,
  initialDirection = 'customer',
  lockDirection = false,
  initialEntityId,
  onSaveCustomerPayment,
  onSaveFarmerPayment,
}) => {
  const [direction, setDirection] = useState<'customer' | 'farmer'>(initialDirection);
  const [entityId, setEntityId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getDateISO(0));
  const [mode, setMode] = useState<'UPI' | 'Cash' | 'Bank'>('UPI');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setDirection(initialDirection);
    const defaultId =
      initialEntityId ||
      (initialDirection === 'customer'
        ? customers[0]?.id || ''
        : purchasingCustomers[0]?.id || '');
    setEntityId(defaultId);
    if (initialDirection === 'customer') {
      const c = customers.find((item) => item.id === defaultId);
      setAmount(c && c.dueAmount > 0 ? String(c.dueAmount) : '');
    } else {
      setAmount('');
    }
    setDate(getDateISO(0));
    setMode('UPI');
    setNote('');
  }, [isOpen, initialDirection, initialEntityId]);

  if (!isOpen) return null;

  const selectedCustomer =
    direction === 'customer' ? customers.find((c) => c.id === entityId) : undefined;
  const selectedFarmer =
    direction === 'farmer'
      ? purchasingCustomers.find((f) => f.id === entityId)
      : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!entityId || !amt || amt <= 0) return;

    if (direction === 'customer') {
      onSaveCustomerPayment(entityId, amt, mode, note.trim() || undefined, date);
    } else {
      onSaveFarmerPayment(entityId, amt, mode, note.trim() || undefined, date);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-xl space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-[#15803D]" />
            <h3 className="text-[17px] font-bold text-slate-900">
              {direction === 'customer'
                ? 'Add Customer Payment'
                : 'Add Farmer Payout'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!lockDirection && (
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setDirection('customer');
                setEntityId(customers[0]?.id || '');
                setAmount(
                  customers[0] && customers[0].dueAmount > 0
                    ? String(customers[0].dueAmount)
                    : ''
                );
              }}
              className={`py-2 rounded-lg text-[12.5px] font-bold cursor-pointer ${
                direction === 'customer'
                  ? 'bg-white text-[#15803D] shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              Received (Customer)
            </button>
            <button
              type="button"
              onClick={() => {
                setDirection('farmer');
                setEntityId(purchasingCustomers[0]?.id || '');
                setAmount('');
              }}
              className={`py-2 rounded-lg text-[12.5px] font-bold cursor-pointer ${
                direction === 'farmer'
                  ? 'bg-white text-amber-700 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              Paid by Us (Farmer)
            </button>
          </div>
        )}

        <div>
          <label className="block text-[12px] font-semibold text-slate-500 mb-1">
            {direction === 'customer' ? 'Selling Customer *' : 'Purchasing Customer (Farmer) *'}
          </label>
          <select
            required
            value={entityId}
            onChange={(e) => {
              const nextId = e.target.value;
              setEntityId(nextId);
              if (direction === 'customer') {
                const found = customers.find((c) => c.id === nextId);
                setAmount(found && found.dueAmount > 0 ? String(found.dueAmount) : '');
              }
            }}
            className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] bg-white"
          >
            {direction === 'customer' ? (
              customers.length === 0 ? (
                <option value="">No selling customers yet</option>
              ) : (
                customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.dueAmount > 0 ? `(Due: ${formatINR(c.dueAmount)})` : ''}
                  </option>
                ))
              )
            ) : purchasingCustomers.length === 0 ? (
              <option value="">No purchasing customers yet</option>
            ) : (
              purchasingCustomers.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} {f.phone ? `(${f.phone})` : ''}
                </option>
              ))
            )}
          </select>
          {selectedCustomer && selectedCustomer.dueAmount > 0 && (
            <p className="text-[11.5px] text-rose-600 font-semibold mt-1">
              Current Due: {formatINR(selectedCustomer.dueAmount)}
            </p>
          )}
          {selectedFarmer && (
            <p className="text-[11.5px] text-slate-400 mt-1">
              Milk Supplier • {selectedFarmer.milkType}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[12px] font-semibold text-slate-500 mb-1">
              Amount (₹) *
            </label>
            <input
              type="number"
              min={1}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[15px] font-bold"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-slate-500 mb-1">
              Payment Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[13.5px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(['UPI', 'Cash', 'Bank'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`py-2 rounded-xl text-[13px] font-semibold border cursor-pointer ${
                mode === m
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
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note / Reference (optional)"
          className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[13.5px]"
        />

        <button
          type="submit"
          disabled={!entityId || !amount || Number(amount) <= 0}
          className="w-full py-3 rounded-full bg-[#16A34A] disabled:opacity-50 text-white text-[14.5px] font-semibold cursor-pointer"
        >
          {direction === 'customer' ? 'Save Payment Received' : 'Save Farmer Payout'}
        </button>
      </form>
    </div>
  );
};
