import React from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import type { UserRole } from './types';
import { BottomNav } from './components/BottomNav';
import { HomeScreen } from './screens/HomeScreen';
import { DeliveriesScreen } from './screens/DeliveriesScreen';
import { BillsScreen } from './screens/BillsScreen';
import { CustomersScreen } from './screens/CustomersScreen';
import { SellingCustomerDetailScreen } from './screens/SellingCustomerDetailScreen';
import { PurchasingCustomerDetailScreen } from './screens/PurchasingCustomerDetailScreen';
import { PurchaseScreen } from './screens/PurchaseScreen';
import { AdminScreen } from './screens/AdminScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { LoginScreen } from './screens/LoginScreen';

const ALL_ROLES: UserRole[] = ['Owner', 'Admin', 'Manager', 'Delivery Agent'];
const MANAGEMENT_ROLES: UserRole[] = ['Owner', 'Admin', 'Manager'];
const ADMIN_ROLES: UserRole[] = ['Owner', 'Admin'];
const ADMIN_ONLY_SECTIONS = new Set(['products', 'routes', 'users', 'agents']);

const RequireRole: React.FC<{
  allowedRoles: UserRole[];
  fallbackPath?: string;
  children: React.ReactNode;
}> = ({ allowedRoles, fallbackPath = '/app/home', children }) => {
  const { currentUser } = useApp();
  if (!allowedRoles.includes(currentUser.role)) {
    return <Navigate to={fallbackPath} replace />;
  }
  return <>{children}</>;
};

const ProtectedAdminSection: React.FC = () => {
  const { section } = useParams<{ section?: string }>();
  const { currentUser } = useApp();

  if (section && ADMIN_ONLY_SECTIONS.has(section) && !ADMIN_ROLES.includes(currentUser.role)) {
    return <Navigate to="/app/admin" replace />;
  }
  return <AdminScreen />;
};

const ProtectedAppShell: React.FC = () => {
  const { isAuthenticated, authLoading, currentUser, logout, activeTab, setActiveTab, dbError, clearDbError } = useApp();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen w-full bg-slate-200/70 flex justify-center">
        <div className="w-full max-w-[430px] min-h-screen bg-[#F4F8F5] shadow-2xl flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-full border-3 border-emerald-200 border-t-[#15803D] animate-spin" />
          <p className="text-[13px] font-semibold text-slate-500">Checking session…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!currentUser.active) {
    return (
      <div className="min-h-screen w-full bg-slate-200/70 flex justify-center">
        <div className="w-full max-w-[430px] min-h-screen bg-[#F4F8F5] shadow-2xl flex flex-col items-center justify-center p-6 text-center gap-4">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-md space-y-3 w-full">
            <h2 className="text-[18px] font-bold text-slate-800">Account Inactive</h2>
            <p className="text-[13px] text-slate-500">
              Your account ({currentUser.email || currentUser.name}) is currently deactivated. Please contact the farm owner or admin.
            </p>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full py-2.5 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-[14px] font-semibold transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-slate-200/70 flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-[#F4F8F5] shadow-2xl flex flex-col relative">
        {dbError && (
          <div className="bg-rose-600 text-white px-4 py-2 text-[12px] font-semibold flex items-center justify-between gap-2 z-40">
            <span className="truncate">Sync error: {dbError}</span>
            <button
              type="button"
              onClick={clearDbError}
              className="underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
        <main className="flex-1 overflow-y-auto">
          <Routes>
            <Route index element={<Navigate to="/app/home" replace />} />
            <Route
              path="home"
              element={
                <RequireRole allowedRoles={ALL_ROLES}>
                  <HomeScreen />
                </RequireRole>
              }
            />
            <Route
              path="deliveries"
              element={
                <RequireRole allowedRoles={ALL_ROLES}>
                  <DeliveriesScreen />
                </RequireRole>
              }
            />
            <Route
              path="bills"
              element={
                <RequireRole allowedRoles={MANAGEMENT_ROLES}>
                  <BillsScreen />
                </RequireRole>
              }
            />
            <Route
              path="purchase"
              element={
                <RequireRole allowedRoles={MANAGEMENT_ROLES}>
                  <PurchaseScreen />
                </RequireRole>
              }
            />
            <Route path="customers" element={<Navigate to="/app/admin/customers" replace />} />
            <Route path="customers/:customerId" element={<Navigate to="/app/admin/customers" replace />} />
            <Route
              path="admin"
              element={
                <RequireRole allowedRoles={ALL_ROLES}>
                  <AdminScreen />
                </RequireRole>
              }
            />
            <Route
              path="admin/customers"
              element={
                <RequireRole allowedRoles={MANAGEMENT_ROLES} fallbackPath="/app/admin">
                  <CustomersScreen isAdminSubpage />
                </RequireRole>
              }
            />
            <Route
              path="admin/customers/:customerId"
              element={
                <RequireRole allowedRoles={MANAGEMENT_ROLES} fallbackPath="/app/admin">
                  <SellingCustomerDetailScreen />
                </RequireRole>
              }
            />
            <Route
              path="admin/purchasing-customers/:farmerId"
              element={
                <RequireRole allowedRoles={MANAGEMENT_ROLES} fallbackPath="/app/admin">
                  <PurchasingCustomerDetailScreen />
                </RequireRole>
              }
            />
            <Route
              path="admin/reports"
              element={
                <RequireRole allowedRoles={ADMIN_ROLES} fallbackPath="/app/admin">
                  <ReportsScreen />
                </RequireRole>
              }
            />
            <Route
              path="admin/reports/:reportType"
              element={
                <RequireRole allowedRoles={ADMIN_ROLES} fallbackPath="/app/admin">
                  <ReportsScreen />
                </RequireRole>
              }
            />
            <Route path="admin/:section" element={<ProtectedAdminSection />} />
            <Route path="*" element={<Navigate to="/app/home" replace />} />
          </Routes>
        </main>
        <BottomNav activeTab={activeTab} onChange={setActiveTab} />
      </div>
    </div>
  );
};

const AppRoutes: React.FC = () => {
  const { isAuthenticated, authLoading } = useApp();

  if (authLoading) {
    return (
      <div className="min-h-screen w-full bg-slate-200/70 flex justify-center">
        <div className="w-full max-w-[430px] min-h-screen bg-[#F4F8F5] shadow-2xl flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-full border-3 border-emerald-200 border-t-[#15803D] animate-spin" />
          <p className="text-[13px] font-semibold text-slate-500">Loading Bijjam Farms…</p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={isAuthenticated ? '/app/home' : '/login'} replace />}
      />
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/app/home" replace /> : <LoginScreen />}
      />
      <Route path="/app/*" element={<ProtectedAppShell />} />
      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? '/app/home' : '/login'} replace />}
      />
    </Routes>
  );
};

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  );
}

export default App;
