import React from 'react';
import { Home, Truck, ReceiptText, ShoppingBasket, SlidersHorizontal } from 'lucide-react';
import { TabId } from '../types';
import { useApp } from '../context/AppContext';

interface BottomNavProps {
  activeTab: TabId;
  onChange: (tab: TabId) => void;
}

const TABS: {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'deliveries', label: 'Deliveries', icon: Truck },
  { id: 'bills', label: 'Bills', icon: ReceiptText },
  { id: 'purchase', label: 'Purchase', icon: ShoppingBasket },
  { id: 'admin', label: 'Admin', icon: SlidersHorizontal },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChange }) => {
  const { currentUser } = useApp();
  const visibleTabs =
    currentUser.role === 'Delivery Agent'
      ? TABS.filter((t) => t.id === 'home' || t.id === 'deliveries' || t.id === 'admin')
      : TABS;

  return (
    <nav className="sticky bottom-0 z-30 bg-white border-t border-slate-200/80 px-2 pt-2 pb-2.5 flex items-center justify-around shadow-[0_-4px_16px_rgba(15,23,42,0.04)]">
      {visibleTabs.map(({ id, label, icon: Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={`flex flex-col items-center justify-center gap-1 min-w-[60px] py-0.5 transition-colors cursor-pointer ${
              isActive ? 'text-[#15803D]' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Icon className="w-[22px] h-[22px]" strokeWidth={isActive ? 2.2 : 1.75} />
            <span className={`text-[11px] leading-none ${isActive ? 'font-semibold' : 'font-medium'}`}>
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
