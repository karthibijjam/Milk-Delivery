import React from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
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

const ProtectedAppShell: React.FC = () => {
  const { isAuthenticated, authLoading, activeTab, setActiveTab, dbError, clearDbError } = useApp();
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
            <Route path="home" element={<HomeScreen />} />
            <Route path="deliveries" element={<DeliveriesScreen />} />
            <Route path="bills" element={<BillsScreen />} />
            <Route path="purchase" element={<PurchaseScreen />} />
            <Route path="customers" element={<Navigate to="/app/admin/customers" replace />} />
            <Route path="customers/:customerId" element={<Navigate to="/app/admin/customers" replace />} />
            <Route path="admin" element={<AdminScreen />} />
            <Route path="admin/customers" element={<CustomersScreen isAdminSubpage />} />
            <Route path="admin/customers/:customerId" element={<SellingCustomerDetailScreen />} />
            <Route
              path="admin/purchasing-customers/:farmerId"
              element={<PurchasingCustomerDetailScreen />}
            />
            <Route path="admin/reports" element={<ReportsScreen />} />
            <Route path="admin/reports/:reportType" element={<ReportsScreen />} />
            <Route path="admin/:section" element={<AdminScreen />} />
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
