import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, ImagePlus, Package, Plus, Trash2, X } from 'lucide-react';
import {
  useCreateOrder,
  useCustomerById,
  useInfiniteCustomers,
  useInfiniteProducts,
  useOrderById,
  useStatuses,
  useUpdateOrder,
} from '../hooks/useKyBookQueries';
import type {
  Customer,
  OrderItemInput,
  OrderStatusMaster,
  PaymentMode,
  Product,
} from '../types';
import { formatCurrency, STATUS_DOT_CLASSES, todayIsoDate } from '../utils/format';
import {
  compressImageToBase64,
  downloadBase64Image,
  estimateBase64Kb,
} from '../utils/imageCompress';
import { CustomerModal } from './CustomerModal';
import { ProductModal } from './ProductModal';
import { Button } from './ui/Button';
import { Input, Textarea } from './ui/Field';
import { PaginatedSelect } from './ui/PaginatedSelect';

const PAYMENT_MODE_OPTIONS: Array<{ id: PaymentMode; label: string }> = [
  { id: 'Cash', label: 'Cash' },
  { id: 'UPI', label: 'UPI' },
  { id: 'Card', label: 'Card' },
  { id: 'Bank', label: 'Bank' },
];

interface OrderItemDraft {
  product_id: number | null;
  product_name: string;
  quantity: string;
  unit_price: string;
}

const emptyItem = (): OrderItemDraft => ({
  product_id: null,
  product_name: '',
  quantity: '1',
  unit_price: '',
});

function parseDraftQuantity(value: string): number {
  if (value.trim() === '') return 1;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 1;
}

function parseDraftPrice(value: string): number {
  if (value.trim() === '') return 0;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function normalizeNumericDraft(value: string): string {
  return value.replace(/^0+(?=\d)/, '');
}

export function OrderFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const orderId = id ? Number(id) : null;
  const { data: existingOrder = null, isLoading: orderLoading } = useOrderById(orderId);
  const { data: statuses = [] } = useStatuses();
  const createOrder = useCreateOrder();
  const updateOrder = useUpdateOrder();

  const [customerId, setCustomerId] = useState<number | ''>('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerOpen, setCustomerOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [productOpen, setProductOpen] = useState(false);

  const customersQuery = useInfiniteCustomers(customerSearch, 20, customerOpen);
  const customers = useMemo(
    () => customersQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [customersQuery.data]
  );
  const { data: selectedCustomerFallback = null } = useCustomerById(
    typeof customerId === 'number' ? customerId : null
  );

  const productsQuery = useInfiniteProducts(productSearch, 20, productOpen);
  const products = useMemo(
    () => productsQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [productsQuery.data]
  );
  const [showQuickCustomerModal, setShowQuickCustomerModal] = useState(false);
  const [showQuickProductModal, setShowQuickProductModal] = useState(false);
  const [quickProductTargetIdx, setQuickProductTargetIdx] = useState<number | null>(null);

  const [bookingDate, setBookingDate] = useState(todayIsoDate());
  const [deliveryDate, setDeliveryDate] = useState('');
  const [items, setItems] = useState<OrderItemDraft[]>([emptyItem()]);
  const [statusId, setStatusId] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [initialPaid, setInitialPaid] = useState('');
  const [initialMode, setInitialMode] = useState<PaymentMode>('Cash');
  const [error, setError] = useState('');

  const defaultStatusId = useMemo(() => {
    const def = statuses.find((s) => s.is_default === 1) ?? statuses[0];
    return def?.id ?? '';
  }, [statuses]);

  useEffect(() => {
    if (isEdit && existingOrder) {
      setCustomerId(existingOrder.customer_id);
      setBookingDate(existingOrder.booking_date);
      setDeliveryDate(existingOrder.delivery_date ?? '');
      if (existingOrder.items && existingOrder.items.length > 0) {
        setItems(
          existingOrder.items.map((i) => ({
            product_id: i.product_id,
            product_name: i.product_name,
            quantity: String(i.quantity),
            unit_price: String(i.unit_price),
          }))
        );
      } else {
        setItems([
          {
            product_id: null,
            product_name: existingOrder.product_name,
            quantity: String(existingOrder.quantity || 1),
            unit_price: String(
              existingOrder.quantity > 0
                ? existingOrder.order_amount / existingOrder.quantity
                : existingOrder.order_amount
            ),
          },
        ]);
      }
      setStatusId(existingOrder.status_id);
      setNotes(existingOrder.notes ?? '');
      setReferenceImage(existingOrder.reference_image ?? null);
      setReferenceFile(null);
    } else if (!isEdit) {
      setStatusId((prev) => prev || defaultStatusId);
    }
  }, [isEdit, existingOrder, defaultStatusId]);

  const computedTotal = useMemo(
    () =>
      items.reduce(
        (sum, item) =>
          sum + parseDraftQuantity(item.quantity) * parseDraftPrice(item.unit_price),
        0
      ),
    [items]
  );

  const isPending = createOrder.isPending || updateOrder.isPending;

  const updateItem = (idx: number, patch: Partial<OrderItemDraft>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleImageSelect = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Only image files (JPG, PNG, WebP, etc.) are allowed for reference.');
      return;
    }
    setError('');
    setReferenceFile(file);
    setIsCompressing(true);
    try {
      const compressed = await compressImageToBase64(file);
      setReferenceImage(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) {
      setError('Please select or add a customer.');
      return;
    }
    const validItems = items.filter((i) => i.product_name.trim().length > 0);
    if (validItems.length === 0) {
      setError('Please select at least one product.');
      return;
    }
    const resolvedStatusId = Number(statusId || defaultStatusId);
    if (!resolvedStatusId) {
      setError('Please select a status.');
      return;
    }

    let finalReferenceImage = referenceImage;
    if (referenceFile && !finalReferenceImage) {
      finalReferenceImage = await compressImageToBase64(referenceFile);
    }

    const resolvedItems: OrderItemInput[] = validItems.map((i) => ({
      product_id: i.product_id,
      product_name: i.product_name,
      quantity: parseDraftQuantity(i.quantity),
      unit_price: parseDraftPrice(i.unit_price),
    }));

    const basePayload = {
      booking_date: bookingDate || todayIsoDate(),
      delivery_date: deliveryDate || null,
      customer_id: Number(customerId),
      items: resolvedItems,
      order_amount: computedTotal,
      status_id: resolvedStatusId,
      notes: notes.trim(),
      reference_image: finalReferenceImage || null,
    };

    try {
      if (isEdit && existingOrder) {
        await updateOrder.mutateAsync({ id: existingOrder.id, input: basePayload });
      } else {
        const initAmt = Number(initialPaid);
        await createOrder.mutateAsync({
          ...basePayload,
          initial_payment:
            initAmt > 0
              ? {
                  amount: initAmt,
                  payment_mode: initialMode,
                  note: 'Initial payment',
                }
              : undefined,
        });
      }
      navigate('/orders');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save order');
    }
  };

  if (isEdit && !orderLoading && !existingOrder) {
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

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="border-y border-slate-200 bg-white sm:border dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
              <Package className="h-4 w-4" />
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {existingOrder ? `Edit Order · ${existingOrder.order_code}` : 'New Order'}
            </h2>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-4 sm:p-5">
          {error && (
            <div className="border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Row 1: Customer, Dates, Status in one row on large screens */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Customer <span className="text-rose-500">*</span>
              </label>
              <PaginatedSelect<Customer>
                items={customers}
                value={customerId}
                onChange={(c) => setCustomerId(c ? c.id : '')}
                getOptionValue={(c) => c.id}
                getOptionLabel={(c) =>
                  c.phone ? `${c.name} (${c.phone})` : c.name
                }
                filterOption={(c, q) =>
                  c.name.toLowerCase().includes(q) ||
                  c.phone.toLowerCase().includes(q) ||
                  c.whatsapp_number.toLowerCase().includes(q)
                }
                serverSide={{
                  search: customerSearch,
                  onSearchChange: setCustomerSearch,
                  onOpenChange: setCustomerOpen,
                  hasMore: customersQuery.hasNextPage,
                  isLoading: customersQuery.isLoading,
                  isFetchingMore: customersQuery.isFetchingNextPage,
                  onLoadMore: () => customersQuery.fetchNextPage(),
                  selectedItemFallback: selectedCustomerFallback,
                }}
                renderOption={(c) => (
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {c.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {c.phone || 'No phone'}
                        {c.whatsapp_number && c.whatsapp_number !== c.phone
                          ? ` · WA: ${c.whatsapp_number}`
                          : ''}
                      </div>
                    </div>
                    {Number(c.order_count ?? 0) > 0 && (
                      <span className="bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {c.order_count} orders
                      </span>
                    )}
                  </div>
                )}
                placeholder="Select customer..."
                searchPlaceholder="Search customer by name or phone..."
                onAddNew={() => setShowQuickCustomerModal(true)}
                addNewLabel="Add New Customer"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Booking Date
              </label>
              <Input
                type="date"
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Delivery Date
              </label>
              <Input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Status
              </label>
              <PaginatedSelect<OrderStatusMaster>
                items={statuses}
                value={statusId}
                onChange={(s) => setStatusId(s ? s.id : '')}
                getOptionValue={(s) => s.id}
                getOptionLabel={(s) => s.name}
                searchable={false}
                renderOption={(s) => (
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                    <span className={`h-2 w-2 ${STATUS_DOT_CLASSES[s.color]}`} />
                    {s.name}
                  </span>
                )}
                placeholder="Select status..."
              />
            </div>
          </div>

          {/* Multiple Products Section */}
          <div className="border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Order Products <span className="text-rose-500">*</span>
              </span>
              <Button
                variant="primary"
                size="xs"
                onClick={() => setItems((prev) => [...prev, emptyItem()])}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </Button>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => {
                const lineTotal =
                  parseDraftQuantity(item.quantity) * parseDraftPrice(item.unit_price);

                return (
                  <div
                    key={idx}
                    className="grid grid-cols-12 items-end gap-2.5 border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="col-span-12 lg:col-span-6">
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Product <span className="text-rose-500">*</span>
                      </label>
                      <PaginatedSelect<Product>
                        items={products}
                        value={item.product_id ?? ''}
                        onChange={(p) => {
                          if (p) {
                            updateItem(idx, {
                              product_id: p.id,
                              product_name: p.name,
                              unit_price: String(p.default_price),
                            });
                          } else {
                            updateItem(idx, {
                              product_id: null,
                              product_name: '',
                              unit_price: '',
                            });
                          }
                        }}
                        getOptionValue={(p) => p.id}
                        getOptionLabel={(p) => p.name}
                        filterOption={(p, q) =>
                          p.name.toLowerCase().includes(q) ||
                          p.unit.toLowerCase().includes(q)
                        }
                        serverSide={{
                          search: productSearch,
                          onSearchChange: setProductSearch,
                          onOpenChange: setProductOpen,
                          hasMore: productsQuery.hasNextPage,
                          isLoading: productsQuery.isLoading,
                          isFetchingMore: productsQuery.isFetchingNextPage,
                          onLoadMore: () => productsQuery.fetchNextPage(),
                          selectedItemFallback:
                            item.product_id && item.product_name
                              ? {
                                  id: item.product_id,
                                  name: item.product_name,
                                  default_price: parseDraftPrice(item.unit_price),
                                  unit: 'pcs',
                                  notes: '',
                                  created_at: '',
                                  updated_at: '',
                                  deleted_at: null,
                                }
                              : null,
                        }}
                        renderOption={(p) => (
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {p.name}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                Unit: {p.unit || 'pcs'}
                              </div>
                            </div>
                            <span className="text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                              {formatCurrency(p.default_price)}
                            </span>
                          </div>
                        )}
                        placeholder="Select product..."
                        searchPlaceholder="Search product by name or unit..."
                        onAddNew={() => {
                          setQuickProductTargetIdx(idx);
                          setShowQuickProductModal(true);
                        }}
                        addNewLabel="Add New Product"
                      />
                    </div>

                    <div className="col-span-4 sm:col-span-3 lg:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Qty
                      </label>
                      <Input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="1"
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(idx, {
                            quantity: normalizeNumericDraft(e.target.value),
                          })
                        }
                      />
                    </div>

                    <div className="col-span-5 sm:col-span-5 lg:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Unit Price (₹)
                      </label>
                      <Input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="0"
                        value={item.unit_price}
                        onChange={(e) =>
                          updateItem(idx, {
                            unit_price: normalizeNumericDraft(e.target.value),
                          })
                        }
                      />
                    </div>

                    <div className="col-span-3 flex items-center justify-end gap-2 sm:col-span-4 lg:col-span-2">
                      <div className="text-right">
                        <div className="text-[11px] text-slate-400">Total</div>
                        <div className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatCurrency(lineTotal)}
                        </div>
                      </div>
                      {items.length > 1 && (
                        <Button
                          variant="danger-ghost"
                          size="icon"
                          onClick={() =>
                            setItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          title="Remove item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-end text-sm font-semibold text-slate-900 dark:text-slate-100">
              Order Total:
              <span className="ml-2 tabular-nums text-teal-700 dark:text-teal-400">
                {formatCurrency(computedTotal)}
              </span>
            </div>
          </div>

          {/* Initial Advance Payment & Notes side-by-side on large screens */}
          <div className={`grid grid-cols-1 gap-4 ${!isEdit ? 'lg:grid-cols-2' : ''}`}>
            {!isEdit && (
              <div className="border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Initial / Advance Payment (optional)
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Paid Amount (₹)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={initialPaid}
                      onChange={(e) => setInitialPaid(e.target.value)}
                      placeholder="0"
                      className="py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Payment Mode
                    </label>
                    <PaginatedSelect<{ id: PaymentMode; label: string }>
                      items={PAYMENT_MODE_OPTIONS}
                      value={initialMode}
                      onChange={(m) => setInitialMode(m ? m.id : 'Cash')}
                      getOptionValue={(m) => m.id}
                      getOptionLabel={(m) => m.label}
                      searchable={false}
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Order Notes
              </label>
              <Textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any custom instructions, size, color..."
              />
            </div>
          </div>

          {/* Reference Image Upload (Image Only, Compressed Base64) */}
          <div className="border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Reference Image (optional)
              </span>
              {referenceImage && (
                <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-teal-700 dark:text-teal-400">
                  ~{estimateBase64Kb(referenceImage)} KB
                </span>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                handleImageSelect(e.target.files?.[0]);
                e.target.value = '';
              }}
              className="hidden"
            />

            {referenceImage ? (
              <div className="flex flex-col gap-3 border border-slate-200 bg-white p-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <img
                    src={referenceImage}
                    alt="Order reference"
                    className="h-16 w-16 shrink-0 border border-slate-200 object-cover sm:h-20 sm:w-20 dark:border-slate-700"
                  />
                  <div className="min-w-0 flex-1 text-xs text-slate-600 dark:text-slate-400">
                    <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                      {referenceFile?.name || 'Reference Image'}
                    </div>
                    <div className="mt-0.5 text-[11px]">
                      Ready to store (~{estimateBase64Kb(referenceImage)} KB)
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() =>
                      downloadBase64Image(
                        referenceImage,
                        existingOrder?.order_code || 'order'
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Replace
                  </Button>
                  <Button
                    type="button"
                    variant="danger-ghost"
                    size="xs"
                    onClick={() => {
                      setReferenceImage(null);
                      setReferenceFile(null);
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={isCompressing}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed border-slate-300 bg-white px-4 py-5 text-center transition hover:border-teal-700 hover:bg-teal-50/30 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-teal-500"
              >
                <ImagePlus className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {isCompressing ? 'Compressing image...' : 'Click to upload reference image'}
                </span>
                <span className="text-[11px] text-slate-400">
                  JPG, PNG, or WebP · automatically compressed before saving
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button variant="secondary" onClick={() => navigate('/orders')}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isPending}>
              {isPending ? 'Saving...' : isEdit ? 'Save Order' : 'Create Order'}
            </Button>
          </div>
        </form>
      </div>

      <CustomerModal
        open={showQuickCustomerModal}
        onClose={() => setShowQuickCustomerModal(false)}
        onCreated={(newId) => setCustomerId(newId)}
      />

      <ProductModal
        open={showQuickProductModal}
        onClose={() => {
          setShowQuickProductModal(false);
          setQuickProductTargetIdx(null);
        }}
        onCreated={(created) => {
          if (quickProductTargetIdx !== null) {
            updateItem(quickProductTargetIdx, {
              product_id: created.id,
              product_name: created.name,
              unit_price: String(created.default_price),
            });
          }
        }}
      />
    </div>
  );
}
