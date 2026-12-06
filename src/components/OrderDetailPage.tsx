import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Download,
  FileDown,
  History,
  Image as ImageIcon,
  IndianRupee,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  Plus,
  Share2,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import {
  useAddOrderPayment,
  useAppSettings,
  useOrderLogs,
  useOrderPayments,
  useOrderById,
  useSoftDeleteOrder,
  useSoftDeleteOrderPayment,
  useStatuses,
  useUpdateOrderStatus,
} from '../hooks/useKyBookQueries';
import type { PaymentMode } from '../types';
import {
  cleanPhoneForWhatsApp,
  formatCurrency,
  formatDate,
  STATUS_BADGE_CLASSES,
  todayIsoDate,
} from '../utils/format';
import { downloadOrderPdf, shareOrderPdfOnWhatsApp } from '../utils/invoicePdf';
import { downloadBase64Image } from '../utils/imageCompress';
import { ActionMenu } from './ui/ActionMenu';
import { Button } from './ui/Button';
import { Input } from './ui/Field';
import { PaginatedSelect } from './ui/PaginatedSelect';

const PAYMENT_MODES: Array<{ id: PaymentMode; label: string }> = [
  { id: 'Cash', label: 'Cash' },
  { id: 'UPI', label: 'UPI' },
  { id: 'Card', label: 'Card' },
  { id: 'Bank', label: 'Bank' },
];

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const orderId = Number(id);

  const { data: order = null, isLoading: ordersLoading } = useOrderById(
    Number.isFinite(orderId) && orderId > 0 ? orderId : null
  );
  const { data: statuses = [] } = useStatuses();
  const { data: settings } = useAppSettings();
  const { data: payments = [], isLoading: paymentsLoading } = useOrderPayments(
    Number.isFinite(orderId) && orderId > 0 ? orderId : null
  );
  const { data: logs = [], isLoading: logsLoading } = useOrderLogs(
    Number.isFinite(orderId) && orderId > 0 ? orderId : null
  );

  const updateStatus = useUpdateOrderStatus();
  const deleteOrder = useSoftDeleteOrder();
  const addPayment = useAddOrderPayment();
  const deletePayment = useSoftDeleteOrderPayment();

  const totalPaid =
    payments.length > 0 || !paymentsLoading
      ? payments.reduce((sum, p) => sum + Number(p.amount), 0)
      : (order?.paid_amount ?? 0);
  const balance = (order?.order_amount ?? 0) - totalPaid;

  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayIsoDate());
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!order) return;
    setAmount(balance > 0 ? String(balance) : '');
    setPaymentDate(todayIsoDate());
    setNote('');
    setError('');
  }, [order?.id]);

  if (ordersLoading) {
    return (
      <div className="border border-slate-200 bg-white p-12 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
        Loading order details...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Order not found.
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => navigate('/orders')}
          className="mt-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Orders
        </Button>
      </div>
    );
  }

  const waDigits = cleanPhoneForWhatsApp(
    order.customer_whatsapp || order.customer_phone
  );

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!num || num <= 0) {
      setError('Enter a valid payment amount greater than 0.');
      return;
    }
    setError('');
    try {
      await addPayment.mutateAsync({
        order_id: order.id,
        amount: num,
        payment_date: paymentDate || todayIsoDate(),
        payment_mode: paymentMode,
        note: note.trim(),
      });
      const nextBalance = Math.max(0, balance - num);
      setAmount(nextBalance > 0 ? String(nextBalance) : '');
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment');
    }
  };

  const handleSoftDelete = async () => {
    if (
      window.confirm(
        `Soft-delete order ${order.order_code} (${order.customer_name})? Its items and payment history will also be soft-deleted.`
      )
    ) {
      await deleteOrder.mutateAsync(order.id);
      navigate('/orders');
    }
  };

  return (
    <div className="space-y-5">
      {/* Organized Header + Actions Dropdown + Back */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white px-4 py-3.5 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
            <Package className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {order.order_code}
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                · {formatDate(order.booking_date)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/customers/${order.customer_id}`)}
              className="cursor-pointer text-xs font-medium text-slate-600 hover:text-teal-700 hover:underline dark:text-slate-400 dark:hover:text-teal-400"
            >
              {order.customer_name}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={order.status_id}
            onChange={(e) =>
              updateStatus.mutate({
                id: order.id,
                statusId: Number(e.target.value),
              })
            }
            className={`cursor-pointer px-2.5 py-1.5 text-xs font-medium ring-1 ring-inset outline-none ${
              STATUS_BADGE_CLASSES[order.status_color] ?? STATUS_BADGE_CLASSES.slate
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

          <ActionMenu
            label="Actions"
            items={[
              {
                label: 'Download PDF',
                icon: <FileDown className="h-3.5 w-3.5" />,
                onClick: () => downloadOrderPdf(order, payments, settings),
              },
              ...(order.reference_image
                ? [
                    {
                      label: 'Download Reference',
                      icon: <Download className="h-3.5 w-3.5" />,
                      onClick: () =>
                        downloadBase64Image(order.reference_image!, order.order_code),
                    },
                  ]
                : []),
              {
                label: 'Share on WhatsApp',
                icon: <Share2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />,
                onClick: () => shareOrderPdfOnWhatsApp(order, payments, settings),
              },
              {
                label: 'Edit Order',
                icon: <Pencil className="h-3.5 w-3.5" />,
                onClick: () => navigate(`/orders/${order.id}/edit`),
              },
              {
                label: 'Delete Order',
                icon: <Trash2 className="h-3.5 w-3.5" />,
                danger: true,
                onClick: handleSoftDelete,
              },
            ]}
          />

          <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
        </div>
      </div>

      {/* Split Layout on Large Devices: Left = Details & Items, Right = Payments & Logs */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          {/* Order Specifications & Details (Key-Value Grouped List) */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Order Details &amp; Summary
        </h2>

        <div className="divide-y divide-slate-100 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Order Code</span>
            <span className="text-sm font-semibold text-teal-700 dark:text-teal-400">
              {order.order_code}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Customer</span>
            <button
              type="button"
              onClick={() => navigate(`/customers/${order.customer_id}`)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              <User className="h-3.5 w-3.5" />
              {order.customer_name}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Phone</span>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              {order.customer_phone || '—'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">WhatsApp</span>
            {waDigits ? (
              <a
                href={`https://wa.me/${waDigits}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {order.customer_whatsapp || order.customer_phone}
              </a>
            ) : (
              <span className="text-sm text-slate-400">—</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Booking Date</span>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatDate(order.booking_date)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Delivery Date</span>
            {order.delivery_date ? (
              <span
                className={`px-2.5 py-0.5 text-xs font-medium ${
                  order.delivery_date <= todayIsoDate() && order.status_is_completed === 0
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-cyan-50 text-teal-700 dark:bg-cyan-950/60 dark:text-cyan-300'
                }`}
              >
                {order.delivery_date === todayIsoDate()
                  ? `Today · ${formatDate(order.delivery_date)}`
                  : formatDate(order.delivery_date)}
              </span>
            ) : (
              <span className="text-sm text-slate-400">—</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Order Total</span>
            <span className="text-sm font-bold tabular-nums text-teal-700 dark:text-teal-400">
              {formatCurrency(order.order_amount)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Total Paid</span>
            <span className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrency(totalPaid)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Balance Due</span>
            <span
              className={`text-sm font-bold tabular-nums ${
                balance > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {balance > 0 ? formatCurrency(balance) : 'Settled'}
            </span>
          </div>

          {order.customer_notes && (
            <div className="flex items-start justify-between gap-4 px-4 py-3">
              <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                Customer Notes
              </span>
              <span className="whitespace-pre-wrap text-right text-sm text-slate-700 dark:text-slate-300">
                {order.customer_notes}
              </span>
            </div>
          )}

          {order.notes && (
            <div className="flex items-start justify-between gap-4 px-4 py-3">
              <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                Order Notes
              </span>
              <span className="whitespace-pre-wrap text-right text-sm text-slate-700 dark:text-slate-300">
                {order.notes}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Order Products Breakdown */}
      <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <Package className="h-4 w-4 text-teal-700 dark:text-teal-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Order Items
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5 text-right">Qty</th>
                <th className="px-4 py-2.5 text-right">Unit Price</th>
                <th className="px-4 py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {order.items && order.items.length > 0 ? (
                order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {item.product_name}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {item.quantity}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {formatCurrency(item.unit_price)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(item.line_total)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                    {order.product_name}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                    {order.quantity}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrency(
                      order.quantity > 0
                        ? order.order_amount / order.quantity
                        : order.order_amount
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(order.order_amount)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reference Image (if uploaded) */}
      {order.reference_image && (
        <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Reference Image
              </h3>
            </div>
            <Button
              variant="secondary"
              size="xs"
              onClick={() => downloadBase64Image(order.reference_image!, order.order_code)}
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </Button>
          </div>
          <div className="p-4">
            <img
              src={order.reference_image}
              alt={`${order.order_code} reference`}
              className="max-h-72 w-full border border-slate-200 bg-slate-50 object-contain dark:border-slate-800 dark:bg-slate-950"
            />
          </div>
        </div>
      )}
        </div>

        <div className="space-y-5 lg:col-span-7">
          {/* Payment History & Record New Payment */}
      <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Payment History ({payments.length})
            </h3>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {/* Add Payment Form */}
          <form
            onSubmit={handleAddPayment}
            className="space-y-3 border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Record Payment
            </div>
            {error && (
              <div className="border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
                {error}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Amount
                </label>
                <div className="relative">
                  <IndianRupee className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
                    className="py-1.5 pr-2.5 pl-7"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Date
                </label>
                <Input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Mode
                </label>
                <PaginatedSelect<{ id: PaymentMode; label: string }>
                  items={PAYMENT_MODES}
                  value={paymentMode}
                  onChange={(m) => setPaymentMode(m ? m.id : 'Cash')}
                  getOptionValue={(m) => m.id}
                  getOptionLabel={(m) => m.label}
                  searchable={false}
                />
              </div>
              <div className="flex items-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={addPayment.isPending}
                  className="w-full py-2"
                >
                  <Plus className="h-4 w-4" />
                  Add Payment
                </Button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Payment Note
              </label>
              <Input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Note (e.g. Advance, Final settlement)"
                className="py-1.5"
              />
            </div>
          </form>

          {/* Payment List */}
          {paymentsLoading ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Loading payment history...
            </div>
          ) : payments.length === 0 ? (
            <div className="border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              No payments recorded for this order yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(p.amount)}
                      </span>
                      <span className="bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {p.payment_mode}
                      </span>
                      <span className="text-xs text-slate-400">
                        {formatDate(p.payment_date)}
                      </span>
                    </div>
                    {p.note && (
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {p.note}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="danger-ghost"
                    size="icon"
                    onClick={() =>
                      deletePayment.mutate({ paymentId: p.id, orderId: order.id })
                    }
                    disabled={deletePayment.isPending}
                    title="Soft delete payment"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Order Change History Logs */}
      <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <History className="h-4 w-4 text-teal-700 dark:text-teal-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Change History ({logs.length})
          </h3>
        </div>

        <div className="p-5">
          {logsLoading ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Loading change history...
            </div>
          ) : logs.length === 0 ? (
            <div className="border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              No changes recorded for this order yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <span className="inline-block bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {log.action}
                    </span>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                      {log.changes}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {new Date(log.created_at).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
        </div>
      </div>
    </div>
  );
}
