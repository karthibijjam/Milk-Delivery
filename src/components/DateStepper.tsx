import React, { useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDateLabel, getDateISO, getOffsetFromDateISO } from '../utils/format';

interface DateStepperProps {
  offsetDays: number;
  onChange: (nextOffset: number) => void;
  compact?: boolean;
}

export const DateStepper: React.FC<DateStepperProps> = ({ offsetDays, onChange, compact }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const currentISO = getDateISO(offsetDays);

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
    <div
      className={`inline-flex items-center bg-white border border-slate-200/90 rounded-full shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
        compact ? 'px-2 py-1 gap-1.5' : 'px-2.5 py-1.5 gap-2'
      }`}
    >
      <button
        type="button"
        onClick={() => onChange(offsetDays - 1)}
        className="p-0.5 text-slate-500 hover:text-[#15803D] cursor-pointer"
        aria-label="Previous day"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <div className="relative flex items-center">
        <button
          type="button"
          onClick={openPicker}
          className="flex items-center gap-1.5 text-[13px] font-semibold text-[#15803D] hover:opacity-80 cursor-pointer px-0.5"
          aria-label="Pick a date"
        >
          <Calendar className="w-3.5 h-3.5 stroke-[2.2]" />
          <span>{formatDateLabel(offsetDays)}</span>
        </button>
        <input
          ref={inputRef}
          type="date"
          value={currentISO}
          onChange={(e) => {
            if (e.target.value) {
              onChange(getOffsetFromDateISO(e.target.value));
            }
          }}
          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
          aria-label="Select date"
        />
      </div>

      <button
        type="button"
        onClick={() => onChange(offsetDays + 1)}
        className="p-0.5 text-slate-500 hover:text-[#15803D] cursor-pointer"
        aria-label="Next day"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};
