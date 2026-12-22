import React, { createContext, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import {
  AppUser,
  Customer,
  CustomerSubscription,
  DairyProfile,
  DeliveryAgent,
  DeliveryOrder,
  DeliveryStatus,
  FarmerPaymentRecord,
  GeneratedBill,
  MilkPurchase,
  PaymentRecord,
  Product,
  PurchasingCustomer,
  Route,
  ScheduleType,
  TabId,
} from '../types';
import { EMPTY_PROFILE } from '../data/seedData';
import { getDateISO } from '../utils/format';
import {
  getCustomerSubscriptions,
  isSingleSubscriptionActiveOnDate,
  isSubscriptionActiveOnDate,
} from '../utils/subscription';
import { supabase, supabaseAdminSignUpClient } from '../lib/supabase';

interface AppState {
  profile: DairyProfile;
  products: Product[];
  agents: DeliveryAgent[];
  routes: Route[];
  users: AppUser[];
  currentUserId: string;
  isAuthenticated: boolean;
  customers: Customer[];
  orders: DeliveryOrder[];
  payments: PaymentRecord[];
  farmerPayments: FarmerPaymentRecord[];
  purchases: MilkPurchase[];
  purchasingCustomers: PurchasingCustomer[];
  generatedBills: GeneratedBill[];
  places: string[];
  baseMonthBill: number;
}

interface AppContextValue extends AppState {
  currentUser: AppUser;
  authLoading: boolean;
  session: Session | null;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; needsConfirmation?: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateOrderStatus: (orderId: string, status: DeliveryStatus, isVacation?: boolean) => void;
  bulkUpdateOrderStatus: (orderIds: string[], status: DeliveryStatus) => void;
  updateOrderItem: (orderId: string, productId: string, quantity: number) => void;
  recordPayment: (
    customerId: string,
    amount: number,
    mode: 'Cash' | 'UPI' | 'Bank',
    note?: string,
    date?: string
  ) => void;
  addCustomer: (customer: Omit<Customer, 'id'>) => void;
  updateCustomer: (customer: Customer) => void;
  deleteCustomer: (customerId: string) => void;
  saveCustomerSubscriptions: (
    customerId: string,
    subscriptions: CustomerSubscription[],
    effectiveFromDate?: string
  ) => void;
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (product: Product) => void;
  addRoute: (route: Omit<Route, 'id'>) => void;
  updateRoute: (route: Route) => void;
  addAgent: (agent: Omit<DeliveryAgent, 'id'>) => void;
  updateAgent: (agent: DeliveryAgent) => void;
  addSpotOrder: (params: {
    customerId: string;
    productId: string;
    quantity: number;
    date: string;
    schedule: ScheduleType;
    status?: DeliveryStatus;
    unitPrice?: number;
  }) => void;
  addPurchase: (purchase: Omit<MilkPurchase, 'id'>) => void;
  updatePurchase: (purchase: MilkPurchase) => void;
  deletePurchase: (purchaseId: string) => void;
  togglePurchasePaid: (purchaseId: string) => void;
  addPurchasingCustomer: (pc: Omit<PurchasingCustomer, 'id'>) => void;
  updatePurchasingCustomer: (pc: PurchasingCustomer) => void;
  deletePurchasingCustomer: (farmerId: string) => void;
  addPlace: (place: string) => void;
  recordFarmerPayment: (
    farmerId: string,
    amount: number,
    mode: 'Cash' | 'UPI' | 'Bank',
    note?: string,
    date?: string
  ) => void;
  addUser: (user: Omit<AppUser, 'id'> & { password?: string }) => Promise<{ ok: boolean; error?: string }>;
  updateUser: (user: AppUser) => void;
  resetUserPassword: (params: {
    userId: string;
    email: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string; message?: string }>;
  updateOwnProfile: (params: {
    name: string;
    phone: string;
    email: string;
    avatarUrl?: string;
    newPassword?: string;
  }) => Promise<{ ok: boolean; error?: string; message?: string }>;
  switchCurrentUser: (userId: string) => void;
  updateProfile: (profile: DairyProfile) => void;
  ensureOrdersForDate: (dateISO: string) => void;
  quickGlanceFilter: 'due' | 'advance' | null;
  setQuickGlanceFilter: (f: 'due' | 'advance' | null) => void;
  dbConnected: boolean;
  dbError: string | null;
  clearDbError: () => void;
}

const STORAGE_KEY = 'bijjam_farms_state_v4';

const defaultState: AppState = {
  profile: EMPTY_PROFILE,
  products: [],
  agents: [],
  routes: [],
  users: [],
  currentUserId: '',
  isAuthenticated: false,
  customers: [],
  orders: [],
  payments: [],
  farmerPayments: [],
  purchases: [],
  purchasingCustomers: [],
  generatedBills: [],
  places: ['Bhadrachalam', 'Sarapaka'],
  baseMonthBill: 0,
};

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppState;
        if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.orders)) {
          if (parsed.profile?.farmName === 'Karthikeya Dairy Farm') {
            parsed.profile = { ...parsed.profile, farmName: 'Bijjam Farms', brandName: 'Bijjam Farms' };
          }
          parsed.profile = { ...EMPTY_PROFILE, ...parsed.profile };
          if (!Array.isArray(parsed.users)) {
            parsed.users = [];
          }
          if (!Array.isArray(parsed.purchases)) {
            parsed.purchases = [];
          }
          if (!Array.isArray(parsed.purchasingCustomers)) {
            parsed.purchasingCustomers = [];
          }
          parsed.isAuthenticated = supabase ? false : Boolean(parsed.isAuthenticated);
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return defaultState;
  });

  const [dbConnected, setDbConnected] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const clearDbError = () => setDbError(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));

  const location = useLocation();
  const navigate = useNavigate();
  const validTabs: TabId[] = ['home', 'deliveries', 'bills', 'purchase', 'admin'];
  const pathSeg = location.pathname.split('/')[2] as TabId | undefined;
  const activeTab: TabId = pathSeg && validTabs.includes(pathSeg) ? pathSeg : 'home';
  const setActiveTab = (tab: TabId) => {
    navigate(`/app/${tab}`);
  };
  const [quickGlanceFilter, setQuickGlanceFilter] = useState<'due' | 'advance' | null>(null);

  // Listen to Supabase Auth session changes
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setState((prev) => ({
        ...prev,
        isAuthenticated: Boolean(data.session),
      }));
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setState((prev) => ({
        ...prev,
        isAuthenticated: Boolean(nextSession),
      }));
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Hydrate from Supabase when authenticated (and seed if fresh)
  useEffect(() => {
    if (!supabase || !session) return;
    let cancelled = false;

    async function loadFromSupabase() {
      if (!supabase) return;
      const { data: profRows, error: profErr } = await supabase
        .from('dairy_profile')
        .select('*')
        .limit(1);

      if (profErr) {
        console.warn('Supabase load error:', profErr.message);
        return;
      }

      const [usersRes, prodRes, agentRes, routeRes, custRes, ordRes, payRes, purRes, pCustRes, genBillsRes] =
        await Promise.all([
          supabase.from('app_users').select('*'),
          supabase.from('products').select('*'),
          supabase.from('delivery_agents').select('*'),
          supabase.from('routes').select('*'),
          supabase.from('customers').select('*'),
          supabase.from('delivery_orders').select('*'),
          supabase.from('payments').select('*').order('created_at', { ascending: false }),
          supabase.from('milk_purchases').select('*').order('created_at', { ascending: false }),
          supabase.from('purchasing_customers').select('*').order('created_at', { ascending: false }),
          supabase.from('generated_bills').select('*').order('period_start', { ascending: false }),
        ]);

      if (cancelled) return;

      const p = profRows?.[0];
      setState((prev) => ({
        ...prev,
        profile: p
          ? {
            farmName: p.farm_name,
            brandName: p.brand_name,
            registeredEntityName: p.registered_entity_name || '',
            gstNumber: p.gst_number || '',
            ownerName: p.owner_name,
            phone: p.phone,
            address: p.address,
            logoUrl: p.logo_url || '/bijjam-farms-logo.jpg',
          }
          : prev.profile,
        baseMonthBill: p ? Number(p.base_month_bill ?? 0) : 0,
        users:
          usersRes.data?.map((u) => ({
            id: u.id,
            name: u.name,
            phone: u.phone,
            email: u.email || '',
            avatarUrl: u.avatar_url || '',
            role: u.role,
            active: u.active,
          })) || prev.users,
        products:
          prodRes.data?.map((pr) => ({
            id: pr.id,
            name: pr.name,
            unit: pr.unit,
            price: Number(pr.price),
            hsnCode: pr.hsn_code || '0401',
            gstRate: Number(pr.gst_rate ?? 0),
            active: pr.active,
          })) || prev.products,
        agents:
          agentRes.data?.map((a) => ({
            id: a.id,
            name: a.name,
            phone: a.phone,
            active: a.active,
          })) || prev.agents,
        routes:
          routeRes.data?.map((r) => ({
            id: r.id,
            name: r.name,
            schedule: r.schedule,
            agentId: r.agent_id,
          })) || prev.routes,
        customers:
          custRes.data?.map((c) => {
            const existingLocal = prev.customers.find((pc) => pc.id === c.id);
            return {
              id: c.id,
              name: c.name,
              phone: c.phone,
              place: existingLocal?.place,
              address: c.address,
              routeId: c.route_id,
              schedule: c.schedule,
              productId: c.product_id,
              quantity: Number(c.quantity),
              subscriptionFrequency: c.subscription_frequency || 'Daily',
              subscriptionDays: Array.isArray(c.subscription_days) ? c.subscription_days : [],
              subscriptionStartDate: c.subscription_start_date || undefined,
              subscriptions: existingLocal?.subscriptions,
              dueAmount: Number(c.due_amount),
              advanceAmount: Number(c.advance_amount),
              isOnVacation: c.is_on_vacation,
              active: c.active,
            };
          }) || prev.customers,
        orders:
          ordRes.data?.map((o) => ({
            id: o.id,
            date: o.order_date,
            customerId: o.customer_id,
            customerName: o.customer_name,
            productId: o.product_id,
            productName: o.product_name,
            productUnit: o.product_unit,
            quantity: Number(o.quantity),
            unitPrice: Number(o.unit_price),
            schedule: o.schedule,
            routeId: o.route_id,
            routeName: o.route_name,
            agentId: o.agent_id,
            agentName: o.agent_name,
            status: o.status,
            isVacationCancel: o.is_vacation_cancel,
          })) || prev.orders,
        payments:
          payRes.data?.map((py) => ({
            id: py.id,
            customerId: py.customer_id,
            customerName: py.customer_name,
            amount: Number(py.amount),
            date: py.payment_date,
            mode: py.mode,
            note: py.note || undefined,
          })) || prev.payments,
        purchases:
          purRes.data?.map((pu) => ({
            id: pu.id,
            date: pu.purchase_date,
            farmerId: pu.farmer_id || undefined,
            farmerName: pu.farmer_name,
            farmerPhone: pu.farmer_phone || '',
            milkType: pu.milk_type,
            schedule: pu.schedule,
            quantityLitres: Number(pu.quantity_litres),
            fatPercent: pu.fat_percent !== null ? Number(pu.fat_percent) : undefined,
            ratePerLitre: Number(pu.rate_per_litre),
            totalAmount: Number(pu.total_amount),
            paymentStatus: pu.payment_status,
          })) || prev.purchases,
        purchasingCustomers:
          pCustRes.data?.map((pc) => {
            const existingLocal = prev.purchasingCustomers.find((f) => f.id === pc.id);
            return {
              id: pc.id,
              farmerCode: pc.farmer_code ?? existingLocal?.farmerCode,
              name: pc.name,
              phone: pc.phone || '',
              place: pc.place ?? existingLocal?.place,
              address: pc.address || '',
              milkType: pc.milk_type,
              defaultRate: Number(pc.default_rate ?? 0),
              schedule: pc.schedule,
              active: pc.active,
            };
          }) || prev.purchasingCustomers,
        generatedBills:
          genBillsRes.data?.map((gb) => ({
            id: gb.id,
            billType: gb.bill_type,
            entityId: gb.entity_id,
            entityName: gb.entity_name,
            entityCode: gb.entity_code || undefined,
            entityPhone: gb.entity_phone || undefined,
            periodKey: gb.period_key,
            periodLabel: gb.period_label,
            periodStart: gb.period_start,
            periodEnd: gb.period_end,
            itemCount: Number(gb.item_count ?? 0),
            totalQty: Number(gb.total_qty ?? 0),
            totalAmount: Number(gb.total_amount ?? 0),
            generatedAt: gb.generated_at,
          })) || prev.generatedBills || [],
      }));
      setDbConnected(true);

      // One-time automatic backfill: if this device has farmerCode/place in localStorage
      // that wasn't saved to Supabase previously, sync it up now so all devices see it.
      if (supabase && pCustRes.data?.length) {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          const localList: PurchasingCustomer[] = raw
            ? JSON.parse(raw)?.purchasingCustomers || []
            : [];
          if (localList.length > 0) {
            const client = supabase;
            pCustRes.data.forEach((pc) => {
              const local = localList.find((f) => f.id === pc.id);
              if (!local) return;
              const needsCode = !pc.farmer_code && Boolean(local.farmerCode);
              const needsPlace = !pc.place && Boolean(local.place);
              if (needsCode || needsPlace) {
                client
                  .from('purchasing_customers')
                  .update({
                    farmer_code: pc.farmer_code ?? local.farmerCode ?? null,
                    place: pc.place ?? local.place ?? null,
                  })
                  .eq('id', pc.id)
                  .then(({ error }) => {
                    if (error) setDbError(error.message);
                  });
              }
            });
          }
        } catch {
          // ignore localStorage read errors
        }
      }
    }

    loadFromSupabase();
    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    const todayISO = getDateISO(0);
    const needsGeneration = state.customers.some(
      (c) =>
        isSubscriptionActiveOnDate(c, todayISO) &&
        !state.orders.some(
          (o) =>
            o.date === todayISO &&
            o.customerId === c.id &&
            o.id.startsWith('ord-')
        )
    );
    if (needsGeneration) {
      ensureOrdersForDate(todayISO);
    }
  }, [state.orders, state.customers]);

  useEffect(() => {
    if (state.profile.farmName === 'Karthikeya Dairy Farm') {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, farmName: 'Bijjam Farms', brandName: 'Bijjam Farms' },
      }));
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Keep browser tab title and favicon synced with business profile
  useEffect(() => {
    document.title = `${state.profile.farmName || 'Bijjam Farms'} — Natural • Pure • Organic`;
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) {
      iconLink.href = state.profile.logoUrl || '/bijjam-farms-logo.jpg';
    }
  }, [state.profile.farmName, state.profile.logoUrl]);

  const getOrderTotalWithGst = (
    productId: string,
    unitPrice: number,
    quantity: number
  ) => {
    const matched = state.products.find((p) => p.id === productId);
    const gstRate = matched?.gstRate ?? 0;
    const base = unitPrice * quantity;
    return +(base + base * (gstRate / 100)).toFixed(2);
  };

  const applyDeliveryBalanceDelta = (
    customers: Customer[],
    customerId: string,
    delta: number
  ): { nextCustomers: Customer[]; updatedCustomer?: Customer } => {
    if (delta === 0) return { nextCustomers: customers };
    let updatedCustomer: Customer | undefined;
    const nextCustomers = customers.map((c) => {
      if (c.id !== customerId) return c;
      let due = c.dueAmount;
      let adv = c.advanceAmount;
      if (delta > 0) {
        const usedAdv = Math.min(adv, delta);
        adv = +(adv - usedAdv).toFixed(2);
        due = +(due + (delta - usedAdv)).toFixed(2);
      } else {
        const refund = Math.abs(delta);
        if (due >= refund) {
          due = +(due - refund).toFixed(2);
        } else {
          const leftover = refund - due;
          due = 0;
          adv = +(adv + leftover).toFixed(2);
        }
      }
      updatedCustomer = { ...c, dueAmount: due, advanceAmount: adv };
      return updatedCustomer;
    });
    return { nextCustomers, updatedCustomer };
  };

  const updateOrderStatus = (
    orderId: string,
    status: DeliveryStatus,
    isVacation = false
  ) => {
    const existing = state.orders.find((o) => o.id === orderId);
    if (!existing) return;
    const isVac = status === 'Customer Cancelled' ? isVacation : false;

    const wasDelivered = existing.status === 'Delivered';
    const willBeDelivered = status === 'Delivered';
    const orderVal = getOrderTotalWithGst(
      existing.productId,
      existing.unitPrice,
      existing.quantity
    );
    const delta = !wasDelivered && willBeDelivered ? orderVal : wasDelivered && !willBeDelivered ? -orderVal : 0;

    const { nextCustomers, updatedCustomer } = applyDeliveryBalanceDelta(
      state.customers,
      existing.customerId,
      delta
    );

    setState((prev) => ({
      ...prev,
      customers: nextCustomers,
      orders: prev.orders.map((o) =>
        o.id === orderId ? { ...o, status, isVacationCancel: isVac } : o
      ),
    }));

    supabase
      ?.from('delivery_orders')
      .update({ status, is_vacation_cancel: isVac })
      .eq('id', orderId)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });

    if (updatedCustomer) {
      supabase
        ?.from('customers')
        .update({
          due_amount: updatedCustomer.dueAmount,
          advance_amount: updatedCustomer.advanceAmount,
        })
        .eq('id', updatedCustomer.id)
        .then(({ error }) => {
          if (error) setDbError(error.message);
        });
    }
  };

  const bulkUpdateOrderStatus = (orderIds: string[], status: DeliveryStatus) => {
    const idSet = new Set(orderIds);
    const willBeDelivered = status === 'Delivered';

    let nextCustomers = state.customers;
    const changedCustomerIds = new Set<string>();

    state.orders.forEach((o) => {
      if (!idSet.has(o.id)) return;
      const wasDelivered = o.status === 'Delivered';
      const orderVal = getOrderTotalWithGst(o.productId, o.unitPrice, o.quantity);
      const delta = !wasDelivered && willBeDelivered ? orderVal : wasDelivered && !willBeDelivered ? -orderVal : 0;
      if (delta !== 0) {
        const res = applyDeliveryBalanceDelta(nextCustomers, o.customerId, delta);
        nextCustomers = res.nextCustomers;
        changedCustomerIds.add(o.customerId);
      }
    });

    setState((prev) => ({
      ...prev,
      customers: nextCustomers,
      orders: prev.orders.map((o) =>
        idSet.has(o.id) ? { ...o, status, isVacationCancel: false } : o
      ),
    }));

    supabase
      ?.from('delivery_orders')
      .update({ status, is_vacation_cancel: false })
      .in('id', orderIds)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });

    changedCustomerIds.forEach((cid) => {
      const cust = nextCustomers.find((c) => c.id === cid);
      if (cust) {
        supabase
          ?.from('customers')
          .update({ due_amount: cust.dueAmount, advance_amount: cust.advanceAmount })
          .eq('id', cid)
          .then(({ error }) => {
            if (error) setDbError(error.message);
          });
      }
    });
  };

  const updateOrderItem = (orderId: string, productId: string, quantity: number) => {
    const existing = state.orders.find((o) => o.id === orderId);
    const prod = state.products.find((p) => p.id === productId);
    if (!existing || !prod) return;
    const qty = Math.max(1, quantity);

    const delta =
      existing.status === 'Delivered'
        ? getOrderTotalWithGst(prod.id, prod.price, qty) -
        getOrderTotalWithGst(existing.productId, existing.unitPrice, existing.quantity)
        : 0;
    const { nextCustomers, updatedCustomer } = applyDeliveryBalanceDelta(
      state.customers,
      existing.customerId,
      delta
    );

    setState((prev) => ({
      ...prev,
      customers: nextCustomers,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
            ...o,
            productId: prod.id,
            productName: prod.name,
            productUnit: prod.unit,
            unitPrice: prod.price,
            quantity: qty,
          }
          : o
      ),
    }));
    supabase
      ?.from('delivery_orders')
      .update({
        product_id: prod.id,
        product_name: prod.name,
        product_unit: prod.unit,
        unit_price: prod.price,
        quantity: qty,
      })
      .eq('id', orderId)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
    if (updatedCustomer) {
      supabase
        ?.from('customers')
        .update({
          due_amount: updatedCustomer.dueAmount,
          advance_amount: updatedCustomer.advanceAmount,
        })
        .eq('id', updatedCustomer.id)
        .then(({ error }) => {
          if (error) setDbError(error.message);
        });
    }
  };

  const recordPayment = (
    customerId: string,
    amount: number,
    mode: 'Cash' | 'UPI' | 'Bank',
    note?: string,
    date?: string
  ) => {
    if (amount <= 0) return;
    const customer = state.customers.find((c) => c.id === customerId);
    if (!customer) return;

    let newDue = +(customer.dueAmount - amount).toFixed(2);
    let newAdvance = customer.advanceAmount;
    if (newDue < 0) {
      newAdvance = +(newAdvance + Math.abs(newDue)).toFixed(2);
      newDue = 0;
    }

    const payment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      customerId,
      customerName: customer.name,
      amount,
      date: date || getDateISO(0),
      mode,
      note,
    };

    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === customerId ? { ...c, dueAmount: newDue, advanceAmount: newAdvance } : c
      ),
      payments: [payment, ...prev.payments],
    }));

    supabase
      ?.from('customers')
      .update({ due_amount: newDue, advance_amount: newAdvance })
      .eq('id', customerId)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
    supabase
      ?.from('payments')
      .insert({
        id: payment.id,
        customer_id: payment.customerId,
        customer_name: payment.customerName,
        amount: payment.amount,
        payment_date: payment.date,
        mode: payment.mode,
        note: payment.note || null,
      })
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const addCustomer = (cust: Omit<Customer, 'id'>) => {
    const newId = `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newCust: Customer = { ...cust, id: newId };
    const prod = state.products.find((p) => p.id === cust.productId);
    const route = state.routes.find((r) => r.id === cust.routeId);
    const agent = state.agents.find((a) => a.id === route?.agentId);
    const today = getDateISO(0);

    const newOrder: DeliveryOrder | null =
      !cust.isOnVacation && cust.active && prod && route && agent
        ? {
          id: `ord-${today}-${newId}`,
          date: today,
          customerId: newId,
          customerName: cust.name,
          productId: prod.id,
          productName: prod.name,
          productUnit: prod.unit,
          quantity: cust.quantity,
          unitPrice: prod.price,
          schedule: cust.schedule,
          routeId: route.id,
          routeName: route.name,
          agentId: agent.id,
          agentName: agent.name,
          status: 'Pending',
        }
        : null;

    setState((prev) => ({
      ...prev,
      customers: [newCust, ...prev.customers],
      orders: newOrder ? [newOrder, ...prev.orders] : prev.orders,
    }));

    supabase
      ?.from('customers')
      .insert({
        id: newCust.id,
        name: newCust.name,
        phone: newCust.phone,
        address: newCust.address,
        route_id: newCust.routeId || null,
        schedule: newCust.schedule,
        product_id: newCust.productId || null,
        quantity: newCust.quantity,
        subscription_frequency: newCust.subscriptionFrequency || 'Daily',
        subscription_days: newCust.subscriptionDays || [],
        subscription_start_date: newCust.subscriptionStartDate || null,
        due_amount: newCust.dueAmount,
        advance_amount: newCust.advanceAmount,
        is_on_vacation: newCust.isOnVacation,
        active: newCust.active,
      })
      .then(({ error }) => {
        if (error) {
          setDbError(error.message);
          return;
        }
        if (newOrder) {
          supabase
            ?.from('delivery_orders')
            .insert({
              id: newOrder.id,
              order_date: newOrder.date,
              customer_id: newOrder.customerId,
              customer_name: newOrder.customerName,
              product_id: newOrder.productId || null,
              product_name: newOrder.productName,
              product_unit: newOrder.productUnit,
              quantity: newOrder.quantity,
              unit_price: newOrder.unitPrice,
              schedule: newOrder.schedule,
              route_id: newOrder.routeId || null,
              route_name: newOrder.routeName,
              agent_id: newOrder.agentId || null,
              agent_name: newOrder.agentName,
              status: newOrder.status,
              is_vacation_cancel: false,
            })
            .then(({ error: ordErr }) => {
              if (ordErr) setDbError(ordErr.message);
            });
        }
      });
  };

  const deleteCustomer = (customerId: string) => {
    setState((prev) => ({
      ...prev,
      customers: prev.customers.filter((c) => c.id !== customerId),
      orders: prev.orders.filter((o) => o.customerId !== customerId),
      payments: prev.payments.filter((p) => p.customerId !== customerId),
    }));
    supabase
      ?.from('customers')
      .delete()
      .eq('id', customerId)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const updateCustomer = (updated: Customer) => {
    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === updated.id ? updated : c)),
    }));
    supabase
      ?.from('customers')
      .update({
        name: updated.name,
        phone: updated.phone,
        address: updated.address,
        route_id: updated.routeId || null,
        schedule: updated.schedule,
        product_id: updated.productId || null,
        quantity: updated.quantity,
        subscription_frequency: updated.subscriptionFrequency || 'Daily',
        subscription_days: updated.subscriptionDays || [],
        subscription_start_date: updated.subscriptionStartDate || null,
        due_amount: updated.dueAmount,
        advance_amount: updated.advanceAmount,
        is_on_vacation: updated.isOnVacation,
        active: updated.active,
      })
      .eq('id', updated.id)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const addProduct = (product: Omit<Product, 'id'>) => {
    const newProd: Product = { ...product, id: `p-${Date.now()}` };
    setState((prev) => ({ ...prev, products: [...prev.products, newProd] }));
    supabase
      ?.from('products')
      .insert({
        id: newProd.id,
        name: newProd.name,
        unit: newProd.unit,
        price: newProd.price,
        hsn_code: newProd.hsnCode || '0401',
        gst_rate: newProd.gstRate ?? 0,
        active: newProd.active,
      })
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const updateProduct = (product: Product) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === product.id ? product : p)),
    }));
    supabase
      ?.from('products')
      .update({
        name: product.name,
        unit: product.unit,
        price: product.price,
        hsn_code: product.hsnCode || '0401',
        gst_rate: product.gstRate ?? 0,
        active: product.active,
      })
      .eq('id', product.id)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const addRoute = (route: Omit<Route, 'id'>) => {
    const newRoute: Route = { ...route, id: `r-${Date.now()}` };
    setState((prev) => ({ ...prev, routes: [...prev.routes, newRoute] }));
    supabase
      ?.from('routes')
      .insert({
        id: newRoute.id,
        name: newRoute.name,
        schedule: newRoute.schedule,
        agent_id: newRoute.agentId || null,
      })
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const updateRoute = (route: Route) => {
    setState((prev) => ({
      ...prev,
      routes: prev.routes.map((r) => (r.id === route.id ? route : r)),
    }));
    supabase
      ?.from('routes')
      .update({
        name: route.name,
        schedule: route.schedule,
        agent_id: route.agentId || null,
      })
      .eq('id', route.id)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const addAgent = (agent: Omit<DeliveryAgent, 'id'>) => {
    const newAgent: DeliveryAgent = { ...agent, id: `a-${Date.now()}` };
    setState((prev) => ({ ...prev, agents: [...prev.agents, newAgent] }));
    supabase?.from('delivery_agents').insert(newAgent).then(({ error }) => {
      if (error) setDbError(error.message);
    });
  };

  const updateAgent = (agent: DeliveryAgent) => {
    setState((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => (a.id === agent.id ? agent : a)),
    }));
    supabase
      ?.from('delivery_agents')
      .update({ name: agent.name, phone: agent.phone, active: agent.active })
      .eq('id', agent.id)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const addSpotOrder = (params: {
    customerId: string;
    productId: string;
    quantity: number;
    date: string;
    schedule: ScheduleType;
    status?: DeliveryStatus;
    unitPrice?: number;
  }) => {
    const cust = state.customers.find((c) => c.id === params.customerId);
    const prod = state.products.find((p) => p.id === params.productId);
    if (!cust || !prod) return;
    const route =
      state.routes.find((r) => r.id === cust.routeId) ||
      state.routes.find((r) => r.schedule === params.schedule) ||
      state.routes[0];
    const agent =
      (route ? state.agents.find((a) => a.id === route.agentId) : undefined) ||
      state.agents[0];

    const orderStatus: DeliveryStatus = params.status || 'Pending';
    const spotOrder: DeliveryOrder = {
      id: `spot-${Date.now()}`,
      date: params.date,
      customerId: cust.id,
      customerName: cust.name,
      productId: prod.id,
      productName: prod.name,
      productUnit: prod.unit,
      quantity: Math.max(1, params.quantity),
      unitPrice: params.unitPrice ?? prod.price,
      schedule: params.schedule,
      routeId: route?.id || '',
      routeName: route?.name || 'Spot Delivery',
      agentId: agent?.id || '',
      agentName: agent?.name || 'Unassigned',
      status: orderStatus,
    };

    const balanceDelta =
      orderStatus === 'Delivered'
        ? getOrderTotalWithGst(spotOrder.productId, spotOrder.unitPrice, spotOrder.quantity)
        : 0;
    const { nextCustomers, updatedCustomer } = applyDeliveryBalanceDelta(
      state.customers,
      cust.id,
      balanceDelta
    );

    setState((prev) => ({
      ...prev,
      customers: nextCustomers,
      orders: [spotOrder, ...prev.orders],
    }));

    if (updatedCustomer) {
      supabase
        ?.from('customers')
        .update({
          due_amount: updatedCustomer.dueAmount,
          advance_amount: updatedCustomer.advanceAmount,
        })
        .eq('id', updatedCustomer.id)
        .then(({ error }) => {
          if (error) setDbError(error.message);
        });
    }
    supabase
      ?.from('delivery_orders')
      .insert({
        id: spotOrder.id,
        order_date: spotOrder.date,
        customer_id: spotOrder.customerId,
        customer_name: spotOrder.customerName,
        product_id: spotOrder.productId || null,
        product_name: spotOrder.productName,
        product_unit: spotOrder.productUnit,
        quantity: spotOrder.quantity,
        unit_price: spotOrder.unitPrice,
        schedule: spotOrder.schedule,
        route_id: spotOrder.routeId || null,
        route_name: spotOrder.routeName,
        agent_id: spotOrder.agentId || null,
        agent_name: spotOrder.agentName,
        status: spotOrder.status,
        is_vacation_cancel: false,
      })
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const addPurchase = (purchase: Omit<MilkPurchase, 'id'>) => {
    const newPurchase: MilkPurchase = { ...purchase, id: `mp-${Date.now()}` };
    setState((prev) => ({ ...prev, purchases: [newPurchase, ...prev.purchases] }));
    supabase
      ?.from('milk_purchases')
      .insert({
        id: newPurchase.id,
        purchase_date: newPurchase.date,
        farmer_id: newPurchase.farmerId || null,
        farmer_name: newPurchase.farmerName,
        farmer_phone: newPurchase.farmerPhone,
        milk_type: newPurchase.milkType,
        schedule: newPurchase.schedule,
        quantity_litres: newPurchase.quantityLitres,
        fat_percent: newPurchase.fatPercent ?? null,
        rate_per_litre: newPurchase.ratePerLitre,
        total_amount: newPurchase.totalAmount,
        payment_status: newPurchase.paymentStatus,
      })
      .then(() => { });
  };

  const togglePurchasePaid = (purchaseId: string) => {
    const target = state.purchases.find((p) => p.id === purchaseId);
    if (!target) return;
    if (target.paymentStatus === 'Pending' && target.farmerId) {
      const farmerPurchases = state.purchases.filter(
        (p) => p.farmerId === target.farmerId
      );
      const totalBilled = farmerPurchases.reduce((s, p) => s + p.totalAmount, 0);
      const legacyPaid = farmerPurchases
        .filter((p) => p.paymentStatus === 'Paid')
        .reduce((s, p) => s + p.totalAmount, 0);
      const lumpPaid = (state.farmerPayments || [])
        .filter((fp) => fp.farmerId === target.farmerId)
        .reduce((s, fp) => s + fp.amount, 0);
      if (totalBilled - legacyPaid - lumpPaid <= 0) {
        return;
      }
    }
    const nextStatus = target.paymentStatus === 'Paid' ? 'Pending' : 'Paid';
    setState((prev) => ({
      ...prev,
      purchases: prev.purchases.map((p) =>
        p.id === purchaseId ? { ...p, paymentStatus: nextStatus } : p
      ),
    }));
    supabase
      ?.from('milk_purchases')
      .update({ payment_status: nextStatus })
      .eq('id', purchaseId)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const updatePurchase = (purchase: MilkPurchase) => {
    setState((prev) => ({
      ...prev,
      purchases: prev.purchases.map((p) => (p.id === purchase.id ? purchase : p)),
    }));
    supabase
      ?.from('milk_purchases')
      .update({
        purchase_date: purchase.date,
        farmer_id: purchase.farmerId || null,
        farmer_name: purchase.farmerName,
        farmer_phone: purchase.farmerPhone,
        milk_type: purchase.milkType,
        schedule: purchase.schedule,
        quantity_litres: purchase.quantityLitres,
        fat_percent: purchase.fatPercent ?? null,
        rate_per_litre: purchase.ratePerLitre,
        total_amount: purchase.totalAmount,
        payment_status: purchase.paymentStatus,
      })
      .eq('id', purchase.id)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const deletePurchase = (purchaseId: string) => {
    setState((prev) => ({
      ...prev,
      purchases: prev.purchases.filter((p) => p.id !== purchaseId),
    }));
    supabase
      ?.from('milk_purchases')
      .delete()
      .eq('id', purchaseId)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const addPurchasingCustomer = (pc: Omit<PurchasingCustomer, 'id'>) => {
    const newPc: PurchasingCustomer = {
      ...pc,
      id: `pc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      purchasingCustomers: [newPc, ...prev.purchasingCustomers],
    }));
    supabase
      ?.from('purchasing_customers')
      .insert({
        id: newPc.id,
        farmer_code: newPc.farmerCode ?? null,
        name: newPc.name,
        phone: newPc.phone,
        place: newPc.place ?? null,
        address: newPc.address,
        milk_type: newPc.milkType,
        default_rate: newPc.defaultRate,
        schedule: newPc.schedule,
        active: newPc.active,
      })
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const updatePurchasingCustomer = (pc: PurchasingCustomer) => {
    setState((prev) => ({
      ...prev,
      purchasingCustomers: prev.purchasingCustomers.map((x) => (x.id === pc.id ? pc : x)),
    }));
    supabase
      ?.from('purchasing_customers')
      .update({
        farmer_code: pc.farmerCode ?? null,
        name: pc.name,
        phone: pc.phone,
        place: pc.place ?? null,
        address: pc.address,
        milk_type: pc.milkType,
        default_rate: pc.defaultRate,
        schedule: pc.schedule,
        active: pc.active,
      })
      .eq('id', pc.id)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const deletePurchasingCustomer = (farmerId: string) => {
    setState((prev) => ({
      ...prev,
      purchasingCustomers: prev.purchasingCustomers.filter((x) => x.id !== farmerId),
      purchases: prev.purchases.map((p) =>
        p.farmerId === farmerId ? { ...p, farmerId: undefined } : p
      ),
    }));
    supabase
      ?.from('purchasing_customers')
      .delete()
      .eq('id', farmerId)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const addUser = async (
    user: Omit<AppUser, 'id'> & { password?: string }
  ): Promise<{ ok: boolean; error?: string }> => {
    let userId = `u-${Date.now()}`;
    const cleanEmail = user.email.trim();
    const pwd = user.password?.trim();

    if (supabase && cleanEmail && pwd) {
      const { data: fnData, error: fnErr } = await supabase.functions.invoke('admin-create-user', {
        body: {
          email: cleanEmail,
          password: pwd,
          name: user.name.trim(),
          phone: user.phone.trim(),
          role: user.role,
        },
      });
      if (!fnErr && fnData?.ok && fnData.userId) {
        userId = fnData.userId;
      } else if (supabaseAdminSignUpClient) {
        const { data, error } = await supabaseAdminSignUpClient.auth.signUp({
          email: cleanEmail,
          password: pwd,
          options: {
            data: {
              full_name: user.name.trim(),
              phone: user.phone.trim(),
              role: user.role,
            },
          },
        });
        if (error) {
          return { ok: false, error: error.message };
        }
        if (data.user?.id) {
          userId = data.user.id;
        }
      } else {
        return {
          ok: false,
          error: fnData?.error || fnErr?.message || 'Unable to create user.',
        };
      }
    }

    const newUser: AppUser = {
      id: userId,
      name: user.name.trim(),
      phone: user.phone.trim(),
      email: cleanEmail,
      role: user.role,
      active: user.active,
    };

    setState((prev) => ({ ...prev, users: [...prev.users, newUser] }));
    if (supabase) {
      const { error: dbErr } = await supabase.from('app_users').upsert({
        id: newUser.id,
        name: newUser.name,
        phone: newUser.phone,
        email: newUser.email,
        role: newUser.role,
        active: newUser.active,
        pin: '',
      });
      if (dbErr) {
        return { ok: false, error: dbErr.message };
      }
    }
    return { ok: true };
  };

  const updateUser = (user: AppUser) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === user.id ? user : u)),
    }));
    supabase
      ?.from('app_users')
      .update({
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        active: user.active,
      })
      .eq('id', user.id)
      .then(() => { });
  };

  const resetUserPassword = async (params: {
    userId: string;
    email: string;
    newPassword: string;
  }): Promise<{ ok: boolean; error?: string; message?: string }> => {
    const cleanEmail = params.email.trim();
    const pwd = params.newPassword.trim();

    if (pwd.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }

    if (!supabase) {
      return {
        ok: true,
        message: 'Password changed! Share the new password with the user.',
      };
    }

    if (session?.user?.id === params.userId) {
      const { error } = await supabase.auth.updateUser({ password: pwd });
      if (error) return { ok: false, error: error.message };
      return {
        ok: true,
        message: 'Your password has been updated.',
      };
    }

    const { data, error } = await supabase.functions.invoke('admin-reset-password', {
      body: { userId: params.userId, email: cleanEmail, newPassword: pwd },
    });

    if (error) {
      return { ok: false, error: error.message || 'Unable to reset password.' };
    }
    if (data && data.ok === false) {
      return { ok: false, error: data.error || 'Unable to reset password.' };
    }

    return {
      ok: true,
      message: 'Password changed immediately! You can now share it on WhatsApp or orally.',
    };
  };

  const updateOwnProfile = async (params: {
    name: string;
    phone: string;
    email: string;
    avatarUrl?: string;
    newPassword?: string;
  }): Promise<{ ok: boolean; error?: string; message?: string }> => {
    const cleanName = params.name.trim();
    const cleanPhone = params.phone.trim();
    const cleanEmail = params.email.trim();
    const cleanAvatar = params.avatarUrl ?? currentUser.avatarUrl ?? '';
    const pwd = params.newPassword?.trim();

    if (!cleanName) return { ok: false, error: 'Name is required.' };
    if (pwd && pwd.length < 6) {
      return { ok: false, error: 'New password must be at least 6 characters.' };
    }

    let note = 'Profile updated successfully.';
    if (supabase && session) {
      const emailChanged = cleanEmail && cleanEmail !== (session.user.email || '');
      const updatePayload: {
        email?: string;
        password?: string;
        data: { full_name: string; phone: string };
      } = {
        data: { full_name: cleanName, phone: cleanPhone },
      };
      if (emailChanged) updatePayload.email = cleanEmail;
      if (pwd) updatePayload.password = pwd;

      const { error } = await supabase.auth.updateUser(updatePayload);
      if (error) {
        return { ok: false, error: error.message };
      }
      if (emailChanged) {
        note = 'Profile updated! Check your new email inbox to confirm the email change.';
      }
    }

    const targetId = session?.user?.id || currentUser.id;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === targetId
          ? {
            ...u,
            name: cleanName,
            phone: cleanPhone,
            email: cleanEmail || u.email,
            avatarUrl: cleanAvatar,
          }
          : u
      ),
    }));

    if (supabase) {
      await supabase
        .from('app_users')
        .update({
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          avatar_url: cleanAvatar,
        })
        .eq('id', targetId);

      if (currentUser.role === 'Owner') {
        setState((prev) => ({
          ...prev,
          profile: { ...prev.profile, ownerName: cleanName, phone: cleanPhone || prev.profile.phone },
        }));
        await supabase
          .from('dairy_profile')
          .update({ owner_name: cleanName, phone: cleanPhone || state.profile.phone })
          .eq('id', 'default');
      }
    }

    return { ok: true, message: note };
  };

  const switchCurrentUser = (userId: string) => {
    setState((prev) => ({ ...prev, currentUserId: userId }));
  };

  const signInWithEmail = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { ok: false, error: error.message };
    setSession(data.session);
    setState((prev) => ({ ...prev, isAuthenticated: true }));
    return { ok: true };
  };

  const signUpWithEmail = async (
    fullName: string,
    email: string,
    password: string
  ): Promise<{ ok: boolean; needsConfirmation?: boolean; error?: string }> => {
    if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
      },
    });
    if (error) return { ok: false, error: error.message };
    if (!data.session) {
      return { ok: true, needsConfirmation: true };
    }
    setSession(data.session);
    setState((prev) => ({ ...prev, isAuthenticated: true }));
    return { ok: true };
  };

  const logout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
    setDbConnected(false);
    setDbError(null);
    setState(defaultState);
  };

  const authDisplayName =
    (session?.user?.user_metadata?.full_name as string | undefined) ||
    session?.user?.email?.split('@')[0];

  const authRole =
    (session?.user?.app_metadata?.app_role as AppUser['role'] | undefined) ||
    (session?.user?.app_metadata?.role as AppUser['role'] | undefined);

  const sessionEmail = session?.user?.email?.toLowerCase();
  const matchedDbUser = session?.user
    ? state.users.find((u) => u.id === session.user.id) ||
    (sessionEmail ? state.users.find((u) => u.email?.toLowerCase() === sessionEmail) : undefined)
    : state.users.find((u) => u.id === state.currentUserId) || state.users[0];

  const fallbackRole: AppUser['role'] =
    authRole || (state.users.length === 0 ? 'Owner' : 'Delivery Agent');

  const baseCurrentUser: AppUser = matchedDbUser || {
    id: session?.user?.id || 'owner',
    name: state.profile.ownerName || 'User',
    phone: state.profile.phone || '',
    email: session?.user?.email || '',
    role: fallbackRole,
    active: true,
  };

  const currentUser: AppUser = {
    ...baseCurrentUser,
    name: authDisplayName || baseCurrentUser.name,
    email: session?.user?.email || baseCurrentUser.email || '',
    role: matchedDbUser?.role || authRole || baseCurrentUser.role,
  };

  const updateProfile = (profile: DairyProfile) => {
    setState((prev) => ({
      ...prev,
      profile,
      users:
        currentUser.role === 'Owner'
          ? prev.users.map((u) =>
            u.id === currentUser.id ? { ...u, name: profile.ownerName } : u
          )
          : prev.users,
    }));
    supabase
      ?.from('dairy_profile')
      .upsert({
        id: 'default',
        farm_name: profile.farmName,
        brand_name: profile.brandName,
        registered_entity_name: profile.registeredEntityName,
        gst_number: profile.gstNumber,
        owner_name: profile.ownerName,
        phone: profile.phone,
        address: profile.address,
        logo_url: profile.logoUrl || '/bijjam-farms-logo.jpg',
      })
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });
  };

  const ensureOrdersForDate = (dateISO: string) => {
    setState((prev) => {
      const generated: DeliveryOrder[] = prev.customers.flatMap((c) => {
        if (!c.active) return [];
        const subs = getCustomerSubscriptions(c);
        return subs.flatMap((sub) => {
          if (!isSingleSubscriptionActiveOnDate(sub, dateISO, c.active)) return [];
          const ordId =
            sub.id === 'primary'
              ? `ord-${dateISO}-${c.id}`
              : `ord-${dateISO}-${c.id}-${sub.id}`;
          const alreadyExists = prev.orders.some(
            (o) =>
              o.date === dateISO &&
              o.customerId === c.id &&
              (o.id === ordId || (sub.id === 'primary' && o.id === `ord-${dateISO}-${c.id}`))
          );
          if (alreadyExists) return [];
          const prod = prev.products.find((p) => p.id === sub.productId) || prev.products[0];
          if (!prod) return [];
          const route =
            prev.routes.find((r) => r.id === sub.routeId) ||
            prev.routes.find((r) => r.schedule === sub.schedule) ||
            prev.routes[0];
          const agent =
            (route ? prev.agents.find((a) => a.id === route.agentId) : undefined) ||
            prev.agents[0];
          return [
            {
              id: ordId,
              date: dateISO,
              customerId: c.id,
              customerName: c.name,
              productId: prod.id,
              productName: prod.name,
              productUnit: prod.unit,
              quantity: sub.quantity,
              unitPrice: prod.price,
              schedule: sub.schedule,
              routeId: route?.id || '',
              routeName: route?.name || 'Unassigned Route',
              agentId: agent?.id || '',
              agentName: agent?.name || 'Unassigned Agent',
              status: 'Pending' as DeliveryStatus,
            },
          ];
        });
      });

      if (generated.length === 0) return prev;

      if (supabase) {
        supabase
          .from('delivery_orders')
          .upsert(
            generated.map((o) => ({
              id: o.id,
              order_date: o.date,
              customer_id: o.customerId,
              customer_name: o.customerName,
              product_id: o.productId || null,
              product_name: o.productName,
              product_unit: o.productUnit,
              quantity: o.quantity,
              unit_price: o.unitPrice,
              schedule: o.schedule,
              route_id: o.routeId || null,
              route_name: o.routeName,
              agent_id: o.agentId || null,
              agent_name: o.agentName,
              status: o.status,
              is_vacation_cancel: false,
            }))
          )
          .then(({ error }) => {
            if (error) setDbError(error.message);
          });
      }

      return { ...prev, orders: [...prev.orders, ...generated] };
    });
  };

  const saveCustomerSubscriptions = (
    customerId: string,
    subscriptions: CustomerSubscription[],
    effectiveFromDate = getDateISO(0)
  ) => {
    const existingCust = state.customers.find((c) => c.id === customerId);
    if (!existingCust) return;

    const primary = subscriptions.find((s) => !s.paused) || subscriptions[0];
    const updatedCustomer: Customer = {
      ...existingCust,
      subscriptions,
      productId: primary ? primary.productId : '',
      quantity: primary ? primary.quantity : 1,
      schedule: primary ? primary.schedule : existingCust.schedule,
      routeId: primary ? primary.routeId : existingCust.routeId,
      subscriptionFrequency: primary ? primary.frequency : 'Daily',
      subscriptionDays: primary ? primary.customDays || [] : [],
      subscriptionStartDate: primary ? primary.startDate : existingCust.subscriptionStartDate,
      isOnVacation: subscriptions.length > 0 ? subscriptions.every((s) => s.paused) : false,
      active: true,
    };

    const todayISO = getDateISO(0);
    const removedPendingIds = state.orders
      .filter(
        (o) =>
          o.customerId === customerId &&
          o.status === 'Pending' &&
          o.id.startsWith('ord-') &&
          o.date >= effectiveFromDate
      )
      .map((o) => o.id);

    const newTodayOrders: DeliveryOrder[] =
      todayISO >= effectiveFromDate
        ? subscriptions.flatMap((sub) => {
          if (!isSingleSubscriptionActiveOnDate(sub, todayISO, updatedCustomer.active)) {
            return [];
          }
          const prod = state.products.find((p) => p.id === sub.productId);
          if (!prod) return [];
          const route =
            state.routes.find((r) => r.id === sub.routeId) ||
            state.routes.find((r) => r.schedule === sub.schedule) ||
            state.routes[0];
          const agent =
            (route ? state.agents.find((a) => a.id === route.agentId) : undefined) ||
            state.agents[0];
          const ordId =
            sub.id === 'primary'
              ? `ord-${todayISO}-${customerId}`
              : `ord-${todayISO}-${customerId}-${sub.id}`;
          return [
            {
              id: ordId,
              date: todayISO,
              customerId,
              customerName: updatedCustomer.name,
              productId: prod.id,
              productName: prod.name,
              productUnit: prod.unit,
              quantity: sub.quantity,
              unitPrice: prod.price,
              schedule: sub.schedule,
              routeId: route?.id || '',
              routeName: route?.name || 'Unassigned Route',
              agentId: agent?.id || '',
              agentName: agent?.name || 'Unassigned Agent',
              status: 'Pending' as DeliveryStatus,
            },
          ];
        })
        : [];

    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === customerId ? updatedCustomer : c)),
      orders: [
        ...newTodayOrders,
        ...prev.orders.filter((o) => !removedPendingIds.includes(o.id)),
      ],
    }));

    supabase
      ?.from('customers')
      .update({
        route_id: updatedCustomer.routeId || null,
        schedule: updatedCustomer.schedule,
        product_id: updatedCustomer.productId || null,
        quantity: updatedCustomer.quantity,
        subscription_frequency: updatedCustomer.subscriptionFrequency || 'Daily',
        subscription_days: updatedCustomer.subscriptionDays || [],
        subscription_start_date: updatedCustomer.subscriptionStartDate || null,
        is_on_vacation: updatedCustomer.isOnVacation,
        active: updatedCustomer.active,
      })
      .eq('id', customerId)
      .then(({ error }) => {
        if (error) setDbError(error.message);
      });

    if (supabase && removedPendingIds.length > 0) {
      supabase
        .from('delivery_orders')
        .delete()
        .in('id', removedPendingIds)
        .then(({ error }) => {
          if (error) setDbError(error.message);
        });
    }

    if (supabase && newTodayOrders.length > 0) {
      supabase
        .from('delivery_orders')
        .upsert(
          newTodayOrders.map((o) => ({
            id: o.id,
            order_date: o.date,
            customer_id: o.customerId,
            customer_name: o.customerName,
            product_id: o.productId || null,
            product_name: o.productName,
            product_unit: o.productUnit,
            quantity: o.quantity,
            unit_price: o.unitPrice,
            schedule: o.schedule,
            route_id: o.routeId || null,
            route_name: o.routeName,
            agent_id: o.agentId || null,
            agent_name: o.agentName,
            status: o.status,
            is_vacation_cancel: false,
          }))
        )
        .then(({ error }) => {
          if (error) setDbError(error.message);
        });
    }
  };

  const recordFarmerPayment = (
    farmerId: string,
    amount: number,
    mode: 'Cash' | 'UPI' | 'Bank',
    note?: string,
    date?: string
  ) => {
    if (amount <= 0) return;
    const farmer = state.purchasingCustomers.find((f) => f.id === farmerId);
    if (!farmer) return;
    const payment: FarmerPaymentRecord = {
      id: `fpay-${Date.now()}`,
      farmerId,
      farmerName: farmer.name,
      amount,
      date: date || getDateISO(0),
      mode,
      note,
    };
    setState((prev) => ({
      ...prev,
      farmerPayments: [payment, ...(prev.farmerPayments || [])],
    }));
  };

  const addPlace = (place: string) => {
    const clean = place.trim();
    if (!clean) return;
    setState((prev) => {
      const current = prev.places && prev.places.length > 0 ? prev.places : ['Bhadrachalam', 'Sarapaka'];
      if (current.some((p) => p.toLowerCase() === clean.toLowerCase())) return prev;
      return { ...prev, places: [...current, clean] };
    });
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        currentUser,
        authLoading,
        session,
        activeTab,
        setActiveTab,
        signInWithEmail,
        signUpWithEmail,
        logout,
        updateOrderStatus,
        bulkUpdateOrderStatus,
        updateOrderItem,
        recordPayment,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        saveCustomerSubscriptions,
        addProduct,
        updateProduct,
        addRoute,
        updateRoute,
        addAgent,
        updateAgent,
        addSpotOrder,
        addPurchase,
        updatePurchase,
        deletePurchase,
        togglePurchasePaid,
        addPurchasingCustomer,
        updatePurchasingCustomer,
        deletePurchasingCustomer,
        addPlace,
        recordFarmerPayment,
        addUser,
        updateUser,
        resetUserPassword,
        updateOwnProfile,
        switchCurrentUser,
        updateProfile,
        ensureOrdersForDate,
        quickGlanceFilter,
        setQuickGlanceFilter,
        dbConnected,
        dbError,
        clearDbError,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
