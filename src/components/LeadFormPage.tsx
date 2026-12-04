import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AtSign, MessageCircle, Phone, UserPlus } from 'lucide-react';
import {
  useCreateLead,
  useInfiniteProducts,
  useLeadById,
  useProductById,
  useUpdateLead,
} from '../hooks/useKyBookQueries';
import type { LeadSource, LeadStatus, Product } from '../types';
import { formatCurrency } from '../utils/format';
import { ProductModal } from './ProductModal';
import { Button } from './ui/Button';
import { Input, Textarea } from './ui/Field';
import { PaginatedSelect } from './ui/PaginatedSelect';

const SOURCE_OPTIONS: Array<{ id: LeadSource; label: string }> = [
  { id: 'Walk-in', label: 'Walk-in' },
  { id: 'WhatsApp', label: 'WhatsApp' },
  { id: 'Phone', label: 'Phone' },
  { id: 'Instagram', label: 'Instagram' },
  { id: 'Referral', label: 'Referral' },
  { id: 'Other', label: 'Other' },
];

const STATUS_OPTIONS: Array<{ id: LeadStatus; label: string }> = [
  { id: 'New', label: 'New' },
  { id: 'Contacted', label: 'Contacted' },
  { id: 'Follow-Up', label: 'Follow-Up' },
  { id: 'Converted', label: 'Converted' },
  { id: 'Lost', label: 'Lost' },
];

export function LeadFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const leadId = id ? Number(id) : null;
  const { data: existingLead = null } = useLeadById(leadId);
  const createLead = useCreateLead();
  const updateLead = useUpdateLead();

  const [productSearch, setProductSearch] = useState('');
  const [productOpen, setProductOpen] = useState(false);
  const productsQuery = useInfiniteProducts(productSearch, 20, productOpen);
  const products = useMemo(
    () => productsQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [productsQuery.data]
  );

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [whatsapp, setWhatsapp] = useState('');
  const [socialMedia, setSocialMedia] = useState('');
  const [productId, setProductId] = useState<number | null>(null);
  const { data: selectedProductFallback = null } = useProductById(productId);
  const [productName, setProductName] = useState('');
  const [estimatedAmount, setEstimatedAmount] = useState('');
  const [source, setSource] = useState<LeadSource>('Walk-in');
  const [status, setStatus] = useState<LeadStatus>('New');
  const [followUpDate, setFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [showProductModal, setShowProductModal] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isEdit && existingLead) {
      setName(existingLead.name);
      setPhone(existingLead.phone);
      const isSame =
        !existingLead.whatsapp_number ||
        existingLead.whatsapp_number === existingLead.phone;
      setSameAsPhone(isSame);
      setWhatsapp(existingLead.whatsapp_number || existingLead.phone);
      setSocialMedia(existingLead.social_media ?? '');
      setProductId(existingLead.product_id);
      setProductName(existingLead.product_name ?? '');
      setEstimatedAmount(
        existingLead.estimated_amount > 0 ? String(existingLead.estimated_amount) : ''
      );
      setSource(existingLead.source);
      setStatus(existingLead.status);
      setFollowUpDate(existingLead.follow_up_date ?? '');
      setNotes(existingLead.notes ?? '');
    }
  }, [isEdit, existingLead]);

  const isPending = createLead.isPending || updateLead.isPending;

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (sameAsPhone) setWhatsapp(val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Lead name is required.');
      return;
    }
    setError('');
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      whatsapp_number: (sameAsPhone ? phone : whatsapp).trim(),
      social_media: socialMedia.trim(),
      product_id: productId,
      product_name: productName.trim(),
      estimated_amount: Number(estimatedAmount) || 0,
      source,
      status,
      follow_up_date: followUpDate || null,
      notes: notes.trim(),
    };

    try {
      if (isEdit && existingLead) {
        await updateLead.mutateAsync({ id: existingLead.id, input: payload });
        navigate(`/leads/${existingLead.id}`);
      } else {
        const newId = await createLead.mutateAsync(payload);
        navigate(`/leads/${newId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save lead');
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="border-y border-slate-200 bg-white sm:border dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
              <UserPlus className="h-4 w-4" />
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {existingLead ? `Edit Lead · ${existingLead.lead_code}` : 'New Lead'}
            </h2>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-5">
          {error && (
            <div className="border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Row 1: Contact Details (4 columns on large screens) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Prospect Name <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Priya Sharma"
                autoFocus
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                Phone Number
              </label>
              <Input
                type="tel"
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="e.g. 9876543210"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-1">
                <label className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  WhatsApp
                </label>
                <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={sameAsPhone}
                    onChange={(e) => {
                      setSameAsPhone(e.target.checked);
                      if (e.target.checked) setWhatsapp(phone);
                    }}
                    className="h-3.5 w-3.5 cursor-pointer border-slate-300 text-teal-700 focus:ring-teal-700"
                  />
                  Same as phone
                </label>
              </div>
              <Input
                type="tel"
                value={sameAsPhone ? phone : whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                disabled={sameAsPhone}
                placeholder="e.g. 9876543210"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <AtSign className="h-3.5 w-3.5 text-slate-400" />
                Social Media <span className="text-slate-400">(optional)</span>
              </label>
              <Input
                type="text"
                value={socialMedia}
                onChange={(e) => setSocialMedia(e.target.value)}
                placeholder="@handle or link"
              />
            </div>
          </div>

          {/* Row 2: Product, Est. Amount, Source, Status, Follow-Up Date (5 columns on large screens) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Product of Interest
              </label>
              <PaginatedSelect<Product>
                items={products}
                value={productId ?? ''}
                clearable
                onChange={(p) => {
                  if (p) {
                    setProductId(p.id);
                    setProductName(p.name);
                    if (!estimatedAmount && p.default_price > 0) {
                      setEstimatedAmount(String(p.default_price));
                    }
                  } else {
                    setProductId(null);
                    setProductName('');
                  }
                }}
                getOptionValue={(p) => p.id}
                getOptionLabel={(p) => p.name}
                renderOption={(p) => (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {p.name}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                      {formatCurrency(p.default_price)}
                    </span>
                  </div>
                )}
                placeholder="Select product..."
                searchPlaceholder="Search product..."
                serverSide={{
                  search: productSearch,
                  onSearchChange: setProductSearch,
                  onOpenChange: setProductOpen,
                  hasMore: productsQuery.hasNextPage,
                  isLoading: productsQuery.isLoading,
                  isFetchingMore: productsQuery.isFetchingNextPage,
                  onLoadMore: () => productsQuery.fetchNextPage(),
                  selectedItemFallback: selectedProductFallback,
                }}
                onAddNew={() => setShowProductModal(true)}
                addNewLabel="Add New Product"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Estimated Amount (₹)
              </label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={estimatedAmount}
                onChange={(e) => setEstimatedAmount(e.target.value)}
                placeholder="0"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Lead Source
              </label>
              <PaginatedSelect<{ id: LeadSource; label: string }>
                items={SOURCE_OPTIONS}
                value={source}
                onChange={(s) => setSource(s ? s.id : 'Walk-in')}
                getOptionValue={(s) => s.id}
                getOptionLabel={(s) => s.label}
                searchable={false}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Status
              </label>
              <PaginatedSelect<{ id: LeadStatus; label: string }>
                items={STATUS_OPTIONS}
                value={status}
                onChange={(s) => setStatus(s ? s.id : 'New')}
                getOptionValue={(s) => s.id}
                getOptionLabel={(s) => s.label}
                searchable={false}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Follow-Up Date
              </label>
              <Input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Inquiry Notes
            </label>
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Requirements, colors, delivery expectations..."
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button variant="secondary" onClick={() => navigate('/leads')}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isPending}>
              {isPending ? 'Saving...' : isEdit ? 'Save Lead' : 'Create Lead'}
            </Button>
          </div>
        </form>
      </div>

      <ProductModal
        open={showProductModal}
        onClose={() => setShowProductModal(false)}
        onCreated={(created) => {
          setProductId(created.id);
          setProductName(created.name);
          if (created.default_price > 0) {
            setEstimatedAmount(String(created.default_price));
          }
        }}
      />
    </div>
  );
}
