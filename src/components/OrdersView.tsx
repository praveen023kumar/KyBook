import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Download,
  Eye,
  MessageCircle,
  Package,
  Pencil,
  Search,
  SlidersHorizontal,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { OrderSortBy } from '../db/queries';
import {
  useOrdersPage,
  useSoftDeleteOrder,
  useStatuses,
  useUpdateOrderStatus,
} from '../hooks/useKyBookQueries';
import { useTodayDate } from '../hooks/useTodayDate';
import type { Order } from '../types';
import {
  cleanPhoneForWhatsApp,
  formatCurrency,
  formatDate,
  STATUS_BADGE_CLASSES,
} from '../utils/format';
import { downloadBase64Image } from '../utils/imageCompress';
import { PaginatedList, type ColumnDef } from './PaginatedList';
import { PaymentHistoryModal } from './PaymentHistoryModal';
import { ActionMenu, type ActionMenuItem } from './ui/ActionMenu';
import { Button } from './ui/Button';
import { Input } from './ui/Field';

type DatePreset = 'all' | 'today' | 'week' | 'month' | 'custom';
type PaymentFilter = 'all' | 'unpaid' | 'partial' | 'paid';

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function OrdersView() {
  const navigate = useNavigate();
  const { data: statuses = [] } = useStatuses();
  const updateStatus = useUpdateOrderStatus();
  const deleteOrder = useSoftDeleteOrder();
  const today = useTodayDate();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<number | 'all'>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');
  const [sortBy, setSortBy] = useState<OrderSortBy>('newest');

  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);

  const weekEnd = addDays(today, 6);
  const monthPrefix = today.slice(0, 7);

  const { targetDateFrom, targetDateTo } = useMemo(() => {
    if (datePreset === 'today') return { targetDateFrom: today, targetDateTo: today };
    if (datePreset === 'week') return { targetDateFrom: today, targetDateTo: weekEnd };
    if (datePreset === 'month') {
      return {
        targetDateFrom: `${monthPrefix}-01`,
        targetDateTo: `${monthPrefix}-31`,
      };
    }
    if (datePreset === 'custom') {
      return { targetDateFrom: fromDate, targetDateTo: toDate };
    }
    return { targetDateFrom: '', targetDateTo: '' };
  }, [datePreset, today, weekEnd, monthPrefix, fromDate, toDate]);

  const { data: pageData, isLoading } = useOrdersPage({
    page,
    pageSize,
    search,
    statusId: statusFilter,
    paymentFilter,
    targetDateFrom,
    targetDateTo,
    sortBy,
  });
  const orders = pageData?.items ?? [];
  const totalItems = pageData?.total ?? 0;

  const hasActiveFilters =
    datePreset !== 'all' || statusFilter !== 'all' || paymentFilter !== 'all';

  const resetFilters = () => {
    setDatePreset('all');
    setFromDate('');
    setToDate('');
    setStatusFilter('all');
    setPaymentFilter('all');
    setPage(1);
  };

  const filteredOrders = orders;

  const handleSoftDelete = (o: Order) => {
    if (
      window.confirm(
        `Soft-delete order ${o.order_code} (${o.customer_name})? Its items and payment history will also be soft-deleted.`
      )
    ) {
      deleteOrder.mutate(o.id);
    }
  };

  const getOrderActionItems = (o: Order): ActionMenuItem[] => [
    {
      label: 'View Details',
      icon: <Eye className="h-3.5 w-3.5" />,
      onClick: () => navigate(`/orders/${o.id}`),
    },
    {
      label: 'Payment History',
      icon: <Wallet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />,
      onClick: () => setPaymentOrder(o),
    },
    {
      label: 'Edit Order',
      icon: <Pencil className="h-3.5 w-3.5" />,
      onClick: () => navigate(`/orders/${o.id}/edit`),
    },
    ...(o.reference_image
      ? [
          {
            label: 'Download Reference',
            icon: <Download className="h-3.5 w-3.5" />,
            onClick: () => downloadBase64Image(o.reference_image!, o.order_code),
          },
        ]
      : []),
    {
      label: 'Delete Order',
      icon: <Trash2 className="h-3.5 w-3.5" />,
      danger: true,
      onClick: () => handleSoftDelete(o),
    },
  ];

  const columns: ColumnDef<Order>[] = [
    {
      key: 'order',
      header: 'Order',
      cellClassName: 'align-top',
      render: (o) => (
        <>
          <button
            type="button"
            onClick={() => navigate(`/orders/${o.id}`)}
            className="cursor-pointer font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            {o.order_code}
          </button>
          <div className="mt-1 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1">
              <Calendar className="h-3 w-3 shrink-0" />
              <span>Booking: {formatDate(o.booking_date)}</span>
            </div>
            <div className="flex items-center gap-1">
              <Calendar className="h-3 w-3 shrink-0 text-teal-700 dark:text-teal-400" />
              <span>
                Delivery: {o.delivery_date ? formatDate(o.delivery_date) : '—'}
              </span>
            </div>
          </div>
        </>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      cellClassName: 'align-top',
      render: (o) => {
        const waDigits = cleanPhoneForWhatsApp(
          o.customer_whatsapp || o.customer_phone
        );
        return (
          <>
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {o.customer_name}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              {o.customer_phone && <span>{o.customer_phone}</span>}
              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex cursor-pointer items-center gap-0.5 text-emerald-600 hover:underline dark:text-emerald-400"
                  title="Message on WhatsApp"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WA
                </a>
              )}
            </div>
          </>
        );
      },
    },
    {
      key: 'products',
      header: 'Products',
      cellClassName: 'align-top',
      render: (o) => (
        <>
          {o.items && o.items.length > 0 ? (
            <div className="space-y-1">
              {o.items.map((item) => (
                <div key={item.id} className="text-xs text-slate-800 dark:text-slate-200">
                  <span className="font-medium">{item.product_name}</span>
                  <span className="ml-1.5 bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    ×{item.quantity}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {o.product_name}
              {o.quantity > 1 && (
                <span className="ml-1.5 bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  ×{o.quantity}
                </span>
              )}
            </div>
          )}
          {o.notes && (
            <div className="mt-1 max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
              {o.notes}
            </div>
          )}
        </>
      ),
    },
    {
      key: 'order_amount',
      header: 'Amount',
      headerClassName: 'text-right',
      cellClassName: 'text-right align-top font-semibold text-slate-900 dark:text-slate-100',
      render: (o) => formatCurrency(o.order_amount),
    },
    {
      key: 'paid_balance',
      header: 'Paid / Balance',
      headerClassName: 'text-right',
      cellClassName: 'text-right align-top',
      render: (o) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPaymentOrder(o);
          }}
          className="inline-flex cursor-pointer flex-col items-end px-2 py-1 text-right transition hover:bg-slate-100 dark:hover:bg-slate-800"
          title="Open payment history"
        >
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Paid: {formatCurrency(o.paid_amount)}
          </span>
          <span
            className={`text-xs font-semibold ${
              o.balance_amount > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-400'
            }`}
          >
            {o.balance_amount > 0
              ? `Due: ${formatCurrency(o.balance_amount)}`
              : 'Settled'}
          </span>
        </button>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cellClassName: 'align-top',
      render: (o) => (
        <select
          value={o.status_id}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) =>
            updateStatus.mutate({
              id: o.id,
              statusId: Number(e.target.value),
            })
          }
          className={`cursor-pointer px-2.5 py-1 text-xs font-medium ring-1 ring-inset outline-none ${
            STATUS_BADGE_CLASSES[o.status_color] ?? STATUS_BADGE_CLASSES.slate
          }`}
        >
          {statuses.map((s) => (
            <option
              key={s.id}
              value={s.id}
              className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
            >
              {s.name}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right align-top',
      render: (o) => <ActionMenu items={getOrderActionItems(o)} />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Search + Sort + Filter Drawer Trigger */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search order #, customer, phone, product, notes..."
            className="w-full border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Sort orders"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as OrderSortBy);
              setPage(1);
            }}
            className="flex-1 cursor-pointer border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700 sm:flex-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="booking_date">Booking Date</option>
            <option value="delivery_date">Delivery Date</option>
          </select>
          {hasActiveFilters && (
            <Button variant="ghost" size="xs" onClick={resetFilters}>
              Clear
            </Button>
          )}
          <Button
            variant={hasActiveFilters ? 'primary' : 'secondary'}
            size="md"
            onClick={() => setFilterDrawerOpen(true)}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </Button>
        </div>
      </div>

      {/* Paginated Orders Table & Mobile Cards */}
      <PaginatedList
        data={filteredOrders}
        keyExtractor={(o) => o.id}
        columns={columns}
        onRowClick={(o) => navigate(`/orders/${o.id}`)}
        isLoading={isLoading}
        loadingText="Loading orders..."
        serverPagination={{
          page,
          pageSize,
          totalItems,
          onPageChange: setPage,
          onPageSizeChange: (size) => {
            setPageSize(size);
            setPage(1);
          },
        }}
        emptyState={
          <div className="border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
            <Package className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              {totalItems === 0 && !search && !hasActiveFilters ? 'No orders yet' : 'No orders match your filters'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tap the + button to record your first booking.
            </p>
          </div>
        }
        renderMobileCard={(o) => (
          <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-teal-700 dark:text-teal-400">
                  {o.order_code}
                </div>
                <div className="mt-0.5 truncate font-semibold text-slate-900 dark:text-slate-100">
                  {o.customer_name}
                </div>
                <div className="mt-1 space-y-0.5 text-xs text-slate-700 dark:text-slate-300">
                  {o.items && o.items.length > 0 ? (
                    o.items.map((item) => (
                      <div key={item.id}>
                        {item.product_name} ×{item.quantity}
                      </div>
                    ))
                  ) : (
                    <div>
                      {o.product_name}
                      {o.quantity > 1 ? ` ×${o.quantity}` : ''}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
                <select
                  value={o.status_id}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    updateStatus.mutate({
                      id: o.id,
                      statusId: Number(e.target.value),
                    })
                  }
                  className={`cursor-pointer px-2.5 py-1 text-xs font-medium ring-1 ring-inset outline-none ${
                    STATUS_BADGE_CLASSES[o.status_color] ?? STATUS_BADGE_CLASSES.slate
                  }`}
                >
                  {statuses.map((s) => (
                    <option
                      key={s.id}
                      value={s.id}
                      className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {s.name}
                    </option>
                  ))}
                </select>
                <div className="space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <div>Booking: {formatDate(o.booking_date)}</div>
                  <div>
                    Delivery: {o.delivery_date ? formatDate(o.delivery_date) : '—'}
                  </div>
                </div>
              </div>
            </div>

            {o.notes && (
              <p className="mt-2 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                {o.notes}
              </p>
            )}

            <div
              className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setPaymentOrder(o)}
                className="cursor-pointer text-left"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Total:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {formatCurrency(o.order_amount)}
                  </strong>{' '}
                  · Paid:{' '}
                  <strong className="text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(o.paid_amount)}
                  </strong>
                </div>
                <div
                  className={`text-xs font-semibold ${
                    o.balance_amount > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {o.balance_amount > 0
                    ? `Balance Due: ${formatCurrency(o.balance_amount)}`
                    : 'Fully Paid'}
                </div>
              </button>

              <ActionMenu label="Actions" items={getOrderActionItems(o)} />
            </div>
          </div>
        )}
      />

      {/* Slide-Over Filter Side Drawer (Same design as Dashboard) */}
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
                  Order Filters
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
