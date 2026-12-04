import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRightCircle,
  AtSign,
  Calendar,
  History,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import {
  useAddLeadFollowUpNote,
  useConvertLeadToOrder,
  useLeadLogs,
  useLeadById,
  useSoftDeleteLead,
  useUpdateLeadStatus,
} from '../hooks/useKyBookQueries';
import { useTodayDate } from '../hooks/useTodayDate';
import type { LeadStatus } from '../types';
import { cleanPhoneForWhatsApp, formatCurrency, formatDate } from '../utils/format';
import { ActionMenu } from './ui/ActionMenu';
import { Button } from './ui/Button';
import { Input } from './ui/Field';

const ALL_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Follow-Up', 'Converted', 'Lost'];

export function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const leadId = Number(id);
  const today = useTodayDate();

  const { data: lead = null, isLoading } = useLeadById(
    Number.isFinite(leadId) && leadId > 0 ? leadId : null
  );
  const { data: logs = [], isLoading: logsLoading } = useLeadLogs(
    Number.isFinite(leadId) && leadId > 0 ? leadId : null
  );

  const updateStatus = useUpdateLeadStatus();
  const deleteLead = useSoftDeleteLead();
  const addFollowUpNote = useAddLeadFollowUpNote();
  const convertToOrder = useConvertLeadToOrder();

  const [noteText, setNoteText] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');

  useEffect(() => {
    if (lead) {
      setNextFollowUp(lead.follow_up_date ?? '');
    }
  }, [lead?.id, lead?.follow_up_date]);

  if (isLoading) {
    return (
      <div className="border border-slate-200 bg-white p-12 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
        Loading lead details...
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Lead not found.
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => navigate('/leads')}
          className="mt-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Leads
        </Button>
      </div>
    );
  }

  const waDigits = cleanPhoneForWhatsApp(lead.whatsapp_number || lead.phone);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasNote = Boolean(noteText.trim());
    const dateChanged = (lead.follow_up_date ?? '') !== nextFollowUp;
    if (!hasNote && !dateChanged) return;

    await addFollowUpNote.mutateAsync({
      leadId: lead.id,
      note: noteText.trim(),
      nextFollowUpDate: dateChanged ? nextFollowUp || null : undefined,
    });
    setNoteText('');
  };

  const handleConvert = async () => {
    const res = await convertToOrder.mutateAsync(lead.id);
    navigate(`/orders/${res.orderId}`);
  };

  const handleSoftDelete = async () => {
    if (window.confirm(`Soft-delete lead ${lead.lead_code} (${lead.name})?`)) {
      await deleteLead.mutateAsync(lead.id);
      navigate('/leads');
    }
  };

  return (
    <div className="space-y-5">
      {/* Organized Header + Actions Dropdown + Back */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white px-4 py-3.5 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
            <User className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {lead.lead_code}
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                · {lead.source}
              </span>
            </div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {lead.name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={lead.status}
            onChange={(e) =>
              updateStatus.mutate({
                id: lead.id,
                status: e.target.value as LeadStatus,
              })
            }
            className="cursor-pointer border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          {lead.converted_order_id ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/orders/${lead.converted_order_id}`)}
            >
              <ArrowRightCircle className="h-3.5 w-3.5 text-emerald-600" />
              View Order
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={handleConvert}
              disabled={convertToOrder.isPending}
            >
              <ArrowRightCircle className="h-3.5 w-3.5" />
              {convertToOrder.isPending ? 'Converting...' : 'Convert to Order'}
            </Button>
          )}

          <ActionMenu
            label="Actions"
            items={[
              {
                label: 'Edit Lead',
                icon: <Pencil className="h-3.5 w-3.5" />,
                onClick: () => navigate(`/leads/${lead.id}/edit`),
              },
              {
                label: 'Delete Lead',
                icon: <Trash2 className="h-3.5 w-3.5" />,
                danger: true,
                onClick: handleSoftDelete,
              },
            ]}
          />

          <Button variant="secondary" size="sm" onClick={() => navigate('/leads')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
        </div>
      </div>

      {/* Lead Details Key-Value List */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Lead Details &amp; Inquiry Summary
        </h2>

        <div className="divide-y divide-slate-100 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Lead Code</span>
            <span className="text-sm font-semibold text-teal-700 dark:text-teal-400">
              {lead.lead_code}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Prospect</span>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <User className="h-3.5 w-3.5 text-slate-400" />
              {lead.name}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Phone</span>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              {lead.phone || '—'}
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
                {lead.whatsapp_number || lead.phone}
              </a>
            ) : (
              <span className="text-sm text-slate-400">—</span>
            )}
          </div>

          {lead.social_media && (
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Social Media
              </span>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                <AtSign className="h-3.5 w-3.5 text-slate-400" />
                {lead.social_media}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Source</span>
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {lead.source}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Product Interest
            </span>
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {lead.product_name || '—'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Estimated Amount
            </span>
            <span className="text-sm font-bold tabular-nums text-teal-700 dark:text-teal-400">
              {lead.estimated_amount > 0 ? formatCurrency(lead.estimated_amount) : '—'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Follow-Up Date
            </span>
            {lead.follow_up_date ? (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium ${
                  lead.follow_up_date <= today &&
                  lead.status !== 'Converted' &&
                  lead.status !== 'Lost'
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-cyan-50 text-teal-700 dark:bg-cyan-950/60 dark:text-cyan-300'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(lead.follow_up_date)}
              </span>
            ) : (
              <span className="text-sm text-slate-400">—</span>
            )}
          </div>

          {lead.notes && (
            <div className="flex items-start justify-between gap-4 px-4 py-3">
              <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                Notes
              </span>
              <span className="text-right text-sm text-slate-700 dark:text-slate-300">
                {lead.notes}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Follow-Up Notes & History */}
      <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <History className="h-4 w-4 text-teal-700 dark:text-teal-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Follow-Up &amp; Activity History ({logs.length})
          </h3>
        </div>

        <div className="space-y-4 p-5">
          <form
            onSubmit={handleAddNote}
            className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-12"
          >
            <div className="sm:col-span-6">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Follow-Up Note
              </label>
              <Input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="e.g. Sent catalog on WhatsApp, will confirm tomorrow"
                className="py-1.5"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Next Follow-Up Date
              </label>
              <Input
                type="date"
                value={nextFollowUp}
                onChange={(e) => setNextFollowUp(e.target.value)}
                className="py-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={
                  addFollowUpNote.isPending ||
                  (!noteText.trim() && (lead.follow_up_date ?? '') === nextFollowUp)
                }
                className="w-full py-2"
              >
                <Plus className="h-4 w-4" />
                Save
              </Button>
            </div>
          </form>

          {logsLoading ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Loading history...
            </div>
          ) : logs.length === 0 ? (
            <div className="border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              No activity recorded yet.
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
  );
}
