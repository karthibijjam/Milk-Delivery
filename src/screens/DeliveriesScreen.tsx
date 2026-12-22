import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bike,
  CheckSquare,
  ChevronRight,
  ListChecks,
  Moon,
  Route as RouteIcon,
  Search,
  SlidersHorizontal,
  SquarePen,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DeliveryOrder, DeliveryStatus, ScheduleType } from '../types';
import { getDateISO } from '../utils/format';
import { DateStepper } from '../components/DateStepper';

type StatusTab = 'Pending' | 'Delivered' | 'Rider Cancelled' | 'Customer Cancelled';

const STATUS_TABS: StatusTab[] = [
  'Pending',
  'Delivered',
  'Rider Cancelled',
  'Customer Cancelled',
];

export const DeliveriesScreen: React.FC = () => {
  const {
    orders,
    routes,
    products,
    updateOrderStatus,
    bulkUpdateOrderStatus,
    updateOrderItem,
    ensureOrdersForDate,
  } = useApp();
  const navigate = useNavigate();

  const [dateOffset, setDateOffset] = useState(0);
  const [statusTab, setStatusTab] = useState<StatusTab>('Pending');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Bulk selection mode
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Filter bottom sheet state (matches Screenshot 2)
  const [showFilters, setShowFilters] = useState(false);
  const [appliedSchedule, setAppliedSchedule] = useState<'All' | ScheduleType>('Morning');
  const [appliedRouteId, setAppliedRouteId] = useState<string | null>(null);
  const [draftSchedule, setDraftSchedule] = useState<'All' | ScheduleType>('Morning');
  const [draftRouteId, setDraftRouteId] = useState<string | null>(null);

  // Edit order modal
  const [editingOrder, setEditingOrder] = useState<DeliveryOrder | null>(null);
  const [editProductId, setEditProductId] = useState('');
  const [editQty, setEditQty] = useState(1);

  // Cancel reason modal
  const [cancellingOrder, setCancellingOrder] = useState<DeliveryOrder | null>(null);

  const selectedDateISO = getDateISO(dateOffset);

  const handleDateChange = (nextOffset: number) => {
    setDateOffset(nextOffset);
    ensureOrdersForDate(getDateISO(nextOffset));
    setSelectedIds([]);
  };

  const scheduleCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let morning = 0;
    let evening = 0;
    orders.forEach((o) => {
      if (o.date !== selectedDateISO) return;
      if (appliedRouteId && o.routeId !== appliedRouteId) return;
      if (q) {
        const hay = `${o.customerName} ${o.productName} ${o.agentName} ${o.routeName}`.toLowerCase();
        if (!hay.includes(q)) return;
      }
      if (o.schedule === 'Morning') morning += 1;
      else if (o.schedule === 'Evening') evening += 1;
    });
    return { morning, evening };
  }, [orders, selectedDateISO, appliedRouteId, searchQuery]);

  // Base orders filtered by date, search, schedule & route
  const baseFilteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (o.date !== selectedDateISO) return false;
      if (appliedSchedule !== 'All' && o.schedule !== appliedSchedule) return false;
      if (appliedRouteId && o.routeId !== appliedRouteId) return false;
      if (q) {
        const hay = `${o.customerName} ${o.productName} ${o.agentName} ${o.routeName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, selectedDateISO, appliedSchedule, appliedRouteId, searchQuery]);

  const counts = useMemo(() => {
    const map: Record<StatusTab, number> = {
      Pending: 0,
      Delivered: 0,
      'Rider Cancelled': 0,
      'Customer Cancelled': 0,
    };
    baseFilteredOrders.forEach((o) => {
      map[o.status] += 1;
    });
    return map;
  }, [baseFilteredOrders]);

  const visibleOrders = useMemo(
    () => baseFilteredOrders.filter((o) => o.status === statusTab),
    [baseFilteredOrders, statusTab]
  );

  const openFilters = () => {
    setDraftSchedule(appliedSchedule);
    setDraftRouteId(appliedRouteId);
    setShowFilters(true);
  };

  const applyFilters = () => {
    setAppliedSchedule(draftSchedule);
    setAppliedRouteId(draftRouteId);
    setShowFilters(false);
  };

  const clearFilters = () => {
    setDraftSchedule('All');
    setDraftRouteId(null);
    setAppliedSchedule('All');
    setAppliedRouteId(null);
    setShowFilters(false);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkAction = (status: DeliveryStatus) => {
    if (selectedIds.length === 0) return;
    bulkUpdateOrderStatus(selectedIds, status);
    setSelectedIds([]);
    setBulkMode(false);
  };

  const openEditModal = (order: DeliveryOrder) => {
    setEditingOrder(order);
    setEditProductId(order.productId || products[0]?.id || '');
    setEditQty(order.quantity);
  };

  const saveEditOrder = () => {
    if (!editingOrder) return;
    updateOrderItem(editingOrder.id, editProductId, editQty);
    setEditingOrder(null);
  };

  const hasActiveFilter = appliedSchedule !== 'All' || appliedRouteId !== null;

  return (
    <div className="bg-[#F4F8F5] min-h-full pb-24">
      {/* Top Bar */}
      <div className="sticky top-0 z-20 bg-[#F4F8F5]/95 backdrop-blur-sm px-4 pt-4 pb-2">
        <div className="flex items-center justify-between mb-3.5">
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Deliveries</h1>
          <button
            type="button"
            onClick={() => setShowSearch((s) => !s)}
            className="p-2 rounded-full text-slate-600 hover:bg-slate-200/60 transition-colors cursor-pointer"
            aria-label="Search deliveries"
          >
            <Search className="w-5 h-5" />
          </button>
        </div>

        {showSearch && (
          <div className="mb-3 relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer, product, or agent..."
              autoFocus
              className="w-full bg-white border border-slate-200 rounded-xl pl-3.5 pr-9 py-2 text-[13.5px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#15803D]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Controls Row: DateStepper + Bulk + Filter */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <DateStepper offsetDays={dateOffset} onChange={handleDateChange} />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setBulkMode((b) => !b);
                setSelectedIds([]);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[13px] font-semibold border transition-colors cursor-pointer ${
                bulkMode
                  ? 'bg-[#15803D] text-white border-[#15803D]'
                  : 'bg-[#ECFDF5] text-[#15803D] border-[#86EFAC]'
              }`}
            >
              <ListChecks className="w-4 h-4" />
              <span>Bulk</span>
            </button>

            <button
              type="button"
              onClick={openFilters}
              className={`relative p-2 rounded-xl border transition-colors cursor-pointer ${
                hasActiveFilter
                  ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              aria-label="Open filters"
            >
              <SlidersHorizontal className="w-4 h-4" />
              {hasActiveFilter && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#15803D]" />
              )}
            </button>
          </div>
        </div>

        {/* Morning / Evening Customer Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white border border-slate-200/80 mb-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <button
            type="button"
            onClick={() => {
              setAppliedSchedule('Morning');
              setSelectedIds([]);
            }}
            className={`py-2 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              appliedSchedule === 'Morning'
                ? 'bg-[#16A34A] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Sun className="w-4 h-4" />
            <span>Morning ({scheduleCounts.morning})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAppliedSchedule('Evening');
              setSelectedIds([]);
            }}
            className={`py-2 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              appliedSchedule === 'Evening'
                ? 'bg-[#16A34A] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Moon className="w-4 h-4" />
            <span>Evening ({scheduleCounts.evening})</span>
          </button>
        </div>

        {/* Status Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {STATUS_TABS.map((tab) => {
            const active = statusTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setStatusTab(tab);
                  setSelectedIds([]);
                }}
                className={`shrink-0 px-3.5 py-2 rounded-full text-[13px] font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-slate-800 border-slate-300 shadow-sm'
                    : 'bg-white/80 text-slate-500 border-slate-200/70 hover:text-slate-700'
                }`}
              >
                {tab} ({counts[tab]})
              </button>
            );
          })}
        </div>
      </div>

      {/* Bulk Select All Bar */}
      {bulkMode && visibleOrders.length > 0 && (
        <div className="mx-4 mt-1 mb-2.5 px-3.5 py-2 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
          <button
            type="button"
            onClick={() =>
              setSelectedIds(
                selectedIds.length === visibleOrders.length
                  ? []
                  : visibleOrders.map((o) => o.id)
              )
            }
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#15803D] cursor-pointer"
          >
            <CheckSquare className="w-4 h-4" />
            <span>
              {selectedIds.length === visibleOrders.length
                ? 'Deselect All'
                : `Select All (${visibleOrders.length})`}
            </span>
          </button>
          <span className="text-[12px] font-semibold text-slate-600">
            {selectedIds.length} selected
          </span>
        </div>
      )}

      {/* Delivery Cards */}
      <div className="px-4 space-y-3 mt-2">
        {visibleOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
            <p className="text-[14px] font-semibold text-slate-600">
              No {statusTab.toLowerCase()} deliveries
            </p>
            <p className="text-[12.5px] text-slate-400 mt-1">
              Try changing the date, status tab, or route filter.
            </p>
          </div>
        ) : (
          visibleOrders.map((order) => {
            const isSelected = selectedIds.includes(order.id);
            const badgeStyle =
              order.status === 'Pending'
                ? 'bg-amber-50 text-amber-700 border-amber-200/60'
                : order.status === 'Delivered'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                : 'bg-rose-50 text-rose-600 border-rose-200/60';

            return (
              <div
                key={order.id}
                className={`bg-white rounded-2xl border transition-all shadow-[0_1px_4px_rgba(15,23,42,0.03)] overflow-hidden ${
                  isSelected ? 'border-[#15803D] ring-2 ring-emerald-100' : 'border-slate-200/80'
                }`}
              >
                <div className="p-4 pb-3">
                  {/* Top Row: Customer Name + Edit */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {bulkMode && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(order.id)}
                          className="w-4 h-4 accent-[#15803D] rounded cursor-pointer shrink-0"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => navigate(`/app/admin/customers/${order.customerId}`)}
                        className="inline-flex items-center gap-1 text-[16px] font-bold text-[#15803D] hover:underline truncate cursor-pointer"
                      >
                        <span className="truncate">{order.customerName}</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditModal(order)}
                      className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                      aria-label="Edit order"
                    >
                      <SquarePen className="w-4.5 h-4.5" />
                    </button>
                  </div>

                  {/* Product + Status Pill */}
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <div className="flex items-center gap-1.5 text-[14px] font-medium text-slate-800">
                      {order.schedule === 'Morning' ? (
                        <Sun className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      )}
                      <span>
                        {order.productName} {order.productUnit.replace(/\s+/g, '')} - {order.quantity}
                      </span>
                    </div>
                    <span
                      className={`text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${badgeStyle}`}
                    >
                      {order.status}
                    </span>
                  </div>

                  {/* Route + Agent */}
                  <div className="flex items-center justify-between gap-2 mt-2.5 text-[12px] text-slate-400 font-medium">
                    <div className="flex items-center gap-1.5 truncate">
                      <RouteIcon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{order.routeName}</span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                      <Bike className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{order.agentName}</span>
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                {order.status === 'Pending' ? (
                  <div className="border-t border-slate-100 grid grid-cols-2 divide-x divide-slate-100">
                    <button
                      type="button"
                      onClick={() => setCancellingOrder(order)}
                      className="py-2.5 text-[13.5px] font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(order.id, 'Delivered')}
                      className="py-2.5 text-[13.5px] font-semibold text-[#15803D] hover:bg-emerald-50/60 transition-colors cursor-pointer"
                    >
                      Delivered
                    </button>
                  </div>
                ) : (
                  <div className="border-t border-slate-100 px-4 py-2 flex items-center justify-between bg-slate-50/60">
                    <span className="text-[12px] text-slate-400">
                      ₹{order.unitPrice * order.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(order.id, 'Pending')}
                      className="text-[12.5px] font-semibold text-[#15803D] hover:underline cursor-pointer"
                    >
                      Move to Pending
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bulk Floating Action Bar */}
      {bulkMode && selectedIds.length > 0 && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[398px] z-30 bg-slate-900 text-white rounded-2xl px-4 py-3 shadow-xl flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold">{selectedIds.length} selected</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkAction('Rider Cancelled')}
              className="px-3 py-1.5 rounded-xl bg-rose-500/90 hover:bg-rose-500 text-[12.5px] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleBulkAction('Delivered')}
              className="px-3.5 py-1.5 rounded-xl bg-[#16A34A] hover:bg-emerald-500 text-[12.5px] font-semibold cursor-pointer"
            >
              Mark Delivered
            </button>
          </div>
        </div>
      )}

      {/* Filters Bottom Sheet (Screenshot 2 exact layout) */}
      {showFilters && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setShowFilters(false)}
        >
          <div
            className="w-full max-w-[430px] bg-white rounded-t-3xl px-5 pt-3 pb-6 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-11 h-1 bg-slate-300 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-[18px] font-bold text-slate-900">Filters</h2>
              <button
                type="button"
                onClick={() => setShowFilters(false)}
                className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Schedule */}
            <div className="mt-4">
              <p className="text-[13px] font-medium text-slate-500 mb-2.5">Schedule</p>
              <div className="grid grid-cols-3 gap-2.5">
                {(['All', 'Morning', 'Evening'] as const).map((sched) => {
                  const active = draftSchedule === sched;
                  return (
                    <button
                      key={sched}
                      type="button"
                      onClick={() => setDraftSchedule(sched)}
                      className={`py-2.5 px-3 rounded-xl text-[13.5px] font-semibold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-50/70 border-[#15803D] text-[#15803D]'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {sched === 'Morning' && <Sun className="w-4 h-4" />}
                      {sched === 'Evening' && <Moon className="w-4 h-4" />}
                      <span>{sched}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Route */}
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[13px] font-medium text-slate-500">Route</p>
                <p className="text-[13px] text-slate-400 font-medium">
                  {routes.length} Routes
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {[...routes].reverse().map((route) => {
                  const selected = draftRouteId === route.id;
                  return (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() =>
                        setDraftRouteId(selected ? null : route.id)
                      }
                      className="w-full py-3 flex items-center gap-3.5 text-left cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          selected ? 'border-[#15803D]' : 'border-slate-300'
                        }`}
                      >
                        {selected && (
                          <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" />
                        )}
                      </span>
                      <div>
                        <p className="text-[15px] font-semibold text-slate-900 capitalize">
                          {route.name}
                        </p>
                        <p className="text-[12.5px] text-slate-500 flex items-center gap-1 mt-0.5">
                          {route.schedule === 'Evening' ? (
                            <Moon className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <Sun className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span>{route.schedule}</span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="grid grid-cols-2 gap-3 mt-6">
              <button
                type="button"
                onClick={clearFilters}
                className="py-3 rounded-full border border-[#15803D] text-[#15803D] text-[14.5px] font-semibold hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={applyFilters}
                className="py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold hover:bg-emerald-700 transition-colors shadow-sm cursor-pointer"
              >
                Apply Filter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Reason Sheet */}
      {cancellingOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setCancellingOrder(null)}
        >
          <div
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <h3 className="text-[16px] font-bold text-slate-900 mb-1">
              Cancel Delivery — {cancellingOrder.customerName}
            </h3>
            <p className="text-[13px] text-slate-500 mb-4">
              Select who cancelled today’s order:
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(cancellingOrder.id, 'Rider Cancelled', false);
                  setCancellingOrder(null);
                }}
                className="w-full py-3 px-4 rounded-xl border border-slate-200 text-left font-semibold text-[14px] text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Rider Cancelled
              </button>
              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(cancellingOrder.id, 'Customer Cancelled', false);
                  setCancellingOrder(null);
                }}
                className="w-full py-3 px-4 rounded-xl border border-slate-200 text-left font-semibold text-[14px] text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Customer Direct Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(cancellingOrder.id, 'Customer Cancelled', true);
                  setCancellingOrder(null);
                }}
                className="w-full py-3 px-4 rounded-xl border border-slate-200 text-left font-semibold text-[14px] text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Customer on Vacation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Order Modal */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setEditingOrder(null)}
        >
          <div
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[17px] font-bold text-slate-900">
                Edit Order — {editingOrder.customerName}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[12.5px] font-semibold text-slate-500 mb-1.5">
                  Product
                </label>
                <select
                  value={editProductId}
                  onChange={(e) => setEditProductId(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-slate-800 bg-white focus:outline-none focus:border-[#15803D]"
                >
                  {products.length === 0 ? (
                    <option value="">No products available</option>
                  ) : (
                    products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.unit}) — ₹{p.price}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-slate-500 mb-1.5">
                  Quantity
                </label>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setEditQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 rounded-xl border border-slate-200 text-[18px] font-bold text-slate-700 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="text-[18px] font-bold text-slate-900 w-8 text-center">
                    {editQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditQty((q) => q + 1)}
                    className="w-10 h-10 rounded-xl border border-slate-200 text-[18px] font-bold text-slate-700 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={saveEditOrder}
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
