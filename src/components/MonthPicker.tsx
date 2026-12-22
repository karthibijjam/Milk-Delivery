import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatMonthLabel, getDateISO, pad2 } from '../utils/format';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const FULL_MONTHS = [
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

interface MonthPickerProps {
  value: string; // YYYY-MM
  onChange: (nextMonthISO: string) => void;
}

export const MonthPicker: React.FC<MonthPickerProps> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => {
    const [y] = (value || '').split('-').map(Number);
    return y || new Date().getFullYear();
  });

  useEffect(() => {
    if (open) {
      const [y] = (value || '').split('-').map(Number);
      setViewYear(y || new Date().getFullYear());
    }
  }, [open, value]);

  const currentMonthISO = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 bg-white border border-emerald-200/80 text-[#15803D] text-[13px] font-semibold px-3 py-1.5 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-emerald-50/50 transition-colors cursor-pointer"
      >
        <Calendar className="w-3.5 h-3.5" />
        <span>{formatMonthLabel(value)}</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-70" />
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/45 flex items-center justify-center p-4"
            onClick={() => setOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[330px] bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#15803D] text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <span className="text-[14px] font-bold">Select Month</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
                  aria-label="Close month picker"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => y - 1)}
                    className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    aria-label="Previous year"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-[15px] font-extrabold text-slate-900">{viewYear}</span>
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => y + 1)}
                    className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    aria-label="Next year"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {SHORT_MONTHS.map((mName, idx) => {
                    const mISO = `${viewYear}-${pad2(idx + 1)}`;
                    const isSelected = mISO === value;
                    const isCurrent = mISO === currentMonthISO;
                    return (
                      <button
                        key={mISO}
                        type="button"
                        onClick={() => {
                          onChange(mISO);
                          setOpen(false);
                        }}
                        className={`py-2.5 rounded-xl text-[13px] font-semibold cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#16A34A] text-white font-bold shadow-sm'
                            : isCurrent
                            ? 'bg-emerald-50 text-[#15803D] ring-1 ring-[#16A34A]/50 font-bold'
                            : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {mName}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export type PeriodMode = 'monthly' | 'daily';

interface PeriodFilterProps {
  mode: PeriodMode;
  monthValue: string; // YYYY-MM
  dateValue: string; // YYYY-MM-DD
  onChange: (next: { mode: PeriodMode; monthValue: string; dateValue: string }) => void;
}

export const PeriodFilter: React.FC<PeriodFilterProps> = ({
  mode,
  monthValue,
  dateValue,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [draftMode, setDraftMode] = useState<PeriodMode>(mode);

  const todayISO = getDateISO(0);
  const parsedDate = useMemo(() => {
    const [y, m, d] = (dateValue || todayISO).split('-').map(Number);
    const now = new Date();
    return {
      year: y || now.getFullYear(),
      month: m ? m - 1 : now.getMonth(),
      day: d || now.getDate(),
    };
  }, [dateValue, todayISO]);

  const [viewYear, setViewYear] = useState(parsedDate.year);
  const [viewMonth, setViewMonth] = useState(parsedDate.month);

  useEffect(() => {
    if (open) {
      setDraftMode(mode);
      if (mode === 'monthly') {
        const [my, mm] = (monthValue || '').split('-').map(Number);
        setViewYear(my || parsedDate.year);
        setViewMonth(mm ? mm - 1 : parsedDate.month);
      } else {
        setViewYear(parsedDate.year);
        setViewMonth(parsedDate.month);
      }
    }
  }, [open, mode, monthValue, parsedDate.year, parsedDate.month]);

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

  const buttonLabel = useMemo(() => {
    if (mode === 'monthly') return formatMonthLabel(monthValue);
    const [y, m, d] = (dateValue || todayISO).split('-').map(Number);
    if (!y || !m || !d) return dateValue;
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }, [mode, monthValue, dateValue, todayISO]);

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

  const currentMonthISO = `${new Date().getFullYear()}-${pad2(new Date().getMonth() + 1)}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 bg-white border border-emerald-200/80 text-[#15803D] text-[13px] font-semibold px-3 py-1.5 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-emerald-50/50 transition-colors cursor-pointer"
      >
        <Calendar className="w-3.5 h-3.5" />
        <span>{buttonLabel}</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-70" />
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/45 flex items-center justify-center p-4"
            onClick={() => setOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[340px] bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden"
            >
              {/* Header */}
              <div className="px-4 py-3 bg-[#15803D] text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <span className="text-[14px] font-bold">Filter Period</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
                  aria-label="Close filter"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Monthly vs Daily Toggle */}
              <div className="px-3.5 pt-3.5">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setDraftMode('monthly')}
                    className={`py-2 rounded-lg text-[12.5px] font-bold cursor-pointer transition-colors ${
                      draftMode === 'monthly'
                        ? 'bg-white text-[#15803D] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftMode('daily')}
                    className={`py-2 rounded-lg text-[12.5px] font-bold cursor-pointer transition-colors ${
                      draftMode === 'daily'
                        ? 'bg-white text-[#15803D] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Daily
                  </button>
                </div>
              </div>

              {draftMode === 'monthly' ? (
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setViewYear((y) => y - 1)}
                      className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      aria-label="Previous year"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-[15px] font-extrabold text-slate-900">{viewYear}</span>
                    <button
                      type="button"
                      onClick={() => setViewYear((y) => y + 1)}
                      className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      aria-label="Next year"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {SHORT_MONTHS.map((mName, idx) => {
                      const mISO = `${viewYear}-${pad2(idx + 1)}`;
                      const isSelected = mode === 'monthly' && mISO === monthValue;
                      const isCurrent = mISO === currentMonthISO;
                      return (
                        <button
                          key={mISO}
                          type="button"
                          onClick={() => {
                            onChange({ mode: 'monthly', monthValue: mISO, dateValue });
                            setOpen(false);
                          }}
                          className={`py-2.5 rounded-xl text-[13px] font-semibold cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#16A34A] text-white font-bold shadow-sm'
                              : isCurrent
                              ? 'bg-emerald-50 text-[#15803D] ring-1 ring-[#16A34A]/50 font-bold'
                              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {mName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <>
                  {/* Daily: Month & Year Controls */}
                  <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-1.5">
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
                        {FULL_MONTHS.map((name, idx) => (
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
                      <span
                        key={wd}
                        className="text-[11px] font-bold uppercase text-slate-400 py-1"
                      >
                        {wd}
                      </span>
                    ))}
                  </div>

                  {/* Days Grid */}
                  <div className="grid grid-cols-7 gap-1 px-3 pb-3">
                    {calendarCells.map((day, idx) => {
                      if (day === null) return <div key={`empty-${idx}`} className="h-9" />;
                      const cellISO = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
                      const isSelected = mode === 'daily' && cellISO === dateValue;
                      const isToday = cellISO === todayISO;
                      return (
                        <button
                          key={cellISO}
                          type="button"
                          onClick={() => {
                            onChange({
                              mode: 'daily',
                              monthValue: cellISO.slice(0, 7),
                              dateValue: cellISO,
                            });
                            setOpen(false);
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

                  <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        onChange({
                          mode: 'daily',
                          monthValue: todayISO.slice(0, 7),
                          dateValue: todayISO,
                        });
                        setOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-full bg-emerald-50 text-[#15803D] border border-emerald-200 text-[12px] font-bold hover:bg-emerald-100 cursor-pointer"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="px-3 py-1.5 rounded-full text-slate-500 hover:text-slate-800 text-[12px] font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
