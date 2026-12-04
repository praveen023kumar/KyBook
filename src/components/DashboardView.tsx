import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChevronRight,
  Clock,
  IndianRupee,
  ShoppingBag,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react';
import { useLeads, useOrders, useStatuses } from '../hooks/useKyBookQueries';
import { useTodayDate } from '../hooks/useTodayDate';
import type { Order } from '../types';
import {
  formatCurrency,
  formatDate,
  STATUS_BADGE_CLASSES,
} from '../utils/format';
import { PaymentHistoryModal } from './PaymentHistoryModal';
import { Button } from './ui/Button';
import { Input } from './ui/Field';

type DatePreset = 'all' | 'today' | 'week' | 'month' | 'custom';
type PaymentFilter = 'all' | 'unpaid' | 'partial' | 'paid';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'KB';
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

const AVATAR_TONES = [
  'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
  'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
];

export function DashboardView() {
  const navigate = useNavigate();
  const { data: orders = [], isLoading } = useOrders();
  const { data: leads = [] } = useLeads();
  const { data: statuses = [] } = useStatuses();
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);

  // Filter Drawer State (default to Today)
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<number | 'all'>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');

  const today = useTodayDate();
  const weekEnd = addDays(today, 6);
  const monthPrefix = today.slice(0, 7);

  const hasActiveFilters =
    datePreset !== 'today' || statusFilter !== 'all' || paymentFilter !== 'all';

  const resetFilters = () => {
    setDatePreset('today');
    setFromDate('');
    setToDate('');
    setStatusFilter('all');
    setPaymentFilter('all');
  };

  // Apply drawer filters across all Dashboard metrics & reminder lists
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status_id !== statusFilter) return false;

      if (paymentFilter === 'unpaid' && o.paid_amount > 0) return false;
      if (
        paymentFilter === 'partial' &&
        (o.paid_amount <= 0 || o.balance_amount <= 0)
      ) {
        return false;
      }
      if (paymentFilter === 'paid' && o.balance_amount > 0) return false;

      const targetDate = o.delivery_date || o.booking_date;
      if (datePreset === 'today' && targetDate !== today) return false;
      if (
        datePreset === 'week' &&
        (targetDate < today || targetDate > weekEnd)
      ) {
        return false;
      }
      if (datePreset === 'month' && !targetDate.startsWith(monthPrefix)) {
        return false;
      }
      if (datePreset === 'custom') {
        if (fromDate && targetDate < fromDate) return false;
        if (toDate && targetDate > toDate) return false;
      }

      return true;
    });
  }, [
    orders,
    statusFilter,
    paymentFilter,
    datePreset,
    fromDate,
    toDate,
    today,
    weekEnd,
    monthPrefix,
  ]);

  // Summary metrics computed from filteredOrders
  const summary = useMemo(() => {
    let openCount = 0;
    let totalBilled = 0;
    let totalPaid = 0;
    for (const o of filteredOrders) {
      if (o.status_is_completed === 0) openCount += 1;
      totalBilled += Number(o.order_amount) || 0;
      totalPaid += Number(o.paid_amount) || 0;
    }
    return {
      totalOrders: filteredOrders.length,
      openOrders: openCount,
      totalBilled,
      totalPaid,
      totalBalance: totalBilled - totalPaid,
    };
  }, [filteredOrders]);

  // Only open (non-completed) orders belong in reminders
  const openOrders = useMemo(
    () => filteredOrders.filter((o) => o.status_is_completed === 0),
    [filteredOrders]
  );

  const overdueOrders = useMemo(
    () =>
      openOrders.filter(
        (o) => Boolean(o.delivery_date) && o.delivery_date! < today
      ),
    [openOrders, today]
  );

  const dueTodayOrders = useMemo(
    () =>
      openOrders.filter(
        (o) =>
          o.delivery_date === today ||
          (!o.delivery_date && o.booking_date === today)
      ),
    [openOrders, today]
  );

  const unpaidCompletedOrders = useMemo(
    () =>
      filteredOrders.filter(
        (o) => o.status_is_completed === 1 && o.balance_amount > 0
      ),
    [filteredOrders]
  );

  const followUpLeads = useMemo(
    () =>
      leads.filter(
        (l) =>
          l.status !== 'Converted' &&
          l.status !== 'Lost' &&
          Boolean(l.follow_up_date) &&
          l.follow_up_date! <= today
      ),
    [leads, today]
  );

  const nextUpcomingDate = useMemo(() => {
    const upcoming = openOrders
      .filter((o) => o.delivery_date && o.delivery_date >= today)
      .sort((a, b) => (a.delivery_date! > b.delivery_date! ? 1 : -1));
    return upcoming[0]?.delivery_date ?? null;
  }, [openOrders, today]);

  const renderOrderRow = (
    o: Order,
    idx: number,
    tagText: string,
    tagClass: string
  ) => {
    const productSummary =
      o.items && o.items.length > 0
        ? o.items.map((i) => `${i.product_name} ×${i.quantity}`).join(', ')
        : o.product_name;

    return (
      <button
        key={o.id}
        type="button"
        onClick={() => navigate(`/orders/${o.id}`)}
        className="flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
      >
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center text-xs font-bold ${
              AVATAR_TONES[idx % AVATAR_TONES.length]
            }`}
          >
            {getInitials(o.customer_name)}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {o.customer_name}
            </div>
            <span className={`mt-1 inline-block px-2 py-0.5 text-[11px] font-medium ${tagClass}`}>
              {tagText}
            </span>
            <div className="mt-1.5 truncate text-xs text-slate-500 dark:text-slate-400">
              {productSummary} ·{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                {formatCurrency(o.order_amount)}
              </strong>
              {o.balance_amount > 0 && (
                <span className="text-rose-600 dark:text-rose-400">
                  {' '}
                  · Due: {formatCurrency(o.balance_amount)}
                </span>
              )}
              {o.notes ? ` · ${o.notes}` : ''}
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
    <div className="space-y-6">
      {/* Top Action Strip with Filter Drawer Trigger */}
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {hasActiveFilters
            ? 'Filtered overview'
            : `Today (${formatDate(today)})`}
        </div>
        <div className="flex items-center gap-2">
          {hasActiveFilters && (
            <Button variant="ghost" size="xs" onClick={resetFilters}>
              Clear filters
            </Button>
          )}
          <Button
            variant={hasActiveFilters ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setFilterDrawerOpen(true)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </Button>
        </div>
      </div>

      {/* 4 Summary Stat Cards (Moved from Orders page) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="border border-l-4 border-slate-200 border-l-teal-700 bg-white p-4 dark:border-slate-800 dark:border-l-teal-500 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Orders
            <ShoppingBag className="h-4 w-4 text-teal-700 dark:text-teal-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.totalOrders}
          </div>
        </div>
        <div className="border border-l-4 border-slate-200 border-l-amber-500 bg-white p-4 dark:border-slate-800 dark:border-l-amber-400 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            Open Orders
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {summary.openOrders}
          </div>
        </div>
        <div className="border border-l-4 border-slate-200 border-l-emerald-600 bg-white p-4 dark:border-slate-800 dark:border-l-emerald-500 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Billed / Paid
            <IndianRupee className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatCurrency(summary.totalBilled)}
          </div>
          <div className="text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
            Paid: {formatCurrency(summary.totalPaid)}
          </div>
        </div>
        <div className="border border-l-4 border-slate-200 border-l-rose-600 bg-white p-4 dark:border-slate-800 dark:border-l-rose-500 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            Balance Due
            <Wallet className="h-4 w-4 text-rose-500" />
          </div>
          <div
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              summary.totalBalance > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {formatCurrency(summary.totalBalance)}
          </div>
        </div>
      </div>

      {/* Hero Schedule Reminder Card */}
      <section className="border border-l-4 border-slate-200 border-l-teal-700 bg-linear-to-br from-white to-slate-50 p-5 dark:border-slate-800 dark:border-l-teal-500 dark:from-slate-900 dark:to-slate-950">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            Order Reminders
          </span>
          <Link
            to="/calendar"
            className="cursor-pointer text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            Manage Schedule →
          </Link>
        </div>

        <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">
          Upcoming Order Schedule
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-200/80 pt-3 text-xs sm:grid-cols-2 dark:border-slate-800">
          <div>
            <span className="text-slate-400">Next Delivery: </span>
            <strong className="text-slate-800 dark:text-slate-200">
              {nextUpcomingDate ? formatDate(nextUpcomingDate) : 'None scheduled'}
            </strong>
          </div>
          <div>
            <span className="text-slate-400">Queue: </span>
            <strong className="text-slate-800 dark:text-slate-200">
              {summary.openOrders}{' '}
              {summary.openOrders === 1 ? 'open order' : 'open orders'}
            </strong>
            {overdueOrders.length > 0 && (
              <span className="ml-1.5 font-semibold text-rose-600 dark:text-rose-400">
                ({overdueOrders.length} overdue)
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Overdue Reminders */}
      {overdueOrders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              <h3 className="text-base font-bold text-rose-700 dark:text-rose-400">
                Overdue
              </h3>
              <span className="bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {overdueOrders.length}
              </span>
            </div>
            <Link
              to="/orders"
              className="inline-flex cursor-pointer items-center gap-0.5 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              View all
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 border border-rose-200 bg-white dark:divide-slate-800 dark:border-rose-900/60 dark:bg-slate-900">
            {overdueOrders.map((o, idx) =>
              renderOrderRow(
                o,
                idx,
                `Overdue · ${formatDate(o.delivery_date)}`,
                'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
              )
            )}
          </div>
        </section>
      )}

      {/* Due Today Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Due Today
            </h3>
            <span className="bg-cyan-50 px-2 py-0.5 text-xs font-semibold text-teal-700 dark:bg-cyan-950 dark:text-cyan-300">
              {dueTodayOrders.length}
            </span>
          </div>
          <Link
            to="/orders"
            className="inline-flex cursor-pointer items-center gap-0.5 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            View all
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {dueTodayOrders.length === 0
            ? `No open orders due on ${formatDate(today)}`
            : `${dueTodayOrders.length} open ${
                dueTodayOrders.length === 1 ? 'order' : 'orders'
              } due on ${formatDate(today)}`}
        </p>

        {isLoading ? (
          <div className="border border-slate-200 bg-white p-8 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
            Loading dashboard...
          </div>
        ) : dueTodayOrders.length === 0 ? (
          <div className="border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No open orders due today
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Completed orders are archived in the Orders tab.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {dueTodayOrders.map((o, idx) =>
              renderOrderRow(
                o,
                idx,
                o.delivery_date === today ? 'Due Today' : 'Booked Today',
                'bg-cyan-50 text-teal-700 dark:bg-cyan-950/70 dark:text-cyan-300'
              )
            )}
          </div>
        )}
      </section>

      {/* Lead Follow-Ups Due */}
      {followUpLeads.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Lead Follow-Ups
              </h3>
              <span className="bg-cyan-50 px-2 py-0.5 text-xs font-semibold text-teal-700 dark:bg-cyan-950 dark:text-cyan-300">
                {followUpLeads.length}
              </span>
            </div>
            <Link
              to="/leads"
              className="inline-flex cursor-pointer items-center gap-0.5 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              View all
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {followUpLeads.map((l, idx) => (
              <button
                key={l.id}
                type="button"
                onClick={() => navigate(`/leads/${l.id}`)}
                className="flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center text-xs font-bold ${
                      AVATAR_TONES[idx % AVATAR_TONES.length]
                    }`}
                  >
                    {getInitials(l.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {l.name}
                    </div>
                    <span
                      className={`mt-1 inline-block px-2 py-0.5 text-[11px] font-medium ${
                        l.follow_up_date! < today
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-cyan-50 text-teal-700 dark:bg-cyan-950/70 dark:text-cyan-300'
                      }`}
                    >
                      {l.follow_up_date === today
                        ? 'Follow-Up Today'
                        : `Overdue · ${formatDate(l.follow_up_date)}`}
                    </span>
                    <div className="mt-1.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {l.product_name || l.source}
                      {l.estimated_amount > 0
                        ? ` · Est. ${formatCurrency(l.estimated_amount)}`
                        : ''}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {l.status}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Delivered but Awaiting Payment */}
      {unpaidCompletedOrders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Awaiting Payment
            </h3>
            <span className="bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              {unpaidCompletedOrders.length}
            </span>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {unpaidCompletedOrders.map((o, idx) =>
              renderOrderRow(
                o,
                idx,
                `Payment Due · ${formatCurrency(o.balance_amount)}`,
                'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
              )
            )}
          </div>
        </section>
      )}

      {/* Slide-Over Filter Side Drawer */}
      {filterDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
          <div
            className="flex-1 cursor-pointer"
            onClick={() => setFilterDrawerOpen(false)}
          />
          <aside className="flex h-full w-full max-w-xs flex-col border-l border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Dashboard Filters
                </h3>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setFilterDrawerOpen(false)}
                aria-label="Close filters"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Delivery Date Range */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Delivery Date
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { key: 'all', label: 'All Dates' },
                      { key: 'today', label: 'Due Today' },
                      { key: 'week', label: 'This Week' },
                      { key: 'month', label: 'This Month' },
                      { key: 'custom', label: 'Custom Range' },
                    ] as Array<{ key: DatePreset; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setDatePreset(opt.key)}
                      className={`cursor-pointer border px-2.5 py-2 text-xs font-medium transition ${
                        datePreset === opt.key
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {datePreset === 'custom' && (
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-500">From</label>
                      <Input
                        type="date"
                        value={fromDate}
                        onChange={(e) => setFromDate(e.target.value)}
                        className="px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-500">To</label>
                      <Input
                        type="date"
                        value={toDate}
                        onChange={(e) => setToDate(e.target.value)}
                        className="px-2 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Status Filter */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Order Status
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className={`cursor-pointer border px-2.5 py-1.5 text-xs font-medium transition ${
                      statusFilter === 'all'
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    All Statuses
                  </button>
                  {statuses.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStatusFilter(s.id)}
                      className={`cursor-pointer border px-2.5 py-1.5 text-xs font-medium transition ${
                        statusFilter === s.id
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Filter */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Payment State
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['all', 'unpaid', 'partial', 'paid'] as PaymentFilter[]).map((pf) => (
                    <button
                      key={pf}
                      type="button"
                      onClick={() => setPaymentFilter(pf)}
                      className={`cursor-pointer border px-2.5 py-2 text-xs font-medium capitalize transition ${
                        paymentFilter === pf
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      {pf}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 p-4 dark:border-slate-800">
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Reset
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setFilterDrawerOpen(false)}
              >
                Done
              </Button>
            </div>
          </aside>
        </div>
      )}

      <PaymentHistoryModal
        order={paymentOrder}
        onClose={() => setPaymentOrder(null)}
      />
    </div>
  );
}
