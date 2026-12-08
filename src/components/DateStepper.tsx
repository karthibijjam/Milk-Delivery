import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatDateLabel, getDateISO, getOffsetFromDateISO, pad2 } from '../utils/format';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface CalendarDatePickerModalProps {
  isOpen: boolean;
  valueISO: string;
  onSelect: (dateISO: string) => void;
  onClose: () => void;
}

export const CalendarDatePickerModal: React.FC<CalendarDatePickerModalProps> = ({
  isOpen,
  valueISO,
  onSelect,
  onClose,
}) => {
  const todayISO = getDateISO(0);
  const parsed = useMemo(() => {
    const [y, m, d] = (valueISO || todayISO).split('-').map(Number);
    const now = new Date();
    return {
      year: y || now.getFullYear(),
      month: m ? m - 1 : now.getMonth(),
      day: d || now.getDate(),
    };
  }, [valueISO, todayISO]);

  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);

  useEffect(() => {
    if (isOpen) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [isOpen, parsed.year, parsed.month]);

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const minY = Math.min(currentYear - 10, viewYear - 2);
    const maxY = Math.max(currentYear + 5, viewYear + 2);
    const list: number[] = [];
    for (let y = minY; y <= maxY; y++) list.push(y);
    return list;
  }, [viewYear]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  if (!isOpen) return null;

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-black/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[340px] bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#15803D] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            <span className="text-[14px] font-bold">Select Date</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
            aria-label="Close calendar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Month & Year Controls */}
        <div className="px-3.5 pt-3.5 pb-2 flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={goPrevMonth}
            className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 flex-1">
            <select
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              className="flex-1 border border-slate-200 rounded-xl px-2.5 py-1.5 text-[13px] font-bold text-slate-800 bg-white focus:outline-none focus:border-[#15803D]"
              aria-label="Select month"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              className="w-[82px] border border-slate-200 rounded-xl px-2 py-1.5 text-[13px] font-bold text-slate-800 bg-white focus:outline-none focus:border-[#15803D]"
              aria-label="Select year"
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={goNextMonth}
            className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 px-3 pt-1 pb-1 text-center">
          {WEEKDAYS.map((wd) => (
            <span key={wd} className="text-[11px] font-bold uppercase text-slate-400 py-1">
              {wd}
            </span>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1 px-3 pb-3">
          {calendarCells.map((day, idx) => {
            if (day === null) {
              return <div key={`empty-${idx}`} className="h-9" />;
            }
            const cellISO = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
            const isSelected = cellISO === valueISO;
            const isToday = cellISO === todayISO;
            return (
              <button
                key={cellISO}
                type="button"
                onClick={() => {
                  onSelect(cellISO);
                  onClose();
                }}
                className={`h-9 rounded-xl text-[13px] font-semibold flex items-center justify-center cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#16A34A] text-white font-bold shadow-sm'
                    : isToday
                    ? 'bg-emerald-50 text-[#15803D] ring-1 ring-[#16A34A]/50 font-bold'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onSelect(todayISO);
              onClose();
            }}
            className="px-3 py-1.5 rounded-full bg-emerald-50 text-[#15803D] border border-emerald-200 text-[12px] font-bold hover:bg-emerald-100 cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-full text-slate-500 hover:text-slate-800 text-[12px] font-semibold cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

interface DateStepperProps {
  offsetDays: number;
  onChange: (nextOffset: number) => void;
  compact?: boolean;
}

export const DateStepper: React.FC<DateStepperProps> = ({ offsetDays, onChange, compact }) => {
  const [open, setOpen] = useState(false);
  const currentISO = getDateISO(offsetDays);

  return (
    <>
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

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-1.5 text-[13px] font-semibold text-[#15803D] hover:opacity-80 cursor-pointer px-1"
          aria-label="Pick a date"
        >
          <Calendar className="w-3.5 h-3.5 stroke-[2.2]" />
          <span>{formatDateLabel(offsetDays)}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange(offsetDays + 1)}
          className="p-0.5 text-slate-500 hover:text-[#15803D] cursor-pointer"
          aria-label="Next day"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <CalendarDatePickerModal
        isOpen={open}
        valueISO={currentISO}
        onSelect={(iso) => onChange(getOffsetFromDateISO(iso))}
        onClose={() => setOpen(false)}
      />
    </>
  );
};

interface DatePickerInputProps {
  value: string;
  onChange: (nextISO: string) => void;
  className?: string;
  placeholder?: string;
}

export const DatePickerInput: React.FC<DatePickerInputProps> = ({
  value,
  onChange,
  className = '',
  placeholder = 'Select date',
}) => {
  const [open, setOpen] = useState(false);

  const displayLabel = useMemo(() => {
    if (!value) return placeholder;
    const [y, m, d] = value.split('-').map(Number);
    if (!y || !m || !d) return value;
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }, [value, placeholder]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`w-full border border-slate-200 rounded-xl px-3 py-2 text-[13.5px] bg-white text-left flex items-center justify-between gap-2 cursor-pointer hover:border-[#15803D] ${className}`}
      >
        <span className={value ? 'text-slate-900 font-medium' : 'text-slate-400'}>
          {displayLabel}
        </span>
        <Calendar className="w-4 h-4 text-[#15803D] shrink-0" />
      </button>

      <CalendarDatePickerModal
        isOpen={open}
        valueISO={value || getDateISO(0)}
        onSelect={onChange}
        onClose={() => setOpen(false)}
      />
    </>
  );
};
