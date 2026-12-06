import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Eye,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { LeadSortBy } from '../db/queries';
import { useLeadsPage, useSoftDeleteLead, useUpdateLeadStatus } from '../hooks/useKyBookQueries';
import { useTodayDate } from '../hooks/useTodayDate';
import type { Lead, LeadSource, LeadStatus } from '../types';
import { cleanPhoneForWhatsApp, formatCurrency, formatDate } from '../utils/format';
import { PaginatedList, type ColumnDef } from './PaginatedList';
import { Button } from './ui/Button';

const LEAD_STATUS_BADGE: Record<LeadStatus, string> = {
  New: 'bg-cyan-50 text-teal-700 ring-teal-600/20 dark:bg-cyan-950/60 dark:text-cyan-300 dark:ring-cyan-500/30',
  Contacted:
    'bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-500/30',
  'Follow-Up':
    'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30',
  Converted:
    'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30',
  Lost: 'bg-slate-100 text-slate-600 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-600/30',
};

const ALL_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Follow-Up', 'Converted', 'Lost'];
const ALL_SOURCES: LeadSource[] = [
  'Walk-in',
  'WhatsApp',
  'Phone',
  'Instagram',
  'Referral',
  'Other',
];

export function LeadsView() {
  const navigate = useNavigate();
  const updateStatus = useUpdateLeadStatus();
  const deleteLead = useSoftDeleteLead();
  const today = useTodayDate();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<LeadStatus | 'all'>('all');
  const [sourceFilter, setSourceFilter] = useState<LeadSource | 'all'>('all');
  const [followUpTodayOnly, setFollowUpTodayOnly] = useState(false);
  const [sortBy, setSortBy] = useState<LeadSortBy>('newest');

  const { data: pageData, isLoading } = useLeadsPage({
    page,
    pageSize,
    search,
    statusFilter,
    sourceFilter,
    followUpMaxDate: followUpTodayOnly ? today : '',
    sortBy,
  });
  const leads = pageData?.items ?? [];
  const totalItems = pageData?.total ?? 0;

  const hasActiveFilters =
    statusFilter !== 'all' || sourceFilter !== 'all' || followUpTodayOnly;

  const resetFilters = () => {
    setStatusFilter('all');
    setSourceFilter('all');
    setFollowUpTodayOnly(false);
    setPage(1);
  };

  const filtered = leads;

  const handleSoftDelete = (l: Lead) => {
    if (window.confirm(`Soft-delete lead ${l.lead_code} (${l.name})?`)) {
      deleteLead.mutate(l.id);
    }
  };

  const columns: ColumnDef<Lead>[] = [
    {
      key: 'lead',
      header: 'Lead',
      cellClassName: 'align-top',
      render: (l) => (
        <>
          <button
            type="button"
            onClick={() => navigate(`/leads/${l.id}`)}
            className="cursor-pointer font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            {l.lead_code}
          </button>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {l.source}
          </div>
        </>
      ),
    },
    {
      key: 'contact',
      header: 'Prospect',
      cellClassName: 'align-top',
      render: (l) => {
        const waDigits = cleanPhoneForWhatsApp(l.whatsapp_number || l.phone);
        return (
          <>
            <div className="font-medium text-slate-900 dark:text-slate-100">{l.name}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              {l.phone && <span>{l.phone}</span>}
              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex cursor-pointer items-center gap-0.5 text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WA
                </a>
              )}
              {l.social_media && (
                <span className="text-slate-400">{l.social_media}</span>
              )}
            </div>
          </>
        );
      },
    },
    {
      key: 'interest',
      header: 'Interest & Est.',
      cellClassName: 'align-top',
      render: (l) => (
        <>
          <div className="font-medium text-slate-900 dark:text-slate-100">
            {l.product_name || '—'}
          </div>
          {l.estimated_amount > 0 && (
            <div className="text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-400">
              Est. {formatCurrency(l.estimated_amount)}
            </div>
          )}
        </>
      ),
    },
    {
      key: 'follow_up',
      header: 'Follow-Up',
      cellClassName: 'align-top',
      render: (l) =>
        l.follow_up_date ? (
          <span
            className={`inline-flex items-center gap-1 text-xs font-medium ${
              l.follow_up_date <= today &&
              l.status !== 'Converted' &&
              l.status !== 'Lost'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            {formatDate(l.follow_up_date)}
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      cellClassName: 'align-top',
      render: (l) => (
        <select
          value={l.status}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) =>
            updateStatus.mutate({ id: l.id, status: e.target.value as LeadStatus })
          }
          className={`cursor-pointer px-2.5 py-1 text-xs font-medium ring-1 ring-inset outline-none ${
            LEAD_STATUS_BADGE[l.status]
          }`}
        >
          {ALL_STATUSES.map((st) => (
            <option
              key={st}
              value={st}
              className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
            >
              {st}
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
      render: (l) => (
        <div
          className="inline-flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/leads/${l.id}`)}
            title="View lead"
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/leads/${l.id}/edit`)}
            title="Edit lead"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="danger-ghost"
            size="icon"
            onClick={() => handleSoftDelete(l)}
            title="Soft delete lead"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search leads by name, phone, social, product..."
              className="w-full border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Sort leads"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as LeadSortBy);
                setPage(1);
              }}
              className="flex-1 cursor-pointer border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700 sm:flex-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="follow_up">Follow-Up Date</option>
            </select>
            {hasActiveFilters && (
              <Button variant="ghost" size="xs" onClick={resetFilters}>
                Clear
              </Button>
            )}
            <Button
              variant={hasActiveFilters ? 'primary' : 'secondary'}
              onClick={() => setFilterDrawerOpen(true)}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </Button>
          </div>
        </div>
        <Button
          variant="primary"
          className="w-full shrink-0 sm:w-auto"
          onClick={() => navigate('/leads/new')}
        >
          <Plus className="h-4 w-4" />
          New Lead
        </Button>
      </div>

      <PaginatedList
        data={filtered}
        keyExtractor={(l) => l.id}
        columns={columns}
        onRowClick={(l) => navigate(`/leads/${l.id}`)}
        isLoading={isLoading}
        loadingText="Loading leads..."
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
            <UserPlus className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              {totalItems === 0 && !search && !hasActiveFilters ? 'No leads yet' : 'No matching leads'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Track customer inquiries, follow-ups, and convert them to orders.
            </p>
          </div>
        }
        renderMobileCard={(l) => (
          <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-teal-700 dark:text-teal-400">
                    {l.lead_code}
                  </span>
                  <span className="text-xs text-slate-400">{l.source}</span>
                </div>
                <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                  {l.name}
                </div>
                {l.product_name && (
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {l.product_name}
                    {l.estimated_amount > 0
                      ? ` · Est. ${formatCurrency(l.estimated_amount)}`
                      : ''}
                  </div>
                )}
              </div>
              <span
                className={`px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                  LEAD_STATUS_BADGE[l.status]
                }`}
              >
                {l.status}
              </span>
            </div>

            {l.follow_up_date && (
              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Follow-Up:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {formatDate(l.follow_up_date)}
                </strong>
              </div>
            )}
          </div>
        )}
      />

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
                  Lead Filters
                </h3>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setFilterDrawerOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Follow-Up
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={followUpTodayOnly}
                    onChange={(e) => setFollowUpTodayOnly(e.target.checked)}
                    className="h-3.5 w-3.5 cursor-pointer border-slate-300 text-teal-700 focus:ring-teal-700"
                  />
                  Follow-up due today or overdue
                </label>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Lead Status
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
                    All
                  </button>
                  {ALL_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`cursor-pointer border px-2.5 py-1.5 text-xs font-medium transition ${
                        statusFilter === st
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Source
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSourceFilter('all')}
                    className={`cursor-pointer border px-2.5 py-1.5 text-xs font-medium transition ${
                      sourceFilter === 'all'
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    All
                  </button>
                  {ALL_SOURCES.map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setSourceFilter(src)}
                      className={`cursor-pointer border px-2.5 py-1.5 text-xs font-medium transition ${
                        sourceFilter === src
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      {src}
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
    </div>
  );
}
