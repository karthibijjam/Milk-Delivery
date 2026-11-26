import React, { useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Building2,
  CheckCircle2,
  ChevronRight,
  FileBarChart2,
  LogOut,
  Milk,
  Plus,
  Route as RouteIcon,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { DoodhLogo } from '../components/DoodhLogo';
import { AppUser, ScheduleType, UserRole } from '../types';
import { formatINR } from '../utils/format';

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

type AdminSection = 'profile' | 'business' | 'products' | 'routes' | 'users' | 'agents';

export const AdminScreen: React.FC = () => {
  const {
    profile,
    products,
    routes,
    agents,
    users,
    currentUser,
    session,
    updateProfile,
    addProduct,
    updateProduct,
    addRoute,
    addAgent,
    addUser,
    updateUser,
    updateOwnProfile,
    switchCurrentUser,
    logout,
  } = useApp();

  const isOwner = currentUser.role === 'Owner';

  const navigate = useNavigate();
  const { section } = useParams<{ section?: string }>();
  const activeSection = (
    ['profile', 'business', 'products', 'routes', 'users', 'agents'].includes(section || '')
      ? section
      : null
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
  const [profPassword, setProfPassword] = useState('');
  const [profSaving, setProfSaving] = useState(false);
  const [profMsg, setProfMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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
      agentId: routeAgentId || agents[0]?.id || 'a-1',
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

  const SECTION_TITLES: Record<AdminSection, string> = {
    profile: 'My Profile',
    business: 'Business Details',
    products: 'Products & Rates',
    routes: 'Routes',
    users: 'Users & Access',
    agents: 'Delivery Agents',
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
          <div>
            <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Admin</h1>
            <p className="text-[12.5px] text-slate-400 font-medium">
              Manage business, products, routes, users & agents
            </p>
          </div>
        )}
      </div>

      {/* Main Admin Hub (Collapsed Cards) */}
      {!activeSection && (
        <div className="px-4 space-y-3 mt-2">
          {/* Current Logged-in User Card (Clickable -> opens My Profile) */}
          <button
            type="button"
            onClick={() => {
              setProfName(currentUser.name);
              setProfPhone(currentUser.phone);
              setProfEmail(currentUser.email || session?.user?.email || '');
              setProfPassword('');
              setProfMsg(null);
              navigate('/app/admin/profile');
            }}
            className="w-full bg-gradient-to-r from-[#14532D] to-[#15803D] rounded-2xl p-4 text-white shadow-sm flex items-center justify-between gap-3 text-left hover:opacity-95 transition-opacity cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-white/15 border border-white/25 flex items-center justify-center font-bold text-[17px] shrink-0">
                {currentUser.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">
                  Logged In User • Tap to Edit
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

          {[
            {
              id: 'business' as const,
              title: 'Business Details',
              subtitle: isOwner
                ? `${profile.farmName}${profile.gstNumber ? ` • GST: ${profile.gstNumber}` : ''}`
                : profile.farmName,
              icon: Building2,
            },
            {
              id: 'products' as const,
              title: 'Products & Rates',
              subtitle: `${products.length} Products • ${products.filter((p) => p.active).length} Active`,
              icon: Milk,
            },
            {
              id: 'routes' as const,
              title: 'Routes',
              subtitle: `${routes.length} Routes configured`,
              icon: RouteIcon,
            },
            {
              id: 'users' as const,
              title: 'Users & Access',
              subtitle: `${users.length} Users • Logged in: ${currentUser.name}`,
              icon: Users,
            },
            {
              id: 'agents' as const,
              title: 'Delivery Agents',
              subtitle: `${agents.length} Agents active`,
              icon: Bike,
            },
          ].map(({ id, title, subtitle, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => navigate(`/app/admin/${id}`)}
              className="w-full bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3 shadow-[0_1px_3px_rgba(15,23,42,0.02)] hover:border-emerald-300 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#15803D] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[15.5px] font-bold text-slate-900">{title}</p>
                  <p className="text-[12.5px] text-slate-400 truncate mt-0.5">{subtitle}</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>
          ))}

          {/* Reports Card */}
          <button
            type="button"
            onClick={() => navigate('/app/admin/reports')}
            className="w-full bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3 shadow-[0_1px_3px_rgba(15,23,42,0.02)] hover:border-emerald-300 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#15803D] flex items-center justify-center shrink-0">
                <FileBarChart2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[15.5px] font-bold text-slate-900">Reports</p>
                <p className="text-[12.5px] text-slate-400 truncate mt-0.5">
                  Sales Bills, Customers, Products, Payments, Deliveries, Purchase Bills
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
          </button>

          {/* Logout */}
          <div className="pt-2">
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
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-emerald-50 text-[#15803D] font-bold text-[17px] flex items-center justify-center">
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-[15px] font-bold text-slate-900">{currentUser.name}</p>
                  <p className="text-[12px] text-slate-400">Access Role</p>
                </div>
              </div>
              <span className="text-[12px] font-semibold px-3 py-1 rounded-full bg-emerald-50 text-[#15803D] border border-emerald-200">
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
              <label className="block text-[12px] font-semibold text-slate-500 mb-1">
                Name
              </label>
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

      {/* Sub-page: Products & Rates */}
      {activeSection === 'products' && (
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
              {products.map((p) => (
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
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Sub-page: Routes */}
      {activeSection === 'routes' && (
        <div className="px-4 mt-2">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[13px] font-semibold text-slate-500">
                {routes.length} Routes
              </p>
              <button
                type="button"
                onClick={() => setShowAddRoute(true)}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#15803D] cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Route
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {routes.map((r) => {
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
              })}
            </div>
          </section>
        </div>
      )}

      {/* Sub-page: Users & Access */}
      {activeSection === 'users' && (
        <div className="px-4 mt-2">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[13px] font-semibold text-slate-500">
                {users.length} Users
              </p>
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
                      {isCurrent ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-[#15803D] border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Logged In
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => switchCurrentUser(u.id)}
                          className="text-[11.5px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-[#15803D] transition-colors cursor-pointer"
                        >
                          Log In
                        </button>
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

      {/* Sub-page: Delivery Agents */}
      {activeSection === 'agents' && (
        <div className="px-4 mt-2">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[13px] font-semibold text-slate-500">
                {agents.length} Delivery Agents
              </p>
              <button
                type="button"
                onClick={() => setShowAddAgent(true)}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#15803D] cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Agent
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {agents.map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-[14.5px] font-semibold text-slate-800">{a.name}</p>
                    <p className="text-[12px] text-slate-400">{a.phone}</p>
                  </div>
                  <span className="text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                    Active
                  </span>
                </div>
              ))}
            </div>
          </section>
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
                  placeholder="e.g. Karthik Reddy Bijjam Consumer Products (OPC) Private Limited"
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
                  placeholder="e.g. 12ZF345678sd"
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
                placeholder="Product Name (e.g. Paneer)"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-[14px]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={prodUnit}
                  onChange={(e) => setProdUnit(e.target.value)}
                  placeholder="Unit (e.g. 200 g)"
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
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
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

      {/* Add Agent Modal */}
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
              <h3 className="text-[17px] font-bold text-slate-900">Add Delivery Agent</h3>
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
                placeholder="Agent Name"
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
                Add Agent
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
