import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bell,
  Bike,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Copy,
  FileBarChart2,
  FileSpreadsheet,
  HelpCircle,
  IndianRupee,
  KeyRound,
  Languages,
  LogOut,
  Milk,
  Plus,
  Route as RouteIcon,
  Search,
  Settings,
  ShoppingCart,
  Upload,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { DoodhLogo } from '../components/DoodhLogo';
import {
  AppUser,
  Customer,
  CustomerSubscription,
  DeliveryAgent,
  MeasurementUnit,
  Product,
  PurchasingCustomer,
  Route,
  ScheduleType,
  UserRole,
} from '../types';
import { formatINR, formatMonthLabel, getDateISO } from '../utils/format';
import { computeMonthlyLedger } from '../utils/ledger';
import {
  formatSingleSubscriptionFrequency,
  getCustomerSubscriptions,
} from '../utils/subscription';
import { SubscriptionModal } from '../components/SubscriptionModal';
import { PaymentEntryModal } from '../components/PaymentEntryModal';
import { CustomerExcelImportModal } from '../components/CustomerExcelImportModal';

type AdminSection =
  | 'profile'
  | 'business'
  | 'language'
  | 'products'
  | 'routes'
  | 'users'
  | 'agents'
  | 'spot-orders'
  | 'subscriptions'
  | 'payments'
  | 'purchasing-customers'
  | 'notify'
  | 'settings'
  | 'support';

const VALID_SECTIONS: AdminSection[] = [
  'profile',
  'business',
  'language',
  'products',
  'routes',
  'users',
  'agents',
  'spot-orders',
  'subscriptions',
  'payments',
  'purchasing-customers',
  'notify',
  'settings',
  'support',
];

function resizeImageToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png', 0.92));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export const AdminScreen: React.FC = () => {
  const {
    profile,
    products,
    routes,
    agents,
    users,
    customers,
    purchasingCustomers,
    places,
    purchases,
    orders,
    payments,
    farmerPayments,
    currentUser,
    session,
    updateProfile,
    addProduct,
    updateProduct,
    addRoute,
    updateRoute,
    addAgent,
    updateAgent,
    addSpotOrder,
    togglePurchasePaid,
    saveCustomerSubscriptions,
    recordPayment,
    recordFarmerPayment,
    addPurchasingCustomer,
    updatePurchasingCustomer,
    addPlace,
    addUser,
    updateUser,
    resetUserPassword,
    updateOwnProfile,
    logout,
  } = useApp();

  const isOwner = currentUser.role === 'Owner';
  const isAdminOrOwner = currentUser.role === 'Owner' || currentUser.role === 'Admin';

  const navigate = useNavigate();
  const { section } = useParams<{ section?: string }>();
  const activeSection = (
    VALID_SECTIONS.includes((section || '') as AdminSection) ? section : null
  ) as AdminSection | null;

  // Business Profile modal state
  const [editingFarm, setEditingFarm] = useState(false);
  const [farmName, setFarmName] = useState(profile.farmName);
  const [registeredEntityName, setRegisteredEntityName] = useState(
    profile.registeredEntityName
  );
  const [gstNumber, setGstNumber] = useState(profile.gstNumber);
  const [address, setAddress] = useState(profile.address);
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [logoUrl, setLogoUrl] = useState(profile.logoUrl);

  // Add / Edit Product modal state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodQty, setProdQty] = useState('500');
  const [prodUnitType, setProdUnitType] = useState<MeasurementUnit>('ml');
  const [prodPrice, setProdPrice] = useState('45');
  const [prodHsn, setProdHsn] = useState('0401');
  const [prodGst, setProdGst] = useState('0');

  // Add / Edit Route modal state
  const [showAddRoute, setShowAddRoute] = useState(false);
  const [editingRoute, setEditingRoute] = useState<Route | null>(null);
  const [routeName, setRouteName] = useState('');
  const [routeSchedule, setRouteSchedule] = useState<ScheduleType>('Morning');
  const [routeAgentId, setRouteAgentId] = useState(agents[0]?.id || '');

  useEffect(() => {
    if (!routeAgentId && agents.length > 0) {
      setRouteAgentId(agents[0].id);
    }
  }, [agents, routeAgentId]);

  // Add / Edit Agent modal state
  const [showAddAgent, setShowAddAgent] = useState(false);
  const [editingAgent, setEditingAgent] = useState<DeliveryAgent | null>(null);
  const [agentName, setAgentName] = useState('');
  const [agentPhone, setAgentPhone] = useState('');

  // Users modal state
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [userName, setUserName] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('Manager');
  const [userError, setUserError] = useState('');
  const [userSaving, setUserSaving] = useState(false);

  // Admin Password Reset modal state
  const [resetPwdUser, setResetPwdUser] = useState<AppUser | null>(null);
  const [resetNewPwd, setResetNewPwd] = useState('');
  const [resetSaving, setResetSaving] = useState(false);
  const [resetMsg, setResetMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Own profile state (/app/admin/profile)
  const [profName, setProfName] = useState(currentUser.name);
  const [profPhone, setProfPhone] = useState(currentUser.phone);
  const [profEmail, setProfEmail] = useState(currentUser.email || session?.user?.email || '');
  const [profAvatar, setProfAvatar] = useState(currentUser.avatarUrl || '');
  const [profPassword, setProfPassword] = useState('');
  const [profSaving, setProfSaving] = useState(false);
  const [profMsg, setProfMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Language & Settings state
  const [language, setLanguage] = useState(() => localStorage.getItem('bf_lang') || 'English');
  const [cutoffMorning, setCutoffMorning] = useState(
    () => localStorage.getItem('bf_cutoff_am') || '05:30 AM'
  );
  const [cutoffEvening, setCutoffEvening] = useState(
    () => localStorage.getItem('bf_cutoff_pm') || '04:30 PM'
  );
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Subscriptions modal state
  const [showSubModal, setShowSubModal] = useState(false);
  const [editingSubCustomer, setEditingSubCustomer] = useState<Customer | null>(null);
  const [editingSubItem, setEditingSubItem] = useState<CustomerSubscription | null>(null);
  const [isNewSub, setIsNewSub] = useState(false);
  const [subFilter, setSubFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [showAcctPayModal, setShowAcctPayModal] = useState(false);
  const [pcFarmerCode, setPcFarmerCode] = useState('');
  const [pcError, setPcError] = useState('');
  const [pcPlace, setPcPlace] = useState(places?.[0] || 'Bhadrachalam');
  const [showPcNewPlace, setShowPcNewPlace] = useState(false);
  const [pcNewPlaceInput, setPcNewPlaceInput] = useState('');
  const [showPcExcelImport, setShowPcExcelImport] = useState(false);
  const [pcSearch, setPcSearch] = useState('');
  const [pcSortOrder, setPcSortOrder] = useState<'default' | 'az' | 'za'>('default');

  // Spot Order state
  const [spotCustId, setSpotCustId] = useState(customers[0]?.id || '');
  const [spotProdId, setSpotProdId] = useState(products[0]?.id || '');
  const [spotQty, setSpotQty] = useState(1);
  const [spotPrice, setSpotPrice] = useState(products[0]?.price || 0);
  const [spotDate, setSpotDate] = useState(getDateISO(0));
  const [spotSchedule, setSpotSchedule] = useState<ScheduleType>('Morning');
  const [spotStatus, setSpotStatus] = useState<'Delivered' | 'Pending'>('Delivered');
  const [spotSuccess, setSpotSuccess] = useState(false);

  useEffect(() => {
    if (!spotCustId && customers.length > 0) {
      setSpotCustId(customers[0].id);
    }
  }, [customers, spotCustId]);

  useEffect(() => {
    if (!spotProdId && products.length > 0) {
      setSpotProdId(products[0].id);
      setSpotPrice(products[0].price);
    }
  }, [products, spotProdId]);

  useEffect(() => {
    if (!spotCustId && customers.length > 0) setSpotCustId(customers[0].id);
  }, [customers, spotCustId]);

  useEffect(() => {
    if (!spotProdId && products.length > 0) setSpotProdId(products[0].id);
  }, [products, spotProdId]);

  // Notify Customers state
  const [notifyGroup, setNotifyGroup] = useState<'All' | 'Morning' | 'Evening' | 'Due'>('All');
  const [notifyMessage, setNotifyMessage] = useState('');
  const [notifyCopied, setNotifyCopied] = useState(false);

  // Purchasing Customers modal & profile state
  const [showAddPurchCust, setShowAddPurchCust] = useState(false);
  const [pcName, setPcName] = useState('');
  const [pcPhone, setPcPhone] = useState('');
  const [pcAddress, setPcAddress] = useState('');
  const [selectedPurchCust, setSelectedPurchCust] = useState<PurchasingCustomer | null>(null);
  const [editPcName, setEditPcName] = useState('');
  const [editPcPhone, setEditPcPhone] = useState('');
  const [editPcAddress, setEditPcAddress] = useState('');

  const handleSaveFarm = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      ...profile,
      farmName: farmName.trim() || profile.farmName,
      brandName: farmName.trim() || profile.brandName,
      registeredEntityName: registeredEntityName.trim(),
      gstNumber: gstNumber.trim(),
      address: address.trim(),
      ownerName: ownerName.trim() || profile.ownerName,
      logoUrl: logoUrl || profile.logoUrl || '/bijjam-farms-logo.jpg',
    });
    setEditingFarm(false);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      setLogoUrl(dataUrl);
    } catch {
      // ignore invalid image
    }
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim()) return;
    const cleanQty = Number(prodQty) > 0 ? prodQty.trim() : '1';
    const formattedUnit = `${cleanQty} ${prodUnitType}`;
    if (editingProduct) {
      updateProduct({
        ...editingProduct,
        name: prodName.trim(),
        unit: formattedUnit,
        price: Math.max(1, Number(prodPrice) || 40),
        hsnCode: prodHsn.trim() || '0401',
        gstRate: Math.max(0, Number(prodGst) || 0),
      });
    } else {
      addProduct({
        name: prodName.trim(),
        unit: formattedUnit,
        price: Math.max(1, Number(prodPrice) || 40),
        hsnCode: prodHsn.trim() || '0401',
        gstRate: Math.max(0, Number(prodGst) || 0),
        active: true,
      });
    }
    setEditingProduct(null);
    setProdName('');
    setShowAddProduct(false);
  };

  const handleAddRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName.trim()) return;
    if (editingRoute) {
      updateRoute({
        ...editingRoute,
        name: routeName.trim(),
        schedule: routeSchedule,
        agentId: routeAgentId || '',
      });
    } else {
      addRoute({
        name: routeName.trim(),
        schedule: routeSchedule,
        agentId: routeAgentId || agents[0]?.id || '',
      });
    }
    setEditingRoute(null);
    setRouteName('');
    setShowAddRoute(false);
  };

  const handleAddAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentName.trim()) return;
    if (editingAgent) {
      updateAgent({
        ...editingAgent,
        name: agentName.trim(),
        phone: agentPhone.trim(),
      });
    } else {
      addAgent({
        name: agentName.trim(),
        phone: agentPhone.trim(),
        active: true,
      });
    }
    setEditingAgent(null);
    setAgentName('');
    setAgentPhone('');
    setShowAddAgent(false);
  };

  const openAddUser = () => {
    setEditingUser(null);
    setUserName('');
    setUserPhone('');
    setUserEmail('');
    setUserPassword('');
    setUserRole('Manager');
    setUserError('');
    setShowUserModal(true);
  };

  const openEditUser = (u: AppUser) => {
    setEditingUser(u);
    setUserName(u.name);
    setUserPhone(u.phone);
    setUserEmail(u.email || '');
    setUserPassword('');
    setUserRole(u.role);
    setUserError('');
    setShowUserModal(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim()) return;
    setUserError('');
    setUserSaving(true);

    if (editingUser) {
      updateUser({
        ...editingUser,
        name: userName.trim(),
        phone: userPhone.trim() || editingUser.phone,
        email: userEmail.trim() || editingUser.email,
        role: userRole,
      });
      setUserSaving(false);
      setShowUserModal(false);
    } else {
      const res = await addUser({
        name: userName.trim(),
        phone: userPhone.trim(),
        email: userEmail.trim(),
        password: userPassword,
        role: userRole,
        active: true,
      });
      setUserSaving(false);
      if (!res.ok) {
        setUserError(res.error || 'Unable to create user');
        return;
      }
      setShowUserModal(false);
    }
  };

  const handleSaveOwnProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfMsg(null);
    setProfSaving(true);
    const res = await updateOwnProfile({
      name: profName,
      phone: profPhone,
      email: profEmail,
      avatarUrl: profAvatar,
      newPassword: profPassword || undefined,
    });
    setProfSaving(false);
    if (!res.ok) {
      setProfMsg({ type: 'err', text: res.error || 'Failed to update profile' });
      return;
    }
    setProfPassword('');
    setProfMsg({ type: 'ok', text: res.message || 'Profile updated.' });
  };

  const handleProfilePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      setProfAvatar(dataUrl);
    } catch {
      // ignore invalid image
    }
  };

  const SECTION_TITLES: Record<AdminSection, string> = {
    profile: 'Profile',
    business: 'Business Details',
    language: 'Language Settings',
    products: 'Products',
    routes: 'Routes',
    users: 'Users & Access',
    agents: 'Delivery Boys',
    'spot-orders': 'Spot Orders',
    subscriptions: 'Subscriptions',
    payments: 'Accounts & Month-wise Bills',
    'purchasing-customers': 'Purchasing Customers',
    notify: 'Notify Customers',
    settings: 'Settings',
    support: 'Support',
  };

  const openProfileSection = () => {
    setProfName(currentUser.name);
    setProfPhone(currentUser.phone);
    setProfEmail(currentUser.email || session?.user?.email || '');
    setProfAvatar(currentUser.avatarUrl || '');
    setProfPassword('');
    setProfMsg(null);
    navigate('/app/admin/profile');
  };

  return (
    <div className="bg-[#F4F8F5] min-h-full pb-24">
      {/* Header */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between gap-2">
        {activeSection ? (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/app/admin')}
              className="p-1.5 -ml-1.5 rounded-full text-slate-700 hover:bg-emerald-100/60 transition-colors cursor-pointer"
              aria-label="Back to Admin"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-[20px] font-bold text-slate-900 tracking-tight">
                {SECTION_TITLES[activeSection]}
              </h1>
              <p className="text-[12px] text-slate-400 font-medium">
                Admin / {SECTION_TITLES[activeSection]}
              </p>
            </div>
          </div>
        ) : (
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Admin</h1>
        )}
      </div>

      {/* Main Admin Hub (Grouped Cards matching reference) */}
      {!activeSection && (
        <div className="px-4 space-y-5 mt-2">
          {/* Current Logged-in User Card */}
          <button
            type="button"
            onClick={openProfileSection}
            className="w-full bg-gradient-to-r from-[#14532D] to-[#15803D] rounded-2xl p-4 text-white shadow-sm flex items-center justify-between gap-3 text-left hover:opacity-95 transition-opacity cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-white/15 border border-white/25 flex items-center justify-center font-bold text-[17px] shrink-0 overflow-hidden">
                {currentUser.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  currentUser.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">
                  Logged In User
                </p>
                <p className="text-[16px] font-bold truncate leading-tight">
                  {currentUser.name}
                </p>
                <p className="text-[12px] text-emerald-100/90 truncate mt-0.5">
                  {session?.user?.email || currentUser.email || currentUser.phone}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11.5px] font-semibold px-3 py-1 rounded-full bg-white/15 border border-white/25 text-white">
                {currentUser.role}
              </span>
              <ChevronRight className="w-4.5 h-4.5 text-emerald-100" />
            </div>
          </button>

          {/* Group 1: Account */}
          <section>
            <p className="text-[13px] font-semibold text-slate-400 mb-2 px-1">Account</p>
            <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
              <button
                type="button"
                onClick={openProfileSection}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <User className="w-4.5 h-4.5 text-slate-400" />
                  <span>Profile</span>
                </span>
                <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/app/admin/business')}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <Building2 className="w-4.5 h-4.5 text-slate-400" />
                  <span>Business Details</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-slate-400 truncate max-w-[130px]">
                    {profile.farmName}
                  </span>
                  <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/app/admin/language')}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <Languages className="w-4.5 h-4.5 text-slate-400" />
                  <span>Language Settings</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-slate-400">{language}</span>
                  <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
                </div>
              </button>
            </div>
          </section>

          {/* Group 2: Business Setup (Owner / Admin) */}
          {isAdminOrOwner && (
            <section>
              <p className="text-[13px] font-semibold text-slate-400 mb-2 px-1">
                Business Setup
              </p>
              <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
                {[
                  { id: 'products', label: 'Products', count: products.length, icon: Milk },
                  { id: 'agents', label: 'Delivery Boys', count: agents.length, icon: Bike },
                  { id: 'routes', label: 'Routes', count: routes.length, icon: RouteIcon },
                  { id: 'users', label: 'Users & Access', count: users.length, icon: Users },
                ].map(({ id, label, count, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigate(`/app/admin/${id}`)}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                      <Icon className="w-4.5 h-4.5 text-slate-400" />
                      <span>{label}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] text-slate-400">{count}</span>
                      <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Group 3: Operations */}
          <section>
            <p className="text-[13px] font-semibold text-slate-400 mb-2 px-1">Operations</p>
            <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
              <button
                type="button"
                onClick={() => navigate('/app/admin/customers')}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <Users className="w-4.5 h-4.5 text-slate-400" />
                  <span>Selling Customers</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-slate-400">{customers.length}</span>
                  <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/app/admin/purchasing-customers')}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <Milk className="w-4.5 h-4.5 text-slate-400" />
                  <span>Purchasing Customers</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-slate-400">{purchasingCustomers.length}</span>
                  <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSpotSuccess(false);
                  navigate('/app/admin/spot-orders');
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <ShoppingCart className="w-4.5 h-4.5 text-slate-400" />
                  <span>Spot Orders</span>
                </span>
                <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/app/admin/subscriptions')}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <CalendarClock className="w-4.5 h-4.5 text-slate-400" />
                  <span>Subscriptions</span>
                </span>
                <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/app/admin/payments')}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <IndianRupee className="w-4.5 h-4.5 text-slate-400" />
                  <span>Accounts & Month-wise Bills</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-slate-400">
                    {payments.length + (farmerPayments || []).length}
                  </span>
                  <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
                </div>
              </button>

              {isAdminOrOwner && (
                <button
                  type="button"
                  onClick={() => navigate('/app/admin/reports')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                    <FileBarChart2 className="w-4.5 h-4.5 text-slate-400" />
                    <span>Reports</span>
                  </span>
                  <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setNotifyCopied(false);
                  navigate('/app/admin/notify');
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <Bell className="w-4.5 h-4.5 text-slate-400" />
                  <span>Notify Customers</span>
                </span>
                <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSettingsSaved(false);
                  navigate('/app/admin/settings');
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <Settings className="w-4.5 h-4.5 text-slate-400" />
                  <span>Settings</span>
                </span>
                <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
              </button>
            </div>
          </section>

          {/* Group 4: Support */}
          <section>
            <p className="text-[13px] font-semibold text-slate-400 mb-2 px-1">Support</p>
            <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
              <button
                type="button"
                onClick={() => navigate('/app/admin/support')}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[15px] font-medium text-slate-800">
                  <HelpCircle className="w-4.5 h-4.5 text-slate-400" />
                  <span>Help & Support</span>
                </span>
                <ChevronRight className="w-4.5 h-4.5 text-slate-400" />
              </button>
            </div>
          </section>

          {/* Logout */}
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
            className="w-full py-3 rounded-2xl border border-slate-200 bg-white text-slate-700 text-[13.5px] font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      )}

      {/* Sub-page: My Profile */}
      {activeSection === 'profile' && (
        <div className="px-4 mt-2">
          <form
            onSubmit={handleSaveOwnProfile}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.02)]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#15803D] font-bold text-[20px] flex items-center justify-center overflow-hidden border border-emerald-200 shrink-0">
                  {profAvatar ? (
                    <img
                      src={profAvatar}
                      alt={profName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    currentUser.name.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-slate-900 truncate">{currentUser.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-[#15803D] border border-emerald-200 text-[11.5px] font-semibold hover:bg-emerald-100 cursor-pointer">
                      <Upload className="w-3 h-3" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProfilePhotoUpload}
                        className="hidden"
                      />
                    </label>
                    {profAvatar && (
                      <button
                        type="button"
                        onClick={() => setProfAvatar('')}
                        className="text-[11.5px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <span className="text-[12px] font-semibold px-3 py-1 rounded-full bg-emerald-50 text-[#15803D] border border-emerald-200 shrink-0">
                {currentUser.role}
              </span>
            </div>

            {profMsg && (
              <div
                className={`p-3 rounded-xl text-[12.5px] font-semibold border ${
                  profMsg.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-600'
                }`}
              >
                {profMsg.text}
              </div>
            )}

            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">Name</label>
              <input
                type="text"
                required
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Mobile Number
              </label>
              <input
                type="tel"
                value={profPhone}
                onChange={(e) => setProfPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Email ID
              </label>
              <input
                type="email"
                required
                value={profEmail}
                onChange={(e) => setProfEmail(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Change Password (leave blank to keep current)
              </label>
              <input
                type="password"
                minLength={6}
                value={profPassword}
                onChange={(e) => setProfPassword(e.target.value)}
                placeholder="New password (min 6 characters)"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
              />
            </div>

            <button
              type="submit"
              disabled={profSaving}
              className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 disabled:opacity-60 text-white text-[14.5px] font-semibold cursor-pointer"
            >
              {profSaving ? 'Saving…' : 'Save Profile'}
            </button>
          </form>
        </div>
      )}

      {/* Sub-page: Business Details */}
      {activeSection === 'business' && (
        <div className="px-4 mt-2">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-3 min-w-0">
                <DoodhLogo brandName={profile.farmName} logoUrl={profile.logoUrl} size="md" />
                <div className="min-w-0">
                  <h2 className="text-[16px] font-bold text-slate-900 truncate">
                    {profile.farmName}
                  </h2>
                  {isOwner && (
                    <p className="text-[12px] text-slate-400 truncate">
                      {profile.ownerName} {profile.phone ? `• ${profile.phone}` : ''}
                    </p>
                  )}
                </div>
              </div>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setFarmName(profile.farmName);
                    setRegisteredEntityName(profile.registeredEntityName);
                    setGstNumber(profile.gstNumber);
                    setAddress(profile.address);
                    setOwnerName(profile.ownerName);
                    setLogoUrl(profile.logoUrl || '/bijjam-farms-logo.jpg');
                    setEditingFarm(true);
                  }}
                  className="text-[13px] font-semibold text-[#15803D] hover:underline cursor-pointer shrink-0"
                >
                  Edit
                </button>
              )}
            </div>

            {isOwner ? (
              <div className="space-y-3 pt-3 border-t border-slate-100 text-[13px]">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Registered Entity Name
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    {profile.registeredEntityName || 'Not set'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    GST Number
                  </p>
                  <p className="text-slate-800 font-semibold mt-0.5">
                    {profile.gstNumber || 'Not set'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Company Address
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    {profile.address || 'Not set'}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-slate-400 pt-2 border-t border-slate-100">
                Organization view only. Contact the Owner to update business details.
              </p>
            )}
          </section>
        </div>
      )}

      {/* Sub-page: Language Settings */}
      {activeSection === 'language' && (
        <div className="px-4 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
            {['English', 'తెలుగు (Telugu)', 'हिन्दी (Hindi)'].map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  setLanguage(lang);
                  localStorage.setItem('bf_lang', lang);
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 cursor-pointer"
              >
                <span className="text-[14.5px] font-semibold text-slate-800">{lang}</span>
                {language === lang && <CheckCircle2 className="w-4.5 h-4.5 text-[#15803D]" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Restricted Guard for Non-Admin/Non-Owner Direct URL Access */}
      {activeSection &&
        ['products', 'routes', 'users', 'agents'].includes(activeSection) &&
        !isAdminOrOwner && (
          <div className="px-4 mt-2">
            <div className="bg-white rounded-2xl border border-rose-200 p-6 text-center">
              <p className="text-[15px] font-bold text-slate-900">Restricted Access</p>
              <p className="text-[13px] text-slate-500 mt-1">
                Only Owner or Admin users can manage {SECTION_TITLES[activeSection]}.
              </p>
            </div>
          </div>
        )}

      {/* Sub-page: Products */}
      {activeSection === 'products' && isAdminOrOwner && (
        <div className="px-4 mt-2">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[13px] font-semibold text-slate-500">
                {products.length} Products
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setProdName('');
                  setProdQty('500');
                  setProdUnitType('ml');
                  setProdPrice('45');
                  setProdHsn('0401');
                  setProdGst('0');
                  setShowAddProduct(true);
                }}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#15803D] cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Product
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {products.length === 0 ? (
                <p className="text-[13px] text-slate-400 py-4 text-center">
                  No products added yet.
                </p>
              ) : (
                products.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProduct(p);
                        setProdName(p.name);
                        const match = p.unit.match(/^([\d.]+)\s*(ml|lit|kg|gm)$/i);
                        setProdQty(match ? match[1] : '1');
                        setProdUnitType(
                          match ? (match[2].toLowerCase() as MeasurementUnit) : 'ml'
                        );
                        setProdPrice(String(p.price));
                        setProdHsn(p.hsnCode || '0401');
                        setProdGst(String(p.gstRate ?? 0));
                        setShowAddProduct(true);
                      }}
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <p className="text-[14.5px] font-semibold text-slate-800 hover:text-[#15803D]">
                        {p.name}
                      </p>
                      <p className="text-[12px] text-slate-400">
                        {p.unit} • HSN: {p.hsnCode || '0401'} • GST: {p.gstRate ?? 0}%
                      </p>
                    </button>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[14.5px] font-bold text-slate-900">
                        {formatINR(p.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateProduct({ ...p, active: !p.active })}
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full cursor-pointer ${
                          p.active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {p.active ? 'Active' : 'Hidden'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* Sub-page: Routes */}
      {activeSection === 'routes' && isAdminOrOwner && (
        <div className="px-4 mt-2">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[13px] font-semibold text-slate-500">{routes.length} Routes</p>
              <button
                type="button"
                onClick={() => {
                  setEditingRoute(null);
                  setRouteName('');
                  setRouteSchedule('Morning');
                  setRouteAgentId(agents[0]?.id || '');
                  setShowAddRoute(true);
                }}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#15803D] cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Route
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {routes.length === 0 ? (
                <p className="text-[13px] text-slate-400 py-4 text-center">No routes added yet.</p>
              ) : (
                routes.map((r) => {
                  const ag = agents.find((a) => a.id === r.agentId);
                  return (
                    <div key={r.id} className="py-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoute(r);
                          setRouteName(r.name);
                          setRouteSchedule(r.schedule);
                          setRouteAgentId(r.agentId || '');
                          setShowAddRoute(true);
                        }}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <p className="text-[14.5px] font-semibold text-slate-800 capitalize hover:text-[#15803D]">
                          {r.name}
                        </p>
                        <p className="text-[12px] text-slate-400">
                          {r.schedule} • {ag?.name || 'Unassigned'} • Tap to edit
                        </p>
                      </button>
                      <span className="text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#15803D]">
                        {r.schedule}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      )}

      {/* Sub-page: Users & Access */}
      {activeSection === 'users' && isAdminOrOwner && (
        <div className="px-4 mt-2">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[13px] font-semibold text-slate-500">{users.length} Users</p>
              <button
                type="button"
                onClick={openAddUser}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#15803D] cursor-pointer"
              >
                <UserPlus className="w-4 h-4" /> Add User
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {users.map((u) => {
                const isCurrent = u.id === currentUser.id;
                return (
                  <div key={u.id} className="py-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openEditUser(u)}
                      className="min-w-0 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <p className="text-[14px] font-semibold text-slate-800 truncate">
                          {u.name}
                        </p>
                        <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                          {u.role}
                        </span>
                      </div>
                      <p className="text-[12px] text-slate-400 mt-0.5">{u.phone}</p>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-[#15803D] border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Logged In
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setResetPwdUser(u);
                          setResetNewPwd('');
                          setResetMsg(null);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-[#15803D] cursor-pointer"
                        title="Reset Password"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateUser({ ...u, active: !u.active })}
                        className={`text-[11px] font-semibold px-2 py-1 rounded-full cursor-pointer ${
                          u.active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-600'
                        }`}
                      >
                        {u.active ? 'Active' : 'Inactive'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Sub-page: Delivery Boys */}
      {activeSection === 'agents' && isAdminOrOwner && (
        <div className="px-4 mt-2">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[13px] font-semibold text-slate-500">
                {agents.length} Delivery Boys
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingAgent(null);
                  setAgentName('');
                  setAgentPhone('');
                  setShowAddAgent(true);
                }}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#15803D] cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Delivery Boy
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {agents.length === 0 ? (
                <p className="text-[13px] text-slate-400 py-4 text-center">
                  No delivery boys added yet.
                </p>
              ) : (
                agents.map((a) => (
                  <div key={a.id} className="py-3 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAgent(a);
                        setAgentName(a.name);
                        setAgentPhone(a.phone);
                        setShowAddAgent(true);
                      }}
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <p className="text-[14.5px] font-semibold text-slate-800 hover:text-[#15803D]">
                        {a.name}
                      </p>
                      <p className="text-[12px] text-slate-400">{a.phone || 'No phone'} • Tap to edit</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateAgent({ ...a, active: !a.active })}
                      className={`text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full cursor-pointer ${
                        a.active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {a.active ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* Sub-page: Spot Orders */}
      {activeSection === 'spot-orders' && (
        <div className="px-4 mt-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!spotCustId || !spotProdId) return;
              addSpotOrder({
                customerId: spotCustId,
                productId: spotProdId,
                quantity: spotQty,
                date: spotDate,
                schedule: spotSchedule,
                status: spotStatus,
                unitPrice: spotPrice,
              });
              setSpotSuccess(true);
            }}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5"
          >
            {spotSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[12.5px] font-semibold text-emerald-700">
                Spot order added! View it in the Deliveries tab.
              </div>
            )}

            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Customer
              </label>
              <select
                value={spotCustId}
                onChange={(e) => setSpotCustId(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] bg-white"
              >
                {customers.length === 0 ? (
                  <option value="">No customers yet</option>
                ) : (
                  customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Product
              </label>
              <select
                value={spotProdId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSpotProdId(nextId);
                  const found = products.find((p) => p.id === nextId);
                  if (found) setSpotPrice(found.price);
                }}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] bg-white"
              >
                {products.length === 0 ? (
                  <option value="">No products yet</option>
                ) : (
                  products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.unit}) — {formatINR(p.price)}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Qty
                </label>
                <input
                  type="number"
                  min={1}
                  value={spotQty}
                  onChange={(e) => setSpotQty(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[14px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Slot
                </label>
                <select
                  value={spotSchedule}
                  onChange={(e) => setSpotSchedule(e.target.value as ScheduleType)}
                  className="w-full border border-slate-200 rounded-xl px-2.5 py-2 text-[13.5px] bg-white"
                >
                  <option value="Morning">Morning</option>
                  <option value="Evening">Evening</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={spotDate}
                  onChange={(e) => setSpotDate(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-2 py-2 text-[12.5px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Unit Price (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={spotPrice}
                  onChange={(e) => setSpotPrice(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[14px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Sale Status
                </label>
                <select
                  value={spotStatus}
                  onChange={(e) => setSpotStatus(e.target.value as 'Delivered' | 'Pending')}
                  className="w-full border border-slate-200 rounded-xl px-2.5 py-2 text-[13px] bg-white font-semibold"
                >
                  <option value="Delivered">Immediate (Delivered)</option>
                  <option value="Pending">Route Delivery (Pending)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={!spotCustId || !spotProdId}
              className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 disabled:opacity-50 text-white text-[14.5px] font-semibold cursor-pointer"
            >
              Create Spot Order
            </button>
          </form>
        </div>
      )}

      {/* Sub-page: Subscriptions */}
      {activeSection === 'subscriptions' && (() => {
        const allSubEntries = customers.flatMap((c) =>
          getCustomerSubscriptions(c).map((sub) => ({ customer: c, sub }))
        );
        const filteredEntries = allSubEntries.filter(({ sub }) => {
          if (subFilter === 'active') return !sub.paused;
          if (subFilter === 'paused') return sub.paused;
          return true;
        });

        return (
          <div className="px-4 mt-2 space-y-3">
            {/* Header Bar: Filter + Add Subscription */}
            <div className="flex items-center justify-between gap-2">
              <div className="bg-emerald-100/70 p-1 rounded-full flex items-center gap-0.5">
                {(['all', 'active', 'paused'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSubFilter(f)}
                    className={`px-3 py-1 rounded-full text-[11.5px] font-semibold capitalize cursor-pointer ${
                      subFilter === f
                        ? 'bg-white text-[#15803D] shadow-sm'
                        : 'text-emerald-900/70'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingSubCustomer(null);
                  setEditingSubItem(null);
                  setIsNewSub(true);
                  setShowSubModal(true);
                }}
                disabled={customers.length === 0}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#15803D] text-white text-[12px] font-bold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Subscription</span>
              </button>
            </div>

            {filteredEntries.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-[13.5px] text-slate-400">
                No customer subscriptions match this filter.
              </div>
            ) : (
              filteredEntries.map(({ customer: c, sub }) => {
                const prod = products.find((p) => p.id === sub.productId);
                const route = routes.find((r) => r.id === sub.routeId);
                return (
                  <div
                    key={`${c.id}-${sub.id}`}
                    className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3"
                  >
                    <div
                      onClick={() => navigate(`/app/admin/customers/${c.id}`)}
                      className="min-w-0 cursor-pointer flex-1"
                    >
                      <p className="text-[15px] font-bold text-slate-900 truncate">
                        {c.name}
                      </p>
                      <p className="text-[12.5px] text-slate-500 mt-0.5">
                        {sub.schedule}
                        {route ? ` (${route.name})` : ''} •{' '}
                        {prod ? `${prod.name} (${prod.unit}) × ${sub.quantity}` : 'No product'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          {formatSingleSubscriptionFrequency(sub)}
                        </span>
                        <span className="text-[10.5px] text-slate-400">
                          From {sub.startDate}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const updatedSubs = getCustomerSubscriptions(c).map((s) =>
                            s.id === sub.id ? { ...s, paused: !s.paused } : s
                          );
                          saveCustomerSubscriptions(c.id, updatedSubs, getDateISO(0));
                        }}
                        className={`px-3 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                          sub.paused
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-emerald-50 text-[#15803D] border border-emerald-200'
                        }`}
                      >
                        {sub.paused ? 'Paused' : 'Active'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubCustomer(c);
                          setEditingSubItem(sub);
                          setIsNewSub(false);
                          setShowSubModal(true);
                        }}
                        className="text-[11.5px] font-bold text-[#15803D] hover:underline cursor-pointer"
                      >
                        Edit / Change
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            <SubscriptionModal
              isOpen={showSubModal}
              onClose={() => {
                setShowSubModal(false);
                setEditingSubCustomer(null);
                setEditingSubItem(null);
                setIsNewSub(false);
              }}
              customers={customers}
              products={products}
              routes={routes}
              initialCustomer={editingSubCustomer}
              editingSubscription={editingSubItem}
              isNewSubscription={isNewSub}
              onSaveSubscriptions={saveCustomerSubscriptions}
            />
          </div>
        );
      })()}

      {/* Sub-page: Accounts & Month-wise Bills */}
      {activeSection === 'payments' && (() => {
        const salesCharges = orders
          .filter((o) => o.status === 'Delivered')
          .map((o) => {
            const matchedProd = products.find((p) => p.id === o.productId);
            const gstRate = matchedProd?.gstRate ?? 0;
            const base = o.unitPrice * o.quantity;
            return { date: o.date, amount: +(base + base * (gstRate / 100)).toFixed(2) };
          });
        const salesSummary = computeMonthlyLedger(
          salesCharges,
          payments.map((p) => ({ date: p.date, amount: p.amount }))
        );

        const allFarmerPays = [
          ...(farmerPayments || []).map((p) => ({
            id: p.id,
            date: p.date,
            amount: p.amount,
            party: p.farmerName,
            mode: p.mode,
            note: p.note,
            direction: 'out' as const,
          })),
          ...purchases
            .filter((p) => p.paymentStatus === 'Paid')
            .map((p) => ({
              id: `legacy-${p.id}`,
              date: p.date,
              amount: p.totalAmount,
              party: p.farmerName,
              mode: 'Paid',
              note: `${p.milkType} (${p.quantityLitres} L)`,
              direction: 'out' as const,
            })),
        ];

        const purchaseSummary = computeMonthlyLedger(
          purchases.map((p) => ({ date: p.date, amount: p.totalAmount })),
          allFarmerPays.map((p) => ({ date: p.date, amount: p.amount }))
        );

        const allMonths = Array.from(
          new Set([
            ...salesSummary.months.map((m) => m.monthISO),
            ...purchaseSummary.months.map((m) => m.monthISO),
          ])
        ).sort((a, b) => (a < b ? 1 : -1));

        const recentTx = [
          ...payments.map((p) => ({
            id: p.id,
            date: p.date,
            amount: p.amount,
            party: p.customerName,
            mode: p.mode,
            note: p.note,
            direction: 'in' as const,
          })),
          ...allFarmerPays,
        ].sort((a, b) => (a.date < b.date ? 1 : -1));

        return (
          <div className="px-4 mt-2 space-y-3">
            {/* Top Summary Cards */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white rounded-2xl border border-emerald-200/80 p-3.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#15803D]">
                  Sales Receivable
                </p>
                <p className="text-[18px] font-extrabold text-slate-900 mt-1">
                  {formatINR(salesSummary.totalBilled)}
                </p>
                <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                  Rec: {formatINR(salesSummary.totalPaid)} • Due: {formatINR(salesSummary.totalDue)}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-amber-200/80 p-3.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-amber-700">
                  Farmer Payable
                </p>
                <p className="text-[18px] font-extrabold text-slate-900 mt-1">
                  {formatINR(purchaseSummary.totalBilled)}
                </p>
                <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
                  Paid: {formatINR(purchaseSummary.totalPaid)} • Due: {formatINR(purchaseSummary.totalDue)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAcctPayModal(true)}
              className="w-full py-3 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Record Payment / Payout</span>
            </button>

            {/* Month-wise Bills Tracker */}
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100">
                <p className="text-[12.5px] font-bold text-slate-800">
                  Month-wise Bills ({allMonths.length} months)
                </p>
                <p className="text-[11px] text-slate-400">
                  Sales & Purchase billing status across every month
                </p>
              </div>

              {allMonths.length === 0 ? (
                <p className="p-6 text-center text-[13px] text-slate-400">
                  No monthly bills recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {allMonths.map((monthISO) => {
                    const sm = salesSummary.months.find((m) => m.monthISO === monthISO);
                    const pm = purchaseSummary.months.find((m) => m.monthISO === monthISO);
                    return (
                      <div key={monthISO} className="p-3.5 space-y-2">
                        <p className="text-[14px] font-bold text-slate-900">
                          {formatMonthLabel(monthISO)}
                        </p>
                        <div className="grid grid-cols-2 gap-2.5 text-[11.5px]">
                          <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-2.5">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-bold text-[#15803D]">Sales</span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-slate-700">
                                {sm?.status || '—'}
                              </span>
                            </div>
                            <p className="text-slate-600">
                              Billed: <strong>{formatINR(sm?.billed || 0)}</strong>
                            </p>
                            <p className="text-emerald-700">
                              Paid: <strong>{formatINR(sm?.allocatedPaid || 0)}</strong>
                            </p>
                            <p className="text-rose-600">
                              Due: <strong>{formatINR(sm?.closingDue || 0)}</strong>
                            </p>
                          </div>

                          <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-2.5">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-bold text-amber-800">Purchase</span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-slate-700">
                                {pm?.status || '—'}
                              </span>
                            </div>
                            <p className="text-slate-600">
                              Procured: <strong>{formatINR(pm?.billed || 0)}</strong>
                            </p>
                            <p className="text-emerald-700">
                              Paid: <strong>{formatINR(pm?.allocatedPaid || 0)}</strong>
                            </p>
                            <p className="text-amber-700">
                              Payable: <strong>{formatINR(pm?.closingDue || 0)}</strong>
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent Payments & Payouts */}
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100">
                <p className="text-[12.5px] font-bold text-slate-800">
                  Recent Transactions ({recentTx.length})
                </p>
              </div>
              {recentTx.length === 0 ? (
                <p className="p-6 text-center text-[13px] text-slate-400">
                  No payments or payouts recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentTx.slice(0, 40).map((tx) => (
                    <div
                      key={tx.id}
                      className="px-4 py-3 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-[14px] font-bold text-slate-800">{tx.party}</p>
                        <p className="text-[11.5px] text-slate-400">
                          {tx.date} • {tx.mode} {tx.note ? `• ${tx.note}` : ''}
                        </p>
                      </div>
                      <span
                        className={`text-[15px] font-extrabold ${
                          tx.direction === 'in' ? 'text-emerald-600' : 'text-amber-600'
                        }`}
                      >
                        {tx.direction === 'in' ? '+' : '-'}
                        {formatINR(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <PaymentEntryModal
              isOpen={showAcctPayModal}
              onClose={() => setShowAcctPayModal(false)}
              customers={customers}
              purchasingCustomers={purchasingCustomers}
              onSaveCustomerPayment={recordPayment}
              onSaveFarmerPayment={recordFarmerPayment}
            />
          </div>
        );
      })()}

      {/* Sub-page: Purchasing Customers (Farmers / Milk Suppliers) */}
      {activeSection === 'purchasing-customers' && (() => {
        const q = pcSearch.trim().toLowerCase();
        const filteredPc = purchasingCustomers.filter((pc) => {
          if (!q) return true;
          return `${pc.farmerCode || ''} ${pc.name} ${pc.phone} ${pc.place || ''} ${pc.address}`
            .toLowerCase()
            .includes(q);
        });
        const sortedPc =
          pcSortOrder === 'az'
            ? [...filteredPc].sort((a, b) => a.name.localeCompare(b.name))
            : pcSortOrder === 'za'
            ? [...filteredPc].sort((a, b) => b.name.localeCompare(a.name))
            : filteredPc;

        return (
        <div className="px-4 mt-2">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[13px] font-semibold text-slate-500">
                {sortedPc.length} Farmers / Suppliers
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPcExcelImport(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-[12px] font-semibold text-slate-700 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D]" /> Excel
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddPurchCust(true)}
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#15803D] cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Farmer
                </button>
              </div>
            </div>

            {/* Search Bar + A-Z / Z-A Sort */}
            <div className="mb-3 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pcSearch}
                  onChange={(e) => setPcSearch(e.target.value)}
                  placeholder="Search ID, name, mobile, place..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-[13px] focus:outline-none focus:border-[#15803D]"
                />
                {pcSearch && (
                  <button
                    type="button"
                    onClick={() => setPcSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  setPcSortOrder((prev) =>
                    prev === 'default' ? 'az' : prev === 'az' ? 'za' : 'default'
                  )
                }
                className={`shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-[12px] font-bold cursor-pointer ${
                  pcSortOrder !== 'default'
                    ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>
                  {pcSortOrder === 'az' ? 'A → Z' : pcSortOrder === 'za' ? 'Z → A' : 'Sort'}
                </span>
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {sortedPc.length === 0 ? (
                <p className="text-[13px] text-slate-400 py-6 text-center">
                  No purchasing customers match your search.
                </p>
              ) : (
                sortedPc.map((pc) => {
                  const farmerPurchases = purchases.filter(
                    (p) =>
                      p.farmerId === pc.id ||
                      p.farmerName.toLowerCase() === pc.name.toLowerCase()
                  );
                  const lifetimeAmt = farmerPurchases.reduce((s, p) => s + p.totalAmount, 0);
                  const legacyPaid = farmerPurchases
                    .filter((p) => p.paymentStatus === 'Paid')
                    .reduce((s, p) => s + p.totalAmount, 0);
                  const lumpPaid = (farmerPayments || [])
                    .filter((fp) => fp.farmerId === pc.id)
                    .reduce((s, fp) => s + fp.amount, 0);
                  const pendingAmt = Math.max(0, +(lifetimeAmt - legacyPaid - lumpPaid).toFixed(2));

                  return (
                    <div
                      key={pc.id}
                      onClick={() => navigate(`/app/admin/purchasing-customers/${pc.id}`)}
                      className="py-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50/70 px-1 rounded-xl"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[14.5px] font-semibold text-slate-800 truncate">
                            {pc.name}
                          </p>
                          {pc.farmerCode && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#15803D] text-[10.5px] font-bold">
                              #{pc.farmerCode}
                            </span>
                          )}
                        </div>
                        {pc.place && (
                          <p className="text-[11.5px] font-semibold text-[#15803D] truncate">
                            {pc.place}
                          </p>
                        )}
                        <p className="text-[12px] text-slate-400 mt-0.5 truncate">
                          {pc.phone || 'No mobile'} {pc.address ? `• ${pc.address}` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        {pendingAmt > 0 ? (
                          <p className="text-[13px] font-bold text-amber-600">
                            Pay {formatINR(pendingAmt)}
                          </p>
                        ) : (
                          <p className="text-[12px] font-semibold text-emerald-600">
                            Settled
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400">
                          LTV: {formatINR(lifetimeAmt)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
        );
      })()}

      {/* Sub-page: Notify Customers */}
      {activeSection === 'notify' && (() => {
        const targetCount = customers.filter((c) => {
          if (notifyGroup === 'Morning') return c.schedule === 'Morning';
          if (notifyGroup === 'Evening') return c.schedule === 'Evening';
          if (notifyGroup === 'Due') return c.dueAmount > 0;
          return true;
        }).length;
        return (
        <div className="px-4 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[12px] font-semibold text-slate-500">
                  Target Group
                </label>
                <span className="text-[11.5px] font-semibold text-[#15803D]">
                  {targetCount} {targetCount === 1 ? 'customer' : 'customers'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['All', 'Morning', 'Evening', 'Due'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setNotifyGroup(g)}
                    className={`py-2 rounded-xl text-[12.5px] font-semibold border cursor-pointer ${
                      notifyGroup === g
                        ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Announcement Message
              </label>
              <textarea
                rows={4}
                value={notifyMessage}
                onChange={(e) => setNotifyMessage(e.target.value)}
                placeholder="Write a message for your customers (e.g. morning delivery timing update or monthly bill reminder)..."
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[13.5px] resize-none focus:outline-none focus:border-[#15803D]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (!notifyMessage.trim()) return;
                navigator.clipboard?.writeText(notifyMessage.trim());
                setNotifyCopied(true);
              }}
              className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Copy className="w-4 h-4" />
              <span>{notifyCopied ? 'Message Copied to Share!' : 'Copy Message for WhatsApp / SMS'}</span>
            </button>
          </div>
        </div>
        );
      })()}

      {/* Sub-page: Settings */}
      {activeSection === 'settings' && (
        <div className="px-4 mt-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              localStorage.setItem('bf_cutoff_am', cutoffMorning);
              localStorage.setItem('bf_cutoff_pm', cutoffEvening);
              setSettingsSaved(true);
            }}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5"
          >
            {settingsSaved && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[12.5px] font-semibold text-emerald-700">
                Delivery cut-off settings saved.
              </div>
            )}
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Morning Cut-off Time
              </label>
              <input
                type="text"
                value={cutoffMorning}
                onChange={(e) => setCutoffMorning(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Evening Cut-off Time
              </label>
              <input
                type="text"
                value={cutoffEvening}
                onChange={(e) => setCutoffEvening(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14.5px] font-semibold cursor-pointer"
            >
              Save Settings
            </button>
          </form>
        </div>
      )}

      {/* Sub-page: Support */}
      {activeSection === 'support' && (
        <div className="px-4 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3 text-[13.5px]">
            <p className="font-bold text-slate-900">{profile.farmName} Support</p>
            <p className="text-slate-600">
              For account access, billing queries, or route assistance, contact the Business Owner:
            </p>
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 space-y-1">
              <p className="font-semibold text-slate-800">{profile.ownerName}</p>
              <p className="text-slate-600">{profile.phone}</p>
              <p className="text-slate-500 text-[12px]">{profile.address}</p>
            </div>
          </div>
        </div>
      )}

      {/* Edit Business Profile Modal */}
      {editingFarm && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setEditingFarm(false)}
        >
          <form
            onSubmit={handleSaveFarm}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up max-h-[85vh] overflow-y-auto"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[17px] font-bold text-slate-900">Edit Business Details</h3>
              <button
                type="button"
                onClick={() => setEditingFarm(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              {/* Business Logo Upload */}
              <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
                <DoodhLogo brandName={farmName} logoUrl={logoUrl} size="lg" />
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-bold text-slate-800">Business Logo</p>
                  <p className="text-[11px] text-slate-400">
                    Shown on Home, Login & all generated PDFs
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-[#15803D] border border-emerald-200 text-[12px] font-semibold hover:bg-emerald-100 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Logo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {logoUrl !== '/bijjam-farms-logo.jpg' && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl('/bijjam-farms-logo.jpg')}
                        className="text-[11.5px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Business Name
                </label>
                <input
                  type="text"
                  required
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="e.g. Bijjam Farms"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Registered Entity Name
                </label>
                <input
                  type="text"
                  value={registeredEntityName}
                  onChange={(e) => setRegisteredEntityName(e.target.value)}
                  placeholder="Registered company name"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  GST Number
                </label>
                <input
                  type="text"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  placeholder="GSTIN"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Company Address
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Enter company address"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D] resize-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Owner Name
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold hover:bg-emerald-700 cursor-pointer mt-2"
              >
                Save Business Details
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit User Modal */}
      {showUserModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setShowUserModal(false)}
        >
          <form
            onSubmit={handleSaveUser}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[17px] font-bold text-slate-900">
                {editingUser ? 'Edit User' : 'Add New User'}
              </h3>
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              {userError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[12px] font-semibold text-rose-600">
                  {userError}
                </div>
              )}
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Enter full name"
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
                  value={userPhone}
                  onChange={(e) => setUserPhone(e.target.value)}
                  placeholder="Mobile number"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Email ID *
                </label>
                <input
                  type="email"
                  required
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="user@bijjamfarms.com"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>
              {!editingUser && (
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={userPassword}
                    onChange={(e) => setUserPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                  />
                </div>
              )}
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                  Role / Access
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Owner', 'Admin', 'Manager', 'Delivery Agent'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setUserRole(r)}
                      className={`py-2 px-2 rounded-xl text-[12.5px] font-semibold border cursor-pointer ${
                        userRole === r
                          ? 'bg-emerald-50 border-[#15803D] text-[#15803D]'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={userSaving}
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer mt-2"
              >
                {userSaving ? 'Creating Account…' : editingUser ? 'Save User' : 'Add User'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Reset User Password Modal */}
      {resetPwdUser && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setResetPwdUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#15803D]" />
                <div>
                  <h3 className="text-[17px] font-bold text-slate-900">Reset User Password</h3>
                  <p className="text-[12px] text-slate-400">
                    {resetPwdUser.name} ({resetPwdUser.email || resetPwdUser.phone})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetPwdUser(null)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {resetMsg && (
              <div
                className={`p-2.5 rounded-xl text-[12.5px] font-semibold border ${
                  resetMsg.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {resetMsg.text}
              </div>
            )}

            {!resetPwdUser.email && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[12px] font-semibold text-amber-800">
                This user has no login email configured. Add an email in Edit User first.
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setResetMsg(null);
                setResetSaving(true);
                const res = await resetUserPassword({
                  userId: resetPwdUser.id,
                  email: resetPwdUser.email,
                  newPassword: resetNewPwd,
                });
                setResetSaving(false);
                if (!res.ok) {
                  setResetMsg({ type: 'err', text: res.error || 'Failed to reset password.' });
                  return;
                }
                setResetNewPwd('');
                setResetMsg({ type: 'ok', text: res.message || 'Password reset.' });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  New Password (min 6 characters)
                </label>
                <input
                  type="password"
                  minLength={6}
                  required
                  value={resetNewPwd}
                  onChange={(e) => setResetNewPwd(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#15803D]"
                />
              </div>
              <button
                type="submit"
                disabled={resetSaving || resetNewPwd.trim().length < 6 || !resetPwdUser.email}
                className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-emerald-700 disabled:opacity-50 text-white text-[14px] font-semibold cursor-pointer"
              >
                {resetSaving ? 'Changing Password…' : 'Set New Password'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setShowAddProduct(false)}
        >
          <form
            onSubmit={handleAddProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[17px] font-bold text-slate-900">
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddProduct(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="e.g. Buffalo Milk"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
                />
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
                    value={prodQty}
                    onChange={(e) => setProdQty(e.target.value)}
                    placeholder="500"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Unit *
                  </label>
                  <select
                    value={prodUnitType}
                    onChange={(e) => setProdUnitType(e.target.value as MeasurementUnit)}
                    className="w-full border border-slate-200 rounded-xl px-2.5 py-2.5 text-[14px] bg-white"
                  >
                    <option value="ml">ml</option>
                    <option value="lit">lit</option>
                    <option value="kg">kg</option>
                    <option value="gm">gm</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Price (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="any"
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    placeholder="45"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    HSN Code
                  </label>
                  <input
                    type="text"
                    value={prodHsn}
                    onChange={(e) => setProdHsn(e.target.value)}
                    placeholder="0401"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    GST %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={28}
                    step="0.5"
                    value={prodGst}
                    onChange={(e) => setProdGst(e.target.value)}
                    placeholder="0"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold cursor-pointer"
              >
                {editingProduct ? 'Save Product' : 'Add Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Route Modal */}
      {showAddRoute && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setShowAddRoute(false)}
        >
          <form
            onSubmit={handleAddRoute}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[17px] font-bold text-slate-900">
                {editingRoute ? 'Edit Route' : 'Add Route'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddRoute(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                required
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                placeholder="Route Name"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={routeSchedule}
                  onChange={(e) => setRouteSchedule(e.target.value as ScheduleType)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px] bg-white"
                >
                  <option value="Morning">Morning</option>
                  <option value="Evening">Evening</option>
                </select>
                <select
                  value={routeAgentId}
                  onChange={(e) => setRouteAgentId(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px] bg-white"
                >
                  {agents.length === 0 ? (
                    <option value="">Unassigned (optional)</option>
                  ) : (
                    agents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold cursor-pointer"
              >
                {editingRoute ? 'Save Route' : 'Add Route'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Purchasing Customer Modal (Name, Mobile Number, Address only) */}
      {showAddPurchCust && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setShowAddPurchCust(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPcError('');
              if (!pcName.trim() || !pcPhone.trim()) return;
              const cleanCode = pcFarmerCode.trim();
              if (cleanCode) {
                const dup = purchasingCustomers.find((x) => x.farmerCode === cleanCode);
                if (dup) {
                  setPcError(`Unique Farmer ID #${cleanCode} is already assigned to ${dup.name}.`);
                  return;
                }
              }
              addPurchasingCustomer({
                farmerCode: cleanCode || undefined,
                name: pcName.trim(),
                phone: pcPhone.trim(),
                place: pcPlace || 'Bhadrachalam',
                address: pcAddress.trim(),
                milkType: 'Buffalo Milk',
                defaultRate: 0,
                schedule: 'Morning',
                active: true,
              });
              setPcFarmerCode('');
              setPcName('');
              setPcPhone('');
              setPcAddress('');
              setPcError('');
              setShowAddPurchCust(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[17px] font-bold text-slate-900">
                Add Purchasing Customer
              </h3>
              <button
                type="button"
                onClick={() => setShowAddPurchCust(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              {pcError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[12.5px] font-semibold text-rose-700">
                  {pcError}
                </div>
              )}
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Unique Farmer ID (Numeric)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={pcFarmerCode}
                  onChange={(e) => setPcFarmerCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="e.g. 101"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] font-semibold"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  required
                  value={pcName}
                  onChange={(e) => setPcName(e.target.value)}
                  placeholder="Farmer / Supplier Name"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={pcPhone}
                  onChange={(e) => setPcPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[12px] font-semibold text-slate-500">
                    Place
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPcNewPlace((s) => !s)}
                    className="text-[11.5px] font-bold text-[#15803D] cursor-pointer"
                  >
                    {showPcNewPlace ? 'Cancel' : '+ Add New Place'}
                  </button>
                </div>
                {showPcNewPlace ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={pcNewPlaceInput}
                      onChange={(e) => setPcNewPlaceInput(e.target.value)}
                      placeholder="Enter new place name"
                      className="flex-1 border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = pcNewPlaceInput.trim();
                        if (!clean) return;
                        addPlace(clean);
                        setPcPlace(clean);
                        setPcNewPlaceInput('');
                        setShowPcNewPlace(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#15803D] text-white text-[13px] font-bold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    value={pcPlace}
                    onChange={(e) => setPcPlace(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] bg-white"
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
                  value={pcAddress}
                  onChange={(e) => setPcAddress(e.target.value)}
                  placeholder="Village / Address (optional)"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px] resize-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold cursor-pointer"
              >
                Create Purchasing Profile
              </button>
            </div>
          </form>
        </div>
      )}

      <CustomerExcelImportModal
        isOpen={showPcExcelImport}
        onClose={() => setShowPcExcelImport(false)}
        title="Import Purchasing Customers (Excel)"
        templateFilename="purchasing-customers-template.xlsx"
        includeFarmerCode
        onImport={(rows) => {
          const allPlaces = places && places.length > 0 ? places : ['Bhadrachalam', 'Sarapaka'];
          const seenCodes = new Set(
            purchasingCustomers
              .map((pc) => pc.farmerCode)
              .filter((code): code is string => Boolean(code))
          );
          rows.forEach((r) => {
            const rawPlace = r.place.trim();
            const canonicalPlace =
              allPlaces.find((p) => p.toLowerCase() === rawPlace.toLowerCase()) ||
              rawPlace ||
              'Bhadrachalam';
            if (rawPlace) addPlace(canonicalPlace);

            let validCode = r.farmerCode?.trim() || undefined;
            if (validCode && seenCodes.has(validCode)) {
              validCode = undefined;
            } else if (validCode) {
              seenCodes.add(validCode);
            }

            addPurchasingCustomer({
              farmerCode: validCode,
              name: r.name.trim(),
              phone: r.phone.trim(),
              place: canonicalPlace,
              address: r.address.trim(),
              milkType: 'Buffalo Milk',
              defaultRate: 0,
              schedule: 'Morning',
              active: true,
            });
          });
        }}
      />

      {/* Purchasing Customer Profile Modal */}
      {selectedPurchCust && (() => {
        const farmerPurchases = purchases.filter(
          (p) =>
            p.farmerId === selectedPurchCust.id ||
            p.farmerName.toLowerCase() === selectedPurchCust.name.toLowerCase()
        );
        const lifetimePurchase = farmerPurchases.reduce((s, p) => s + p.totalAmount, 0);
        const pendingPayable = farmerPurchases
          .filter((p) => p.paymentStatus === 'Pending')
          .reduce((s, p) => s + p.totalAmount, 0);
        const paidToFarmer = lifetimePurchase - pendingPayable;
        const totalLitres = farmerPurchases.reduce((s, p) => s + p.quantityLitres, 0);

        return (
          <div
            className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
            onClick={() => setSelectedPurchCust(null)}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!editPcName.trim()) return;
                updatePurchasingCustomer({
                  ...selectedPurchCust,
                  name: editPcName.trim(),
                  phone: editPcPhone.trim(),
                  address: editPcAddress.trim(),
                });
                setSelectedPurchCust(null);
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up max-h-[90vh] overflow-y-auto"
            >
              <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-[18px] font-bold text-slate-900">
                    {selectedPurchCust.name}
                  </h3>
                  <p className="text-[12px] text-slate-400">Purchasing Customer Profile</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPurchCust(null)}
                  className="p-1 text-slate-400 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Lifetime Purchase & Payable Summary */}
              <div className="grid grid-cols-2 gap-2.5 mb-4">
                <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/70">
                  <p className="text-[11px] font-semibold text-amber-800 uppercase">
                    Pending to Pay
                  </p>
                  <p className="text-[18px] font-extrabold text-amber-600 mt-0.5">
                    {formatINR(pendingPayable)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Paid: {formatINR(paidToFarmer)}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                  <p className="text-[11px] font-semibold text-[#15803D] uppercase">
                    Lifetime Purchase
                  </p>
                  <p className="text-[18px] font-extrabold text-[#15803D] mt-0.5">
                    {formatINR(lifetimePurchase)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {totalLitres.toFixed(1)} L • {farmerPurchases.length} entries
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
                    value={editPcName}
                    onChange={(e) => setEditPcName(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={editPcPhone}
                    onChange={(e) => setEditPcPhone(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                    Address
                  </label>
                  <input
                    type="text"
                    value={editPcAddress}
                    onChange={(e) => setEditPcAddress(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-[14px]"
                  />
                </div>

                {farmerPurchases.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-[12px] font-bold text-slate-700 mb-2">
                      Recent Purchases
                    </p>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {farmerPurchases.slice(0, 10).map((fp) => (
                        <div
                          key={fp.id}
                          className="px-3 py-2 rounded-xl bg-slate-50 flex items-center justify-between text-[12px]"
                        >
                          <div>
                            <p className="font-semibold text-slate-800">
                              {fp.date} • {fp.milkType} ({fp.quantityLitres} L)
                            </p>
                            <p className="text-slate-400">{formatINR(fp.totalAmount)}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => togglePurchasePaid(fp.id)}
                            className={`px-2 py-0.5 rounded-full font-semibold cursor-pointer ${
                              fp.paymentStatus === 'Paid'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {fp.paymentStatus}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold cursor-pointer"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Add Delivery Boy Modal */}
      {showAddAgent && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setShowAddAgent(false)}
        >
          <form
            onSubmit={handleAddAgent}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 animate-slide-up"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[17px] font-bold text-slate-900">
                {editingAgent ? 'Edit Delivery Boy' : 'Add Delivery Boy'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddAgent(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                required
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                placeholder="Delivery Boy Name"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
              />
              <input
                type="tel"
                value={agentPhone}
                onChange={(e) => setAgentPhone(e.target.value)}
                placeholder="Phone Number"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold cursor-pointer"
              >
                {editingAgent ? 'Save Delivery Boy' : 'Add Delivery Boy'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
