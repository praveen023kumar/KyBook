import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import type { CustomerSortBy } from '../db/queries';
import { useCustomersPage, useSoftDeleteCustomer } from '../hooks/useKyBookQueries';
import type { Customer } from '../types';
import { cleanPhoneForWhatsApp, formatCurrency } from '../utils/format';
import { CustomerModal } from './CustomerModal';
import { PaginatedList } from './PaginatedList';

export function CustomersView() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<CustomerSortBy>('newest');
  const { data: pageData, isLoading } = useCustomersPage({ page, pageSize, search, sortBy });
  const customers = pageData?.items ?? [];
  const totalItems = pageData?.total ?? 0;
  const deleteCustomer = useSoftDeleteCustomer();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const filtered = customers;

  const handleSoftDelete = (c: Customer) => {
    if (
      window.confirm(
        `Soft-delete customer "${c.name}"? Existing orders will still show their historical record.`
      )
    ) {
      deleteCustomer.mutate(c.id);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search customers by name, phone, WhatsApp..."
            className="w-full border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          aria-label="Sort customers"
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value as CustomerSortBy);
            setPage(1);
          }}
          className="cursor-pointer border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="name_asc">Name (A–Z)</option>
          <option value="balance_due">Balance Due</option>
        </select>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      <PaginatedList
        data={filtered}
        keyExtractor={(c) => c.id}
        layout="grid"
        isLoading={isLoading}
        loadingText="Loading customers..."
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
            <Users className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              {totalItems === 0 && !search ? 'No customers yet' : 'No matching customers'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add repeat customers once and reuse them across orders.
            </p>
          </div>
        }
        renderGridItem={(c) => {
          const waDigits = cleanPhoneForWhatsApp(c.whatsapp_number || c.phone);
          const balance = Number(c.balance_due ?? 0);
          return (
            <div
              onClick={() => navigate(`/customers/${c.id}`)}
              className="flex h-full cursor-pointer flex-col justify-between border border-slate-200 bg-white p-4 transition hover:border-teal-700/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-600/50"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                      {c.name}
                    </h3>
                    <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          Phone:
                        </span>
                        <span className="text-slate-800 dark:text-slate-200">
                          {c.phone || '—'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MessageCircle className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          WhatsApp:
                        </span>
                        {c.whatsapp_number ? (
                          <a
                            href={`https://wa.me/${waDigits}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="cursor-pointer font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                          >
                            {c.whatsapp_number}
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditing(c);
                        setModalOpen(true);
                      }}
                      className="cursor-pointer p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      title="Edit customer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSoftDelete(c);
                      }}
                      className="cursor-pointer p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                      title="Soft delete customer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {c.notes && (
                  <p className="mt-2 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      Notes:
                    </span>{' '}
                    {c.notes}
                  </p>
                )}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center dark:border-slate-800">
                <div>
                  <div className="text-[11px] text-slate-400">Orders</div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {c.order_count ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Billed</div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {formatCurrency(c.total_billed ?? 0)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Balance</div>
                  <div
                    className={`text-xs font-semibold ${
                      balance > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {formatCurrency(balance)}
                  </div>
                </div>
              </div>
            </div>
          );
        }}
      />

      <CustomerModal
        open={modalOpen}
        customer={editing}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      />
    </div>
  );
}
