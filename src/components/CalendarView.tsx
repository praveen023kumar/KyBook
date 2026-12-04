import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { useOrdersByMonth } from '../hooks/useKyBookQueries';
import { useTodayDate } from '../hooks/useTodayDate';
import type { Order } from '../types';
import {
  formatCurrency,
  formatDate,
  STATUS_BADGE_CLASSES,
} from '../utils/format';
import { Button } from './ui/Button';

type ViewMode = 'calendar' | 'list';
type RangeFilter = 'week' | 'next_week' | 'month' | 'all';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function toIso(y: number, mZero: number, d: number): string {
  return `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function CalendarView() {
  const navigate = useNavigate();
  const today = useTodayDate();

  const [viewMode, setViewMode] = useState<ViewMode>('calendar');
  const [range, setRange] = useState<RangeFilter>('month');

  // Active month state (year, 0-based month)
  const [todayYear, todayMonth] = today.split('-').map(Number);
  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonthZero, setViewMonthZero] = useState(todayMonth - 1);
  const [selectedDate, setSelectedDate] = useState<string>(today);

  const activeMonthPrefix = `${viewYear}-${String(viewMonthZero + 1).padStart(2, '0')}`;
  const { data: orders = [], isLoading } = useOrdersByMonth(activeMonthPrefix);

  // Calendar shows open (non-completed) orders only
  const openOrders = useMemo(
    () => orders.filter((o) => o.status_is_completed === 0),
    [orders]
  );

  // Map date -> open orders for fast calendar lookup
  const ordersByDate = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const o of openOrders) {
      const d = o.delivery_date || o.booking_date;
      const list = map.get(d) ?? [];
      list.push(o);
      map.set(d, list);
    }
    return map;
  }, [openOrders]);

  const monthPrefix = `${viewYear}-${String(viewMonthZero + 1).padStart(2, '0')}`;
  const monthLabel = new Date(viewYear, viewMonthZero, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  // Build full month calendar cells
  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonthZero, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonthZero + 1, 0).getDate();
    const cells: Array<{ date: string | null; day: number | null }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ date: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ date: toIso(viewYear, viewMonthZero, d), day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ date: null, day: null });
    }
    return cells;
  }, [viewYear, viewMonthZero]);

  const changeMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonthZero + delta, 1);
    const nextY = dt.getFullYear();
    const nextM = dt.getMonth();
    setViewYear(nextY);
    setViewMonthZero(nextM);
    const nextPrefix = `${nextY}-${String(nextM + 1).padStart(2, '0')}`;
    if (today.startsWith(nextPrefix)) {
      setSelectedDate(today);
    } else {
      setSelectedDate(`${nextPrefix}-01`);
    }
  };

  const jumpToToday = () => {
    const [y, m] = today.split('-').map(Number);
    setViewYear(y);
    setViewMonthZero(m - 1);
    setSelectedDate(today);
  };

  const selectedDayOrders = useMemo(
    () => ordersByDate.get(selectedDate) ?? [],
    [ordersByDate, selectedDate]
  );

  // List view filtering (full month / week / next week / all — no pagination)
  const weekEnd = addDays(today, 6);
  const nextWeekStart = addDays(today, 7);
  const nextWeekEnd = addDays(today, 13);

  const activeRangeLabel = useMemo(() => {
    if (range === 'week') return `${formatDate(today)} – ${formatDate(weekEnd)}`;
    if (range === 'next_week') {
      return `${formatDate(nextWeekStart)} – ${formatDate(nextWeekEnd)}`;
    }
    if (range === 'month') {
      const lastDay = new Date(viewYear, viewMonthZero + 1, 0).getDate();
      return `${formatDate(`${monthPrefix}-01`)} – ${formatDate(
        `${monthPrefix}-${String(lastDay).padStart(2, '0')}`
      )}`;
    }
    return 'All scheduled dates';
  }, [
    range,
    today,
    weekEnd,
    nextWeekStart,
    nextWeekEnd,
    viewYear,
    viewMonthZero,
    monthPrefix,
  ]);

  const groupedByDate = useMemo(() => {
    const list = openOrders
      .map((o) => ({
        order: o,
        effectiveDate: o.delivery_date || o.booking_date,
      }))
      .filter(({ effectiveDate }) => {
        if (range === 'week') return effectiveDate >= today && effectiveDate <= weekEnd;
        if (range === 'next_week') {
          return effectiveDate >= nextWeekStart && effectiveDate <= nextWeekEnd;
        }
        if (range === 'month') return effectiveDate.startsWith(monthPrefix);
        return true;
      })
      .sort((a, b) => (a.effectiveDate > b.effectiveDate ? 1 : -1));

    const groups = new Map<string, Order[]>();
    for (const { order, effectiveDate } of list) {
      const arr = groups.get(effectiveDate) ?? [];
      arr.push(order);
      groups.set(effectiveDate, arr);
    }
    return Array.from(groups.entries());
  }, [
    openOrders,
    range,
    today,
    weekEnd,
    nextWeekStart,
    nextWeekEnd,
    monthPrefix,
  ]);

  const renderOrderItemRow = (o: Order) => {
    const productSummary =
      o.items && o.items.length > 0
        ? o.items.map((i) => `${i.product_name} ×${i.quantity}`).join(', ')
        : o.product_name;

    return (
      <button
        key={o.id}
        type="button"
        onClick={() => navigate(`/orders/${o.id}`)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="w-16 shrink-0 text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-400">
            {o.order_code}
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {o.customer_name}
            </div>
            <div className="truncate text-xs text-slate-500 dark:text-slate-400">
              {productSummary} · {formatCurrency(o.order_amount)}
              {o.balance_amount > 0 && (
                <span className="text-rose-600 dark:text-rose-400">
                  {' '}
                  · Due: {formatCurrency(o.balance_amount)}
                </span>
              )}
            </div>
          </div>
        </div>

        <span
          className={`shrink-0 px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
            STATUS_BADGE_CLASSES[o.status_color] ?? STATUS_BADGE_CLASSES.slate
          }`}
        >
          {o.status_name}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Title/Range on Left + Calendar/List Tab on Right */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
            {viewMode === 'calendar' ? 'Schedule' : 'Upcoming Schedule'}
          </h3>
          {viewMode === 'list' && (
            <p className="truncate text-[11px] font-medium text-teal-700 dark:text-teal-400">
              {activeRangeLabel}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Link
            to="/orders"
            className="hidden cursor-pointer text-xs font-semibold text-teal-700 hover:underline sm:inline dark:text-teal-400"
          >
            Manage Orders
          </Link>

          <div className="inline-flex border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'calendar'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              Calendar
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'list'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="border border-slate-200 bg-white p-12 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          Loading schedule...
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="space-y-4">
          {/* Full Month Calendar Grid */}
          <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {/* Calendar Header: Month Switcher + Today */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5 sm:px-4 dark:border-slate-800">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => changeMonth(-1)}
                  title="Previous month"
                  className="p-1.5"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="min-w-[120px] text-center text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
                  {monthLabel}
                </span>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => changeMonth(1)}
                  title="Next month"
                  className="p-1.5"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <Button variant="secondary" size="xs" onClick={jumpToToday}>
                Today
              </Button>
            </div>
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-2">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
              {calendarCells.map((cell, idx) => {
                if (!cell.date || cell.day === null) {
                  return (
                    <div
                      key={idx}
                      className="min-h-14 bg-slate-50/50 sm:min-h-20 dark:bg-slate-950/40"
                    />
                  );
                }
                const dayOrders = ordersByDate.get(cell.date) ?? [];
                const isSelected = selectedDate === cell.date;
                const isToday = today === cell.date;
                const isPastDue = cell.date < today && dayOrders.length > 0;

                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => setSelectedDate(cell.date!)}
                    className={`flex min-h-14 cursor-pointer flex-col items-start justify-between p-1.5 text-left transition sm:min-h-20 sm:p-2 ${
                      isSelected
                        ? 'bg-cyan-50/80 ring-2 ring-inset ring-teal-700 dark:bg-teal-950/50 dark:ring-teal-400'
                        : 'bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center text-xs font-semibold ${
                        isToday
                          ? 'bg-teal-700 text-white'
                          : isSelected
                            ? 'text-teal-700 dark:text-teal-300'
                            : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {cell.day}
                    </span>

                    {dayOrders.length > 0 && (
                      <span
                        className={`w-full truncate px-1.5 py-0.5 text-[10px] font-semibold ${
                          isPastDue
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300'
                        }`}
                      >
                        <span className="sm:hidden">{dayOrders.length}</span>
                        <span className="hidden sm:inline">
                          {dayOrders.length}{' '}
                          {dayOrders.length === 1 ? 'order' : 'orders'}
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Date Order Details Below Calendar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Orders for {formatDate(selectedDate)}
              </h4>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {selectedDayOrders.length}{' '}
                {selectedDayOrders.length === 1 ? 'order' : 'orders'}
              </span>
            </div>

            {selectedDayOrders.length === 0 ? (
              <div className="border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                No open orders scheduled for {formatDate(selectedDate)}.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {selectedDayOrders.map(renderOrderItemRow)}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* List View (Full Month / Range, No Pagination) */
        <div className="space-y-4">
          <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { key: 'week', label: 'This Week' },
                { key: 'next_week', label: 'Next Week' },
                { key: 'month', label: 'This Month' },
                { key: 'all', label: 'All Dates' },
              ] as Array<{ key: RangeFilter; label: string }>
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setRange(pill.key)}
                className={`shrink-0 cursor-pointer whitespace-nowrap border px-3 py-1 text-xs font-medium transition ${
                  range === pill.key
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {groupedByDate.length === 0 ? (
            <div className="border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              No open orders scheduled in this date range.
            </div>
          ) : (
            <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              {groupedByDate.map(([dateStr, list]) => {
                const isToday = dateStr === today;
                const isOverdue = dateStr < today;
                return (
                  <div
                    key={dateStr}
                    className="border-b border-slate-100 last:border-b-0 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between bg-slate-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                      <span>{formatDate(dateStr)}</span>
                      {(isToday || isOverdue) && (
                        <span className="text-rose-600 dark:text-rose-400">
                          {isToday ? 'Due Today' : 'Overdue'}
                        </span>
                      )}
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {list.map(renderOrderItemRow)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
