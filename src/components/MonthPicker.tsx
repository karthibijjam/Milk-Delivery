import React, { useRef } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { formatMonthLabel } from '../utils/format';

interface MonthPickerProps {
  value: string; // YYYY-MM
  onChange: (nextMonthISO: string) => void;
}

export const MonthPicker: React.FC<MonthPickerProps> = ({ value, onChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const openPicker = () => {
    const el = inputRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
      } catch {
        el.focus();
        el.click();
      }
    } else {
      el.focus();
      el.click();
    }
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={openPicker}
        className="inline-flex items-center gap-1.5 bg-white border border-emerald-200/80 text-[#15803D] text-[13px] font-semibold px-3 py-1.5 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-emerald-50/50 transition-colors cursor-pointer"
      >
        <Calendar className="w-3.5 h-3.5" />
        <span>{formatMonthLabel(value)}</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-70" />
      </button>
      <input
        ref={inputRef}
        type="month"
        value={value}
        onChange={(e) => {
          if (e.target.value) onChange(e.target.value);
        }}
        className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
        aria-label="Select month"
      />
    </div>
  );
};
