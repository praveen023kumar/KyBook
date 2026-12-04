import { useEffect, useState } from 'react';
import { IndianRupee, Plus, Trash2, Wallet } from 'lucide-react';
import {
  useAddOrderPayment,
  useOrderPayments,
  useSoftDeleteOrderPayment,
} from '../hooks/useKyBookQueries';
import type { Order, PaymentMode } from '../types';
import { formatCurrency, formatDate, todayIsoDate } from '../utils/format';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { Input } from './ui/Field';
import { PaginatedSelect } from './ui/PaginatedSelect';

interface PaymentHistoryModalProps {
  order: Order | null;
  onClose: () => void;
}

const PAYMENT_MODES: Array<{ id: PaymentMode; label: string }> = [
  { id: 'Cash', label: 'Cash' },
  { id: 'UPI', label: 'UPI' },
  { id: 'Card', label: 'Card' },
  { id: 'Bank', label: 'Bank' },
];

export function PaymentHistoryModal({ order, onClose }: PaymentHistoryModalProps) {
  const { data: payments = [], isLoading } = useOrderPayments(order?.id ?? null);
  const addPayment = useAddOrderPayment();
  const deletePayment = useSoftDeleteOrderPayment();

  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayIsoDate());
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const totalPaid =
    payments.length > 0 || !isLoading
      ? payments.reduce((sum, p) => sum + Number(p.amount), 0)
      : (order?.paid_amount ?? 0);
  const balance = (order?.order_amount ?? 0) - totalPaid;

  useEffect(() => {
    if (!order) return;
    setAmount(balance > 0 ? String(balance) : '');
    setPaymentDate(todayIsoDate());
    setPaymentMode('Cash');
    setNote('');
    setError('');
  }, [order?.id]);

  if (!order) return null;

  const handleAdd = async (e: React.FormEvent) => {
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

  return (
    <Dialog
      open={Boolean(order)}
      onClose={onClose}
      title={`Payment History · ${order.order_code}`}
      subtitle={`${order.customer_name} — ${order.product_name}`}
      icon={<Wallet className="h-4 w-4" />}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 p-5">
        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2 border border-slate-200 bg-slate-50 p-3 text-center dark:border-slate-800 dark:bg-slate-950">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Order Total
            </div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatCurrency(order.order_amount)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
              Total Paid
            </div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrency(totalPaid)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-amber-600 dark:text-amber-400">
              Balance Due
            </div>
            <div
              className={`mt-0.5 text-sm font-semibold tabular-nums ${
                balance > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {formatCurrency(balance)}
            </div>
          </div>
        </div>

        {/* Add Payment Form */}
        <form
          onSubmit={handleAdd}
          className="space-y-3 border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Record Payment
          </div>
          {error && (
            <div className="border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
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
            <div className="col-span-2 sm:col-span-1">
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
          </div>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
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
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={addPayment.isPending}
              className="py-2"
            >
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
        </form>

        {/* Payment History List */}
        <div>
          <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Transactions ({payments.length})
          </div>
          {isLoading ? (
            <div className="py-6 text-center text-xs text-slate-400">Loading history...</div>
          ) : payments.length === 0 ? (
            <div className="border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              No payments recorded for this order yet.
            </div>
          ) : (
            <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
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
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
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
    </Dialog>
  );
}
