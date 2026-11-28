import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bike,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Copy,
  FileBarChart2,
  HelpCircle,
  IndianRupee,
  Languages,
  LogOut,
  Milk,
  Plus,
  Route as RouteIcon,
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
import { AppUser, MilkPurchase, ScheduleType, UserRole } from '../types';
import { formatINR, getDateISO } from '../utils/format';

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
    payments,
    currentUser,
    session,
    updateProfile,
    addProduct,
    updateProduct,
    addRoute,
    addAgent,
    addSpotOrder,
    updateCustomer,
    addPurchasingCustomer,
    updatePurchasingCustomer,
    addUser,
    updateUser,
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

  // Add Product modal state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodUnit, setProdUnit] = useState('500 ml');
  const [prodPrice, setProdPrice] = useState('45');

  // Add Route modal state
  const [showAddRoute, setShowAddRoute] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [routeSchedule, setRouteSchedule] = useState<ScheduleType>('Morning');
  const [routeAgentId, setRouteAgentId] = useState(agents[0]?.id || '');

  useEffect(() => {
    if (!routeAgentId && agents.length > 0) {
      setRouteAgentId(agents[0].id);
    }
  }, [agents, routeAgentId]);

  // Add Agent modal state
  const [showAddAgent, setShowAddAgent] = useState(false);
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

  // Spot Order state
  const [spotCustId, setSpotCustId] = useState(customers[0]?.id || '');
  const [spotProdId, setSpotProdId] = useState(products[0]?.id || '');
  const [spotQty, setSpotQty] = useState(1);
  const [spotDate, setSpotDate] = useState(getDateISO(0));
  const [spotSchedule, setSpotSchedule] = useState<ScheduleType>('Morning');
  const [spotSuccess, setSpotSuccess] = useState(false);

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

  // Purchasing Customers modal state
  const [showAddPurchCust, setShowAddPurchCust] = useState(false);
  const [pcName, setPcName] = useState('');
  const [pcPhone, setPcPhone] = useState('');
  const [pcAddress, setPcAddress] = useState('');
  const [pcMilkType, setPcMilkType] = useState<MilkPurchase['milkType']>('Buffalo Milk');
  const [pcRate, setPcRate] = useState('65');
  const [pcSchedule, setPcSchedule] = useState<ScheduleType>('Morning');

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
    addProduct({
      name: prodName.trim(),
      unit: prodUnit.trim() || '500 ml',
      price: Math.max(1, Number(prodPrice) || 40),
      active: true,
    });
    setProdName('');
    setShowAddProduct(false);
  };

  const handleAddRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName.trim()) return;
    addRoute({
      name: routeName.trim(),
      schedule: routeSchedule,
      agentId: routeAgentId || agents[0]?.id || '',
    });
    setRouteName('');
    setShowAddRoute(false);
  };

  const handleAddAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentName.trim()) return;
    addAgent({
      name: agentName.trim(),
      phone: agentPhone.trim(),
      active: true,
    });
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
    payments: 'Payments Received',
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
                  <span>Payments Received</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-slate-400">{payments.length}</span>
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
                onClick={() => setShowAddProduct(true)}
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
                    <div>
                      <p className="text-[14.5px] font-semibold text-slate-800">{p.name}</p>
                      <p className="text-[12px] text-slate-400">{p.unit}</p>
                    </div>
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
                onClick={() => setShowAddRoute(true)}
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
                      <div>
                        <p className="text-[14.5px] font-semibold text-slate-800 capitalize">
                          {r.name}
                        </p>
                        <p className="text-[12px] text-slate-400">
                          {r.schedule} • {ag?.name || 'Unassigned'}
                        </p>
                      </div>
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
                onClick={() => setShowAddAgent(true)}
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
                    <div>
                      <p className="text-[14.5px] font-semibold text-slate-800">{a.name}</p>
                      <p className="text-[12px] text-slate-400">{a.phone}</p>
                    </div>
                    <span className="text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      Active
                    </span>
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
                onChange={(e) => setSpotProdId(e.target.value)}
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
      {activeSection === 'subscriptions' && (
        <div className="px-4 mt-2 space-y-2.5">
          {customers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-[13.5px] text-slate-400">
              No active customer subscriptions yet.
            </div>
          ) : (
            customers.map((c) => {
              const prod = products.find((p) => p.id === c.productId);
              return (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold text-slate-900 truncate">{c.name}</p>
                    <p className="text-[12.5px] text-slate-500 mt-0.5">
                      {c.schedule} • {prod ? `${prod.name} (${prod.unit})` : 'No product'} ×{' '}
                      {c.quantity}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateCustomer({ ...c, isOnVacation: !c.isOnVacation })}
                    className={`shrink-0 px-3 py-1 rounded-full text-[12px] font-semibold cursor-pointer ${
                      c.isOnVacation
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-emerald-50 text-[#15803D] border border-emerald-200'
                    }`}
                  >
                    {c.isOnVacation ? 'Paused' : 'Active'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Sub-page: Payments Received */}
      {activeSection === 'payments' && (
        <div className="px-4 mt-2 space-y-2.5">
          {payments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-[13.5px] text-slate-400">
              No payments received yet.
            </div>
          ) : (
            payments.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between"
              >
                <div>
                  <p className="text-[15px] font-bold text-slate-800">{p.customerName}</p>
                  <p className="text-[12px] text-slate-400 mt-0.5">
                    {p.date} • {p.mode} {p.note ? `• ${p.note}` : ''}
                  </p>
                </div>
                <span className="text-[16px] font-extrabold text-emerald-600">
                  +{formatINR(p.amount)}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sub-page: Purchasing Customers (Farmers / Milk Suppliers) */}
      {activeSection === 'purchasing-customers' && (
        <div className="px-4 mt-2">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[13px] font-semibold text-slate-500">
                {purchasingCustomers.length} Farmers / Suppliers
              </p>
              <button
                type="button"
                onClick={() => setShowAddPurchCust(true)}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#15803D] cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Farmer
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {purchasingCustomers.length === 0 ? (
                <p className="text-[13px] text-slate-400 py-6 text-center">
                  No purchasing customers (farmers) added yet.
                </p>
              ) : (
                purchasingCustomers.map((pc) => (
                  <div key={pc.id} className="py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-semibold text-slate-800 truncate">
                        {pc.name}
                      </p>
                      <p className="text-[12px] text-slate-400 mt-0.5 truncate">
                        {pc.schedule} • {pc.milkType} • ₹{pc.defaultRate}/L
                        {pc.phone ? ` • ${pc.phone}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updatePurchasingCustomer({ ...pc, active: !pc.active })}
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full cursor-pointer shrink-0 ${
                        pc.active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {pc.active ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* Sub-page: Notify Customers */}
      {activeSection === 'notify' && (
        <div className="px-4 mt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3.5">
            <div>
              <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                Target Group
              </label>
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
      )}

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
              <h3 className="text-[17px] font-bold text-slate-900">Add Product</h3>
              <button
                type="button"
                onClick={() => setShowAddProduct(false)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Product Name (e.g. Buffalo Milk)"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={prodUnit}
                  onChange={(e) => setProdUnit(e.target.value)}
                  placeholder="Unit (e.g. 500 ml)"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
                />
                <input
                  type="number"
                  min={1}
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  placeholder="Price ₹"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold cursor-pointer"
              >
                Add Product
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
              <h3 className="text-[17px] font-bold text-slate-900">Add Route</h3>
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
                Add Route
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Purchasing Customer Modal */}
      {showAddPurchCust && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
          onClick={() => setShowAddPurchCust(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!pcName.trim()) return;
              addPurchasingCustomer({
                name: pcName.trim(),
                phone: pcPhone.trim(),
                address: pcAddress.trim(),
                milkType: pcMilkType,
                defaultRate: Math.max(1, Number(pcRate) || 60),
                schedule: pcSchedule,
                active: true,
              });
              setPcName('');
              setPcPhone('');
              setPcAddress('');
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
              <input
                type="text"
                required
                value={pcName}
                onChange={(e) => setPcName(e.target.value)}
                placeholder="Farmer / Supplier Name *"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  value={pcPhone}
                  onChange={(e) => setPcPhone(e.target.value)}
                  placeholder="Mobile Number"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
                />
                <select
                  value={pcSchedule}
                  onChange={(e) => setPcSchedule(e.target.value as ScheduleType)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px] bg-white"
                >
                  <option value="Morning">Morning</option>
                  <option value="Evening">Evening</option>
                </select>
              </div>
              <input
                type="text"
                value={pcAddress}
                onChange={(e) => setPcAddress(e.target.value)}
                placeholder="Village / Address"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={pcMilkType}
                  onChange={(e) => setPcMilkType(e.target.value as MilkPurchase['milkType'])}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[14px] bg-white"
                >
                  <option value="Buffalo Milk">Buffalo Milk</option>
                  <option value="Cow Milk">Cow Milk</option>
                  <option value="Mixed Milk">Mixed Milk</option>
                </select>
                <input
                  type="number"
                  min={1}
                  step="0.5"
                  value={pcRate}
                  onChange={(e) => setPcRate(e.target.value)}
                  placeholder="Default Rate ₹/L"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14.5px] font-semibold cursor-pointer"
              >
                Save Purchasing Customer
              </button>
            </div>
          </form>
        </div>
      )}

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
              <h3 className="text-[17px] font-bold text-slate-900">Add Delivery Boy</h3>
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
                Add Delivery Boy
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
