import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpDown,
  FileSpreadsheet,
  MapPin,
  Moon,
  PauseCircle,
  Phone,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Customer, ScheduleType } from '../types';
import { formatINR } from '../utils/format';
import { getCustomerSubscriptions } from '../utils/subscription';
import { CustomerExcelImportModal } from '../components/CustomerExcelImportModal';

type CustFilter = 'all' | 'Morning' | 'Evening' | 'due' | 'advance' | 'vacation';

export const CustomersScreen: React.FC<{ isAdminSubpage?: boolean }> = ({
  isAdminSubpage = false,
}) => {
  const {
    customers,
    products,
    routes,
    orders,
    payments,
    places,
    addCustomer,
    updateCustomer,
    addPlace,
    quickGlanceFilter,
    setQuickGlanceFilter,
  } = useApp();

  const [filter, setFilter] = useState<CustFilter>('all');
  const [sortOrder, setSortOrder] = useState<'default' | 'az' | 'za'>('default');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [showAddModal, setShowAddModal] = useState(false);
  const { customerId } = useParams<{ customerId?: string }>();
  const navigate = useNavigate();
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // Edit customer form state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editSchedule, setEditSchedule] = useState<ScheduleType>('Morning');
  const [editProductId, setEditProductId] = useState('');
  const [editQty, setEditQty] = useState(1);

  useEffect(() => {
    if (customerId) {
      const found = customers.find((c) => c.id === customerId) || null;
      setEditingCustomer(found);
      if (found) {
        setEditName(found.name);
        setEditPhone(found.phone);
        setEditAddress(found.address);
        setEditSchedule(found.schedule);
        setEditProductId(found.productId || products[0]?.id || '');
        setEditQty(found.quantity);
      }
    } else {
      setEditingCustomer(null);
    }
  }, [customerId, customers, products]);

  // Add form state (Name*, Mobile Number*, Place, optional Address)
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [place, setPlace] = useState(places?.[0] || 'Bhadrachalam');
  const [showNewPlace, setShowNewPlace] = useState(false);
  const [newPlaceInput, setNewPlaceInput] = useState('');
  const [address, setAddress] = useState('');
  const [showExcelImport, setShowExcelImport] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  useEffect(() => {
    if (quickGlanceFilter) {
      setFilter(quickGlanceFilter);
      setQuickGlanceFilter(null);
    }
  }, [quickGlanceFilter, setQuickGlanceFilter]);

  const filteredCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (
        filter === 'Morning' &&
        !getCustomerSubscriptions(c).some((s) => !s.paused && s.schedule === 'Morning')
      ) {
        return false;
      }
      if (
        filter === 'Evening' &&
        !getCustomerSubscriptions(c).some((s) => !s.paused && s.schedule === 'Evening')
      ) {
        return false;
      }
      if (filter === 'due' && c.dueAmount <= 0) return false;
      if (filter === 'advance' && c.advanceAmount <= 0) return false;
      if (filter === 'vacation' && !c.isOnVacation) return false;
      if (q && !`${c.name} ${c.phone} ${c.place || ''} ${c.address}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sortOrder === 'az') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortOrder === 'za') {
      return [...list].sort((a, b) => b.name.localeCompare(a.name));
    }
    return list;
  }, [customers, filter, query, sortOrder]);

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    addCustomer({
      name: name.trim(),
      phone: phone.trim(),
      place: place || 'Bhadrachalam',
      address: address.trim(),
      routeId: '',
      schedule: 'Morning',
      productId: '',
      quantity: 1,
      dueAmount: 0,
      advanceAmount: 0,
      isOnVacation: false,
      active: true,
    });
    setName('');
    setPhone('');
    setAddress('');
    setShowAddModal(false);
  };

  return (
    <div className="bg-[#F4F8F5] min-h-full pb-24">
      <div className="sticky top-0 z-20 bg-[#F4F8F5]/95 backdrop-blur-sm px-4 pt-4 pb-2">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {isAdminSubpage && (
              <button
                type="button"
                onClick={() => navigate('/app/admin')}
                className="p-1.5 -ml-1.5 rounded-full text-slate-700 hover:bg-emerald-100/60 transition-colors cursor-pointer"
                aria-label="Back to Admin"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">
              Selling Customers
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowExcelImport(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[12.5px] font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D]" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#15803D] text-white text-[13px] font-semibold hover:bg-emerald-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Always-visible Search Bar + A-Z / Z-A Sort */}
        <div className="mb-2.5 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, mobile, place..."
              className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-[13.5px] focus:outline-none focus:border-[#15803D]"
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
          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) =>
                prev === 'default' ? 'az' : prev === 'az' ? 'za' : 'default'
              )
            }
            className={`shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-[12.5px] font-bold cursor-pointer ${
              sortOrder !== 'default'
                ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>
              {sortOrder === 'az' ? 'A → Z' : sortOrder === 'za' ? 'Z → A' : 'Sort'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: 'all', label: `All (${customers.length})` },
            { id: 'Morning', label: 'Morning' },
            { id: 'Evening', label: 'Evening' },
            { id: 'due', label: `Due (${customers.filter((c) => c.dueAmount > 0).length})` },
            { id: 'advance', label: `Advances (${customers.filter((c) => c.advanceAmount > 0).length})` },
            { id: 'vacation', label: 'On Vacation' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id as CustFilter)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-semibold border transition-colors cursor-pointer ${
                filter === t.id
                  ? 'bg-white text-[#15803D] border-[#15803D] shadow-sm'
                  : 'bg-white/80 text-slate-500 border-slate-200/80'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 space-y-2.5 mt-2">
        {filteredCustomers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-[13.5px] text-slate-400">
            No matching customers found.
          </div>
        ) : (
          <>
            {filteredCustomers.slice(0, visibleLimit).map((c) => {
              const prod = products.find((p) => p.id === c.productId);
              return (
                <div
                  key={c.id}
                  onClick={() =>
                    navigate(
                      isAdminSubpage ? `/app/admin/customers/${c.id}` : `/app/customers/${c.id}`
                    )
                  }
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)] hover:border-emerald-200 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[15.5px] font-bold text-slate-900 truncate">
                          {c.name}
                        </p>
                        {c.isOnVacation && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full">
                            <PauseCircle className="w-3 h-3" /> Vacation
                          </span>
                        )}
                      </div>
                      {c.place && (
                        <p className="text-[12px] font-semibold text-[#15803D] flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" />
                          <span>{c.place}</span>
                        </p>
                      )}
                      <p className="text-[12.5px] text-slate-500 mt-1 flex items-center gap-1.5">
                        {prod ? (
                          c.schedule === 'Morning' ? (
                            <Sun className="w-3.5 h-3.5 text-amber-500" />
                          ) : (
                            <Moon className="w-3.5 h-3.5 text-indigo-500" />
                          )
                        ) : null}
                        <span>
                          {prod ? `${prod.name} (${prod.unit}) × ${c.quantity}` : 'No subscription yet'}
                        </span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {c.dueAmount > 0 && (
                        <p className="text-[13.5px] font-bold text-rose-600">
                          Due {formatINR(c.dueAmount)}
                        </p>
                      )}
                      {c.advanceAmount > 0 && (
                        <p className="text-[12.5px] font-bold text-emerald-600">
                          Adv {formatINR(c.advanceAmount)}
                        </p>
                      )}
                      {c.dueAmount === 0 && c.advanceAmount === 0 && (
                        <p className="text-[12px] font-semibold text-slate-400">Settled</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 mt-2.5 pt-2.5 border-t border-slate-100 text-[12px] text-slate-400">
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{c.address || 'No address'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <Phone className="w-3.5 h-3.5" />
                      <span>{c.phone || 'No phone'}</span>
                    </span>
                  </div>
                </div>
              );
            })}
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

      {/* Add Customer Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleAddCustomer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up max-h-[85vh] overflow-y-auto"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[17px] font-bold text-slate-900">Add New Customer</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Customer full name"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[12px] font-semibold text-slate-500">
                    Place
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewPlace((s) => !s)}
                    className="text-[11.5px] font-bold text-[#15803D] cursor-pointer"
                  >
                    {showNewPlace ? 'Cancel' : '+ Add New Place'}
                  </button>
                </div>
                {showNewPlace ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPlaceInput}
                      onChange={(e) => setNewPlaceInput(e.target.value)}
                      placeholder="Enter new place name"
                      className="flex-1 border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = newPlaceInput.trim();
                        if (!clean) return;
                        addPlace(clean);
                        setPlace(clean);
                        setNewPlaceInput('');
                        setShowNewPlace(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#15803D] text-white text-[13px] font-bold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] bg-white focus:outline-none focus:border-[#15803D]"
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
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House no, street, landmark (optional)"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D] resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold hover:bg-emerald-700 cursor-pointer mt-2"
              >
                Create Customer Profile
              </button>
            </div>
          </form>
        </div>
      )}

      <CustomerExcelImportModal
        isOpen={showExcelImport}
        onClose={() => setShowExcelImport(false)}
        title="Import Selling Customers (Excel)"
        templateFilename="selling-customers-template.xlsx"
        onImport={(rows) => {
          const allPlaces = places && places.length > 0 ? places : ['Bhadrachalam', 'Sarapaka'];
          rows.forEach((r) => {
            const rawPlace = r.place.trim();
            const canonicalPlace =
              allPlaces.find((p) => p.toLowerCase() === rawPlace.toLowerCase()) ||
              rawPlace ||
              'Bhadrachalam';
            if (rawPlace) addPlace(canonicalPlace);
            addCustomer({
              name: r.name.trim(),
              phone: r.phone.trim(),
              place: canonicalPlace,
              address: r.address.trim(),
              routeId: '',
              schedule: 'Morning',
              productId: '',
              quantity: 1,
              dueAmount: 0,
              advanceAmount: 0,
              isOnVacation: false,
              active: true,
            });
          });
          setImportNotice(`Imported ${rows.length} selling customers from Excel.`);
          setTimeout(() => setImportNotice(null), 4000);
        }}
      />

      {importNotice && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-4 py-2.5 rounded-full text-[12.5px] font-semibold shadow-lg">
          {importNotice}
        </div>
      )}

      {/* Customer Profile / Edit & Lifetime Stats Modal */}
      {editingCustomer && (() => {
        const custOrders = orders.filter((o) => o.customerId === editingCustomer.id);
        const deliveredOrders = custOrders.filter((o) => o.status === 'Delivered');
        const lifetimeSales = deliveredOrders.reduce(
          (s, o) => s + o.unitPrice * o.quantity,
          0
        );
        const custPayments = payments.filter((p) => p.customerId === editingCustomer.id);
        const totalPaid = custPayments.reduce((s, p) => s + p.amount, 0);

        return (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() =>
            navigate(isAdminSubpage ? '/app/admin/customers' : '/app/customers')
          }
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editName.trim()) return;
              const route = routes.find((r) => r.schedule === editSchedule) || routes[0];
              updateCustomer({
                ...editingCustomer,
                name: editName.trim(),
                phone: editPhone.trim(),
                address: editAddress.trim(),
                schedule: editSchedule,
                routeId: route?.id || editingCustomer.routeId,
                productId: editProductId,
                quantity: Math.max(1, editQty),
              });
              navigate(isAdminSubpage ? '/app/admin/customers' : '/app/customers');
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up max-h-[90vh] overflow-y-auto"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-[18px] font-bold text-slate-900">
                  {editingCustomer.name}
                </h3>
                <p className="text-[12px] text-slate-400">Selling Customer Profile</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate(isAdminSubpage ? '/app/admin/customers' : '/app/customers')
                }
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Lifetime Sales & Receivables Summary */}
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-200/70">
                <p className="text-[11px] font-semibold text-rose-700 uppercase">
                  Pending to Collect
                </p>
                <p className="text-[18px] font-extrabold text-rose-600 mt-0.5">
                  {formatINR(editingCustomer.dueAmount)}
                </p>
                {editingCustomer.advanceAmount > 0 && (
                  <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                    Advance: {formatINR(editingCustomer.advanceAmount)}
                  </p>
                )}
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                <p className="text-[11px] font-semibold text-[#15803D] uppercase">
                  Lifetime Sales
                </p>
                <p className="text-[18px] font-extrabold text-[#15803D] mt-0.5">
                  {formatINR(lifetimeSales)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Paid: {formatINR(totalPaid)} • {deliveredOrders.length} deliveries
                </p>
              </div>
            </div>

            <div className="space-y-3">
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Schedule
                  </label>
                  <select
                    value={editSchedule}
                    onChange={(e) => setEditSchedule(e.target.value as ScheduleType)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px] bg-white"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Evening">Evening</option>
                  </select>
                </div>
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

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Daily Product
                  </label>
                  <select
                    value={editProductId}
                    onChange={(e) => setEditProductId(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px] bg-white"
                  >
                    {products.length === 0 ? (
                      <option value="">No products yet</option>
                    ) : (
                      products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.unit})
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Qty
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editQty}
                    onChange={(e) => setEditQty(Number(e.target.value))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[14px] font-bold text-center"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
                <div>
                  <p className="text-[14px] font-semibold text-slate-800">Vacation / Pause</p>
                  <p className="text-[12px] text-slate-400">
                    Pause daily deliveries temporarily
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const updated = {
                      ...editingCustomer,
                      isOnVacation: !editingCustomer.isOnVacation,
                    };
                    updateCustomer(updated);
                    setEditingCustomer(updated);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold cursor-pointer ${
                    editingCustomer.isOnVacation
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {editingCustomer.isOnVacation ? 'On Vacation' : 'Active'}
                </button>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14.5px] font-semibold cursor-pointer"
              >
                Save Customer Changes
              </button>
            </div>
          </form>
        </div>
        );
      })()}
    </div>
  );
};
