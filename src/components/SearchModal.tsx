import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, ClipboardList, Search, UserPlus, Users } from 'lucide-react';
import { useGlobalSearch } from '../hooks/useKyBookQueries';
import { formatCurrency, formatDate, STATUS_BADGE_CLASSES } from '../utils/format';
import { Dialog } from './ui/Dialog';
import { Input } from './ui/Field';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const q = query.trim();
  const { data: results } = useGlobalSearch(q, open);

  const matchedOrders = (results?.orders ?? []).slice(0, q ? 6 : 5);
  const matchedLeads = q ? (results?.leads ?? []).slice(0, 5) : [];
  const matchedCustomers = q ? (results?.customers ?? []).slice(0, 5) : [];
  const matchedProducts = q ? (results?.products ?? []).slice(0, 5) : [];

  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  const hasResults =
    matchedOrders.length > 0 ||
    matchedLeads.length > 0 ||
    matchedCustomers.length > 0 ||
    matchedProducts.length > 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Search"
      subtitle="Search orders, customers, or products"
      icon={<Search className="h-4 w-4" />}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <Input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type order #, customer name, phone, or product..."
            autoFocus
            className="pl-9"
          />
        </div>

        <div className="max-h-80 space-y-4 overflow-y-auto">
          {!hasResults ? (
            <div className="border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              No matching records found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <>
              {matchedOrders.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <ClipboardList className="h-3.5 w-3.5" />
                    {q ? `Orders (${matchedOrders.length})` : 'Recent Orders'}
                  </div>
                  <div className="divide-y divide-slate-100 border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {matchedOrders.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => goTo(`/orders/${o.id}`)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-teal-700 dark:text-teal-400">
                              {o.order_code}
                            </span>
                            <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                              {o.customer_name}
                            </span>
                          </div>
                          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {o.product_name} · {formatCurrency(o.order_amount)} ·{' '}
                            {formatDate(o.booking_date)}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                            STATUS_BADGE_CLASSES[o.status_color] ??
                            STATUS_BADGE_CLASSES.slate
                          }`}
                        >
                          {o.status_name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedLeads.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <UserPlus className="h-3.5 w-3.5" />
                    Leads ({matchedLeads.length})
                  </div>
                  <div className="divide-y divide-slate-100 border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {matchedLeads.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => goTo(`/leads/${l.id}`)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-teal-700 dark:text-teal-400">
                              {l.lead_code}
                            </span>
                            <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                              {l.name}
                            </span>
                          </div>
                          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {l.product_name || l.source} · {l.phone || 'No phone'}
                          </div>
                        </div>
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          {l.status}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedCustomers.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <Users className="h-3.5 w-3.5" />
                    Customers ({matchedCustomers.length})
                  </div>
                  <div className="divide-y divide-slate-100 border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {matchedCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => goTo(`/customers/${c.id}`)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {c.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Phone: {c.phone || '—'} · Orders: {c.order_count ?? 0}
                          </div>
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                          {formatCurrency(c.balance_due ?? 0)} due
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedProducts.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <Box className="h-3.5 w-3.5" />
                    Products ({matchedProducts.length})
                  </div>
                  <div className="divide-y divide-slate-100 border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {matchedProducts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => goTo('/products')}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {p.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Unit: {p.unit || 'pcs'}
                          </div>
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatCurrency(p.default_price)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}
