import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import {
  useCustomerById,
  useCustomerOrders,
  useSoftDeleteCustomer,
} from '../hooks/useKyBookQueries';
import {
  cleanPhoneForWhatsApp,
  formatCurrency,
  formatDate,
  STATUS_BADGE_CLASSES,
} from '../utils/format';
import { CustomerModal } from './CustomerModal';
import { Button } from './ui/Button';

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const customerId = Number(id);
  const validId = Number.isFinite(customerId) && customerId > 0 ? customerId : null;

  const { data: customer = null, isLoading: customerLoading } = useCustomerById(validId);
  const { data: orders = [], isLoading: ordersLoading } = useCustomerOrders(validId);
  const deleteCustomer = useSoftDeleteCustomer();

  const [editOpen, setEditOpen] = useState(false);

  if (customerLoading) {
    return (
      <div className="border border-slate-200 bg-white p-12 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
        Loading customer details...
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Customer not found.
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => navigate('/customers')}
          className="mt-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Customers
        </Button>
      </div>
    );
  }

  const waDigits = cleanPhoneForWhatsApp(customer.whatsapp_number || customer.phone);
  const totalOrders = Number(customer.order_count ?? orders.length);
  const totalBilled = Number(customer.total_billed ?? 0);
  const totalPaid = Number(customer.total_paid ?? 0);
  const balanceDue = Number(customer.balance_due ?? 0);

  const handleSoftDelete = async () => {
    if (
      window.confirm(
        `Soft-delete customer "${customer.name}"? Existing orders will still show their historical record.`
      )
    ) {
      await deleteCustomer.mutateAsync(customer.id);
      navigate('/customers');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white px-4 py-3.5 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
            <User className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {customer.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customer #{customer.id} · Added {formatDate(customer.created_at.slice(0, 10))}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/orders/new')}
          >
            <Plus className="h-3.5 w-3.5" />
            New Order
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setEditOpen(true)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={handleSoftDelete}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left Column: Customer Info & Totals */}
        <div className="space-y-5 lg:col-span-5">
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Customer Details
            </h2>

            <div className="divide-y divide-slate-100 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">Name</span>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {customer.name}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">Phone</span>
                {customer.phone ? (
                  <a
                    href={`tel:${customer.phone}`}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-teal-700 hover:underline dark:text-teal-400"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {customer.phone}
                  </a>
                ) : (
                  <span className="text-sm text-slate-400">—</span>
                )}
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
                    {customer.whatsapp_number || customer.phone}
                  </a>
                ) : (
                  <span className="text-sm text-slate-400">—</span>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">Total Orders</span>
                <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {totalOrders}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">Total Billed</span>
                <span className="text-sm font-bold tabular-nums text-teal-700 dark:text-teal-400">
                  {formatCurrency(totalBilled)}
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
                    balanceDue > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {balanceDue > 0 ? formatCurrency(balanceDue) : 'Settled'}
                </span>
              </div>

              <div className="flex items-start justify-between gap-4 px-4 py-3">
                <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                  Customer Notes
                </span>
                <span className="whitespace-pre-wrap text-right text-sm text-slate-700 dark:text-slate-300">
                  {customer.notes || '—'}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Order History */}
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Order History ({orders.length})
            </h2>
          </div>

          <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {ordersLoading ? (
              <div className="p-8 text-center text-sm text-slate-400">
                Loading orders...
              </div>
            ) : orders.length === 0 ? (
              <div className="p-8 text-center">
                <Package className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  No orders recorded for this customer yet.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {orders.map((o) => {
                  const orderBalance = Number(o.balance_amount ?? 0);
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => navigate(`/orders/${o.id}`)}
                      className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-teal-700 dark:text-teal-400">
                            {o.order_code}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                              STATUS_BADGE_CLASSES[o.status_color] ?? STATUS_BADGE_CLASSES.slate
                            }`}
                          >
                            {o.status_name}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">
                          {o.product_name}
                        </p>
                        <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Calendar className="h-3 w-3" />
                          <span>{formatDate(o.booking_date)}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatCurrency(o.order_amount)}
                        </div>
                        <div
                          className={`text-xs font-medium tabular-nums ${
                            orderBalance > 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {orderBalance > 0 ? `Due: ${formatCurrency(orderBalance)}` : 'Settled'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <CustomerModal
        open={editOpen}
        customer={customer}
        onClose={() => setEditOpen(false)}
      />
    </div>
  );
}
