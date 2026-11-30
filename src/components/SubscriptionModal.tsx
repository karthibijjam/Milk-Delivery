import React, { useEffect, useState } from 'react';
import { CalendarClock, Moon, Sun, Trash2, X } from 'lucide-react';
import {
  Customer,
  CustomerSubscription,
  Product,
  Route,
  ScheduleType,
  SubscriptionFrequency,
} from '../types';
import { formatINR, getDateISO } from '../utils/format';
import {
  getCustomerSubscriptions,
  SUBSCRIPTION_FREQUENCY_OPTIONS,
  WEEKDAY_LABELS,
} from '../utils/subscription';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  customers: Customer[];
  products: Product[];
  routes: Route[];
  initialCustomer?: Customer | null;
  editingSubscription?: CustomerSubscription | null;
  isNewSubscription?: boolean;
  onSaveSubscriptions: (
    customerId: string,
    subscriptions: CustomerSubscription[],
    effectiveFromDate: string
  ) => void;
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  isOpen,
  onClose,
  customers,
  products,
  routes,
  initialCustomer,
  editingSubscription,
  isNewSubscription = false,
  onSaveSubscriptions,
}) => {
  const activeProducts = products.filter((p) => p.active);

  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [schedule, setSchedule] = useState<ScheduleType>('Morning');
  const [routeId, setRouteId] = useState('');
  const [frequency, setFrequency] = useState<SubscriptionFrequency>('Daily');
  const [customDays, setCustomDays] = useState<number[]>([1, 3, 5]);
  const [effectiveDate, setEffectiveDate] = useState(getDateISO(0));
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const targetCust = initialCustomer || customers[0] || null;
    if (!targetCust) return;

    setSelectedCustomerId(targetCust.id);
    if (editingSubscription && !isNewSubscription) {
      setProductId(editingSubscription.productId || activeProducts[0]?.id || '');
      setQuantity(Math.max(1, editingSubscription.quantity || 1));
      setSchedule(editingSubscription.schedule || 'Morning');
      setRouteId(
        editingSubscription.routeId ||
          routes.find((r) => r.schedule === (editingSubscription.schedule || 'Morning'))?.id ||
          routes[0]?.id ||
          ''
      );
      setFrequency(editingSubscription.frequency || 'Daily');
      setCustomDays(
        editingSubscription.customDays && editingSubscription.customDays.length > 0
          ? editingSubscription.customDays
          : [1, 3, 5]
      );
      setEffectiveDate(getDateISO(0));
      setIsPaused(Boolean(editingSubscription.paused));
    } else {
      setProductId(activeProducts[0]?.id || '');
      setQuantity(1);
      setSchedule('Morning');
      setRouteId(
        routes.find((r) => r.schedule === 'Morning')?.id || routes[0]?.id || ''
      );
      setFrequency('Daily');
      setCustomDays([1, 3, 5]);
      setEffectiveDate(getDateISO(0));
      setIsPaused(false);
    }
  }, [isOpen, initialCustomer, editingSubscription, isNewSubscription]);

  if (!isOpen) return null;

  const currentCustomer =
    initialCustomer || customers.find((c) => c.id === selectedCustomerId);
  const scheduleRoutes = routes.filter((r) => r.schedule === schedule);

  const handleScheduleChange = (nextSchedule: ScheduleType) => {
    setSchedule(nextSchedule);
    const matchingRoute = routes.find((r) => r.schedule === nextSchedule);
    if (matchingRoute) setRouteId(matchingRoute.id);
  };

  const toggleCustomDay = (dayIdx: number) => {
    setCustomDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort()
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCustomer || !productId) return;
    if (frequency === 'Custom' && customDays.length === 0) return;

    const resolvedRoute =
      routes.find((r) => r.id === routeId) ||
      routes.find((r) => r.schedule === schedule) ||
      routes[0];

    const existingSubs = getCustomerSubscriptions(currentCustomer);
    const nextSub: CustomerSubscription = {
      id:
        editingSubscription && !isNewSubscription
          ? editingSubscription.id
          : existingSubs.length === 0
          ? 'primary'
          : `sub-${Date.now()}`,
      productId,
      quantity: Math.max(1, quantity),
      schedule,
      routeId: resolvedRoute?.id || '',
      frequency,
      customDays: frequency === 'Custom' ? customDays : [],
      startDate: effectiveDate || getDateISO(0),
      paused: isPaused,
    };

    const nextSubs =
      editingSubscription && !isNewSubscription
        ? existingSubs.map((s) => (s.id === editingSubscription.id ? nextSub : s))
        : [...existingSubs, nextSub];

    onSaveSubscriptions(currentCustomer.id, nextSubs, effectiveDate || getDateISO(0));
    onClose();
  };

  const handleDelete = () => {
    if (!currentCustomer || !editingSubscription) return;
    const existingSubs = getCustomerSubscriptions(currentCustomer);
    const nextSubs = existingSubs.filter((s) => s.id !== editingSubscription.id);
    onSaveSubscriptions(currentCustomer.id, nextSubs, getDateISO(0));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#15803D]" />
            <h3 className="text-[17px] font-bold text-slate-900">
              {isNewSubscription || !editingSubscription
                ? 'Add New Subscription'
                : 'Change / Manage Subscription'}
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

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Customer */}
          {initialCustomer ? (
            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-3.5 py-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Customer
              </p>
              <p className="text-[14.5px] font-bold text-slate-900">{initialCustomer.name}</p>
            </div>
          ) : (
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Select Customer *
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] bg-white"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Product & Qty */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Product *
              </label>
              <select
                required
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[13.5px] bg-white"
              >
                <option value="">Select product…</option>
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.unit}) — {formatINR(p.price)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Qty *
              </label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px] font-bold text-center"
              />
            </div>
          </div>

          {/* Route Slot: Morning / Evening */}
          <div>
            <label className="block text-[12px] font-semibold text-slate-500 mb-1">
              Delivery Route (Morning / Evening) *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['Morning', 'Evening'] as ScheduleType[]).map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => handleScheduleChange(slot)}
                  className={`py-2.5 rounded-xl border text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    schedule === slot
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {slot === 'Morning' ? (
                    <Sun className="w-4 h-4" />
                  ) : (
                    <Moon className="w-4 h-4" />
                  )}
                  <span>{slot}</span>
                </button>
              ))}
            </div>
            {scheduleRoutes.length > 0 && (
              <select
                value={routeId}
                onChange={(e) => setRouteId(e.target.value)}
                className="mt-2 w-full border border-slate-200 rounded-xl px-3 py-2 text-[13px] bg-white text-slate-700"
              >
                {scheduleRoutes.map((r) => (
                  <option key={r.id} value={r.id}>
                    Route: {r.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Effective From Date */}
          <div>
            <label className="block text-[12px] font-semibold text-slate-500 mb-1">
              Effective From Date (Applies from this date) *
            </label>
            <input
              type="date"
              required
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[13.5px]"
            />
          </div>

          {/* Subscription Frequency */}
          <div>
            <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
              Subscription Schedule *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {SUBSCRIPTION_FREQUENCY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFrequency(opt.value)}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                    frequency === opt.value
                      ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <p className="text-[13px] font-bold">{opt.label}</p>
                  <p className="text-[10.5px] opacity-75">{opt.shortDesc}</p>
                </button>
              ))}
            </div>

            {frequency === 'Custom' && (
              <div className="mt-2.5">
                <p className="text-[11.5px] font-semibold text-slate-500 mb-1.5">
                  Select Delivery Days:
                </p>
                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAY_LABELS.map((lbl, idx) => {
                    const active = customDays.includes(idx);
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => toggleCustomDay(idx)}
                        className={`py-2 rounded-lg text-[11.5px] font-bold border cursor-pointer ${
                          active
                            ? 'bg-[#15803D] text-white border-[#15803D]'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
                {customDays.length === 0 && (
                  <p className="text-[11px] text-rose-600 mt-1">
                    Please pick at least one day.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Active / Paused */}
          <div className="flex items-center justify-between bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200/70">
            <div>
              <p className="text-[13px] font-bold text-slate-800">Subscription Status</p>
              <p className="text-[11px] text-slate-400">
                {isPaused ? 'Paused (no deliveries generated)' : 'Active'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-bold cursor-pointer ${
                isPaused
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {isPaused ? 'Paused' : 'Active'}
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {editingSubscription && !isNewSubscription && (
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-3 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-[13px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Remove</span>
              </button>
            )}
            <button
              type="submit"
              disabled={!productId || (frequency === 'Custom' && customDays.length === 0)}
              className="flex-1 py-3 rounded-xl bg-[#15803D] disabled:opacity-50 text-white text-[14px] font-bold cursor-pointer"
            >
              {isNewSubscription || !editingSubscription
                ? 'Create Subscription'
                : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
