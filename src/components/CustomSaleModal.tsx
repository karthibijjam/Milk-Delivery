import React, { useEffect, useState } from 'react';
import { Moon, ShoppingBag, Sun, X } from 'lucide-react';
import { Customer, DeliveryStatus, Product, ScheduleType } from '../types';
import { formatINR, getDateISO } from '../utils/format';

interface CustomSaleModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: Customer;
  products: Product[];
  onAddSale: (params: {
    customerId: string;
    productId: string;
    quantity: number;
    date: string;
    schedule: ScheduleType;
    status: DeliveryStatus;
    unitPrice: number;
  }) => void;
}

export const CustomSaleModal: React.FC<CustomSaleModalProps> = ({
  isOpen,
  onClose,
  customer,
  products,
  onAddSale,
}) => {
  const activeProducts = products.filter((p) => p.active);

  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState(0);
  const [date, setDate] = useState(getDateISO(0));
  const [schedule, setSchedule] = useState<ScheduleType>(customer.schedule || 'Morning');
  const [saleStatus, setSaleStatus] = useState<DeliveryStatus>('Delivered');

  useEffect(() => {
    if (!isOpen) return;
    const defaultProd =
      activeProducts.find((p) => p.id === customer.productId) || activeProducts[0];
    setProductId(defaultProd?.id || '');
    setUnitPrice(defaultProd?.price || 0);
    setQuantity(1);
    setDate(getDateISO(0));
    setSchedule(customer.schedule || 'Morning');
    setSaleStatus('Delivered');
  }, [isOpen, customer]);

  if (!isOpen) return null;

  const selectedProd = activeProducts.find((p) => p.id === productId);
  const subtotal = unitPrice * Math.max(1, quantity);
  const gstAmt = selectedProd?.gstRate
    ? +(subtotal * (selectedProd.gstRate / 100)).toFixed(2)
    : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId) return;
    onAddSale({
      customerId: customer.id,
      productId,
      quantity: Math.max(1, quantity),
      date,
      schedule,
      status: saleStatus,
      unitPrice,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#15803D]" />
            <div>
              <h3 className="text-[17px] font-bold text-slate-900">Add Custom Sale</h3>
              <p className="text-[11.5px] text-slate-400">
                Extra milk or products for {customer.name}
              </p>
            </div>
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
          <div>
            <label className="block text-[12px] font-semibold text-slate-500 mb-1">
              Product *
            </label>
            <select
              required
              value={productId}
              onChange={(e) => {
                const nextId = e.target.value;
                setProductId(nextId);
                const p = activeProducts.find((item) => item.id === nextId);
                if (p) setUnitPrice(p.price);
              }}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] bg-white"
            >
              {activeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.unit}) — {formatINR(p.price)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Quantity *
              </label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] font-bold"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Price per Unit (₹) *
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value) || 0))}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Slot
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['Morning', 'Evening'] as ScheduleType[]).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSchedule(slot)}
                    className={`py-2.5 rounded-xl border text-[12px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                      schedule === slot
                        ? 'bg-[#15803D] text-white border-[#15803D]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {slot === 'Morning' ? (
                      <Sun className="w-3.5 h-3.5" />
                    ) : (
                      <Moon className="w-3.5 h-3.5" />
                    )}
                    <span>{slot === 'Morning' ? 'AM' : 'PM'}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-slate-500 mb-1">
              Sale Status
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSaleStatus('Delivered')}
                className={`py-2.5 px-3 rounded-xl border text-[12.5px] font-semibold cursor-pointer ${
                  saleStatus === 'Delivered'
                    ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                Immediate (Delivered)
              </button>
              <button
                type="button"
                onClick={() => setSaleStatus('Pending')}
                className={`py-2.5 px-3 rounded-xl border text-[12.5px] font-semibold cursor-pointer ${
                  saleStatus === 'Pending'
                    ? 'bg-amber-50 border-amber-500 text-amber-800'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                Route Delivery (Pending)
              </button>
            </div>
          </div>

          <div className="bg-slate-900 text-white rounded-2xl px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-slate-300 uppercase font-semibold">Sale Total</p>
              {gstAmt > 0 && (
                <p className="text-[11px] text-slate-300">
                  Incl. {selectedProd?.gstRate}% GST ({formatINR(gstAmt)})
                </p>
              )}
            </div>
            <p className="text-[18px] font-extrabold text-emerald-300">
              {formatINR(subtotal + gstAmt)}
            </p>
          </div>

          <button
            type="submit"
            disabled={!productId}
            className="w-full py-3 rounded-xl bg-[#15803D] disabled:opacity-50 text-white text-[14px] font-bold cursor-pointer"
          >
            Add Custom Sale
          </button>
        </form>
      </div>
    </div>
  );
};
