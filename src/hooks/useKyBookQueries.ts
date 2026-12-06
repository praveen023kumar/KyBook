import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { toast } from '../components/ui/Toast';

function notifyMutationError(err: unknown, fallback: string) {
  toast.error(err instanceof Error && err.message ? err.message : fallback);
}
import {
  type CustomerSortBy,
  type LeadSortBy,
  type OrderSortBy,
  addLeadFollowUpNote,
  addOrderPayment,
  convertLeadToOrder,
  createCustomer,
  createLead,
  createOrder,
  createProduct,
  createStatus,
  fetchAppSettings,
  fetchCustomerById,
  fetchCustomers,
  fetchCustomersPage,
  fetchGlobalSearch,
  fetchLeadById,
  fetchLeadLogs,
  fetchLeads,
  fetchLeadsPage,
  fetchOrderById,
  fetchOrderLogs,
  fetchOrderPayments,
  fetchOrders,
  fetchOrdersByCustomerId,
  fetchOrdersByMonth,
  fetchOrdersPage,
  fetchOrderStats,
  fetchProductById,
  fetchProducts,
  fetchProductsPage,
  fetchStatuses,
  reorderStatuses,
  saveAppSettings,
  softDeleteCustomer,
  softDeleteLead,
  softDeleteOrder,
  softDeleteOrderPayment,
  softDeleteProduct,
  softDeleteStatus,
  updateCustomer,
  updateLead,
  updateLeadStatus,
  updateOrder,
  updateOrderStatus,
  updateProduct,
  updateStatus,
} from '../db/queries';
import { dbClient } from '../db/client';
import type {
  AppSettingsInput,
  CustomerInput,
  LeadInput,
  LeadSource,
  LeadStatus,
  OrderInput,
  OrderPaymentInput,
  OrderStatusInput,
  ProductInput,
} from '../types';
import { queryKeys } from './queryKeys';
import { setAppFormatConfig } from '../utils/format';

// ==================== QUERIES (Fetched once, invalidated only on mutation) ====================

export function useCustomers() {
  return useQuery({
    queryKey: queryKeys.customers,
    queryFn: fetchCustomers,
  });
}

export function useCustomersPage(params: {
  page: number;
  pageSize: number;
  search?: string;
  sortBy?: CustomerSortBy;
}) {
  return useQuery({
    queryKey: [...queryKeys.customers, 'page', params] as const,
    queryFn: () => fetchCustomersPage(params),
    placeholderData: keepPreviousData,
  });
}

export function useInfiniteCustomers(search: string, pageSize = 20, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...queryKeys.customers, 'infinite', search, pageSize] as const,
    queryFn: ({ pageParam }) =>
      fetchCustomersPage({ page: pageParam, pageSize, search }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, p) => sum + p.items.length, 0);
      return loaded < lastPage.total ? allPages.length + 1 : undefined;
    },
    enabled,
  });
}

export function useCustomerById(id: number | null) {
  return useQuery({
    queryKey: [...queryKeys.customers, 'detail', id] as const,
    queryFn: () => fetchCustomerById(id!),
    enabled: id !== null && id > 0,
  });
}

export function useProducts() {
  return useQuery({
    queryKey: queryKeys.products,
    queryFn: fetchProducts,
  });
}

export function useProductsPage(params: {
  page: number;
  pageSize: number;
  search?: string;
}) {
  return useQuery({
    queryKey: [...queryKeys.products, 'page', params] as const,
    queryFn: () => fetchProductsPage(params),
    placeholderData: keepPreviousData,
  });
}

export function useInfiniteProducts(search: string, pageSize = 20, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...queryKeys.products, 'infinite', search, pageSize] as const,
    queryFn: ({ pageParam }) =>
      fetchProductsPage({ page: pageParam, pageSize, search }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, p) => sum + p.items.length, 0);
      return loaded < lastPage.total ? allPages.length + 1 : undefined;
    },
    enabled,
  });
}

export function useProductById(id: number | null) {
  return useQuery({
    queryKey: [...queryKeys.products, 'detail', id] as const,
    queryFn: () => fetchProductById(id!),
    enabled: id !== null && id > 0,
  });
}

export function useStatuses() {
  return useQuery({
    queryKey: queryKeys.statuses,
    queryFn: fetchStatuses,
  });
}

export function useOrders() {
  return useQuery({
    queryKey: queryKeys.orders,
    queryFn: fetchOrders,
  });
}

export function useOrdersPage(params: {
  page: number;
  pageSize: number;
  search?: string;
  statusId?: number | 'all';
  paymentFilter?: 'all' | 'paid' | 'partial' | 'unpaid';
  targetDateFrom?: string;
  targetDateTo?: string;
  sortBy?: OrderSortBy;
}) {
  return useQuery({
    queryKey: [...queryKeys.orders, 'page', params] as const,
    queryFn: () => fetchOrdersPage(params),
    placeholderData: keepPreviousData,
  });
}

export function useOrderById(id: number | null) {
  return useQuery({
    queryKey: [...queryKeys.orders, 'detail', id] as const,
    queryFn: () => fetchOrderById(id!),
    enabled: id !== null && id > 0,
  });
}

export function useCustomerOrders(customerId: number | null) {
  return useQuery({
    queryKey: [...queryKeys.orders, 'customer', customerId] as const,
    queryFn: () => fetchOrdersByCustomerId(customerId!),
    enabled: customerId !== null && customerId > 0,
  });
}

export function useOrdersByMonth(monthPrefix: string) {
  return useQuery({
    queryKey: [...queryKeys.orders, 'month', monthPrefix] as const,
    queryFn: () => fetchOrdersByMonth(monthPrefix),
    placeholderData: keepPreviousData,
  });
}

export function useGlobalSearch(search: string, enabled: boolean) {
  return useQuery({
    queryKey: ['global-search', search] as const,
    queryFn: () => fetchGlobalSearch(search),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useOrderStats() {
  return useQuery({
    queryKey: queryKeys.stats,
    queryFn: fetchOrderStats,
  });
}

export function useOrderPayments(orderId: number | null) {
  return useQuery({
    queryKey: queryKeys.payments(orderId ?? -1),
    queryFn: () => fetchOrderPayments(orderId!),
    enabled: orderId !== null && orderId > 0,
  });
}

export function useOrderLogs(orderId: number | null) {
  return useQuery({
    queryKey: queryKeys.orderLogs(orderId ?? -1),
    queryFn: () => fetchOrderLogs(orderId!),
    enabled: orderId !== null && orderId > 0,
  });
}

// ==================== CUSTOMER MUTATIONS (Scoped to customers + orders) ====================

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CustomerInput) => createCustomer(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.customers });
      toast.success('Customer added.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to add customer.'),
  });
}

export function useUpdateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: CustomerInput }) =>
      updateCustomer(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.customers });
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      toast.success('Customer updated.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to update customer.'),
  });
}

export function useSoftDeleteCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => softDeleteCustomer(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.customers });
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      toast.success('Customer deleted.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to delete customer.'),
  });
}

// ==================== PRODUCT MASTER MUTATIONS (Scoped to products) ====================

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ProductInput) => createProduct(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.products });
      toast.success('Product added.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to add product.'),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ProductInput }) =>
      updateProduct(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.products });
      toast.success('Product updated.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to update product.'),
  });
}

export function useSoftDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => softDeleteProduct(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.products });
      toast.success('Product deleted.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to delete product.'),
  });
}

// ==================== STATUS MASTER MUTATIONS ====================

export function useCreateStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: OrderStatusInput) => createStatus(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.statuses });
      toast.success('Status added.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to add status.'),
  });
}

export function useUpdateStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: OrderStatusInput }) =>
      updateStatus(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.statuses });
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      qc.invalidateQueries({ queryKey: queryKeys.stats });
      toast.success('Status updated.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to update status.'),
  });
}

export function useReorderStatuses() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderedIds: number[]) => reorderStatuses(orderedIds),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.statuses });
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      toast.success('Status order updated.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to reorder statuses.'),
  });
}

export function useSoftDeleteStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => softDeleteStatus(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.statuses });
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      qc.invalidateQueries({ queryKey: queryKeys.stats });
      toast.success('Status deleted.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to delete status.'),
  });
}

// ==================== ORDER MUTATIONS ====================

export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: OrderInput) => createOrder(input),
    onSuccess: (newId) => {
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      qc.invalidateQueries({ queryKey: queryKeys.stats });
      qc.invalidateQueries({ queryKey: queryKeys.customers });
      qc.invalidateQueries({ queryKey: queryKeys.orderLogs(newId) });
      toast.success('Order created.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to create order.'),
  });
}

export function useUpdateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: number;
      input: Omit<OrderInput, 'initial_payment'>;
    }) => updateOrder(id, input),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      qc.invalidateQueries({ queryKey: queryKeys.stats });
      qc.invalidateQueries({ queryKey: queryKeys.customers });
      qc.invalidateQueries({ queryKey: queryKeys.orderLogs(variables.id) });
      toast.success('Order updated.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to update order.'),
  });
}

export function useUpdateOrderStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, statusId }: { id: number; statusId: number }) =>
      updateOrderStatus(id, statusId),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      qc.invalidateQueries({ queryKey: queryKeys.stats });
      qc.invalidateQueries({ queryKey: queryKeys.orderLogs(variables.id) });
      toast.success('Order status updated.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to update order status.'),
  });
}

export function useSoftDeleteOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => softDeleteOrder(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      qc.invalidateQueries({ queryKey: queryKeys.stats });
      qc.invalidateQueries({ queryKey: queryKeys.customers });
      qc.invalidateQueries({ queryKey: queryKeys.payments(id) });
      toast.success('Order deleted.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to delete order.'),
  });
}

// ==================== PAYMENT MUTATIONS ====================

export function useAddOrderPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: OrderPaymentInput) => addOrderPayment(input),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.payments(variables.order_id) });
      qc.invalidateQueries({ queryKey: queryKeys.orderLogs(variables.order_id) });
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      qc.invalidateQueries({ queryKey: queryKeys.stats });
      qc.invalidateQueries({ queryKey: queryKeys.customers });
      toast.success('Payment recorded.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to record payment.'),
  });
}

export function useSoftDeleteOrderPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ paymentId }: { paymentId: number; orderId: number }) =>
      softDeleteOrderPayment(paymentId),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.payments(variables.orderId) });
      qc.invalidateQueries({ queryKey: queryKeys.orderLogs(variables.orderId) });
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      qc.invalidateQueries({ queryKey: queryKeys.stats });
      qc.invalidateQueries({ queryKey: queryKeys.customers });
      toast.success('Payment removed.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to remove payment.'),
  });
}

// ==================== APP SETTINGS ====================

export function useAppSettings(enabled = true) {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: fetchAppSettings,
    enabled,
  });
}

export function useSaveAppSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AppSettingsInput) => saveAppSettings(input),
    onSuccess: (_data, input) => {
      setAppFormatConfig({
        currencySymbol: input.currency_symbol,
        dateFormat: input.date_format,
      });
      qc.invalidateQueries({ queryKey: queryKeys.settings });
      toast.success('Settings saved.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to save settings.'),
  });
}

// ==================== LEADS ====================

export function useLeads() {
  return useQuery({
    queryKey: queryKeys.leads,
    queryFn: fetchLeads,
  });
}

export function useLeadsPage(params: {
  page: number;
  pageSize: number;
  search?: string;
  statusFilter?: LeadStatus | 'all';
  sourceFilter?: LeadSource | 'all';
  followUpMaxDate?: string;
  sortBy?: LeadSortBy;
}) {
  return useQuery({
    queryKey: [...queryKeys.leads, 'page', params] as const,
    queryFn: () => fetchLeadsPage(params),
    placeholderData: keepPreviousData,
  });
}

export function useLeadById(id: number | null) {
  return useQuery({
    queryKey: [...queryKeys.leads, 'detail', id] as const,
    queryFn: () => fetchLeadById(id!),
    enabled: id !== null && id > 0,
  });
}

export function useLeadLogs(leadId: number | null) {
  return useQuery({
    queryKey: queryKeys.leadLogs(leadId ?? -1),
    queryFn: () => fetchLeadLogs(leadId!),
    enabled: leadId !== null && leadId > 0,
  });
}

export function useCreateLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LeadInput) => createLead(input),
    onSuccess: (newId) => {
      qc.invalidateQueries({ queryKey: queryKeys.leads });
      qc.invalidateQueries({ queryKey: queryKeys.leadLogs(newId) });
      toast.success('Lead created.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to create lead.'),
  });
}

export function useUpdateLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: LeadInput }) =>
      updateLead(id, input),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.leads });
      qc.invalidateQueries({ queryKey: queryKeys.leadLogs(variables.id) });
      toast.success('Lead updated.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to update lead.'),
  });
}

export function useUpdateLeadStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: LeadStatus }) =>
      updateLeadStatus(id, status),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.leads });
      qc.invalidateQueries({ queryKey: queryKeys.leadLogs(variables.id) });
      toast.success('Lead status updated.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to update lead status.'),
  });
}

export function useAddLeadFollowUpNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      leadId,
      note,
      nextFollowUpDate,
    }: {
      leadId: number;
      note: string;
      nextFollowUpDate?: string | null;
    }) => addLeadFollowUpNote(leadId, note, nextFollowUpDate),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.leadLogs(variables.leadId) });
      qc.invalidateQueries({ queryKey: queryKeys.leads });
      toast.success('Follow-up note added.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to add follow-up note.'),
  });
}

export function useSoftDeleteLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => softDeleteLead(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.leads });
      qc.invalidateQueries({ queryKey: queryKeys.leadLogs(id) });
      toast.success('Lead deleted.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to delete lead.'),
  });
}

export function useConvertLeadToOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (leadId: number) => convertLeadToOrder(leadId),
    onSuccess: (res, leadId) => {
      qc.invalidateQueries({ queryKey: queryKeys.leads });
      qc.invalidateQueries({ queryKey: queryKeys.leadLogs(leadId) });
      qc.invalidateQueries({ queryKey: queryKeys.customers });
      qc.invalidateQueries({ queryKey: queryKeys.orders });
      qc.invalidateQueries({ queryKey: queryKeys.stats });
      qc.invalidateQueries({ queryKey: queryKeys.orderLogs(res.orderId) });
      toast.success('Lead converted to order.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to convert lead.'),
  });
}

// ==================== BACKUP / RESTORE ====================

export function useImportDb() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bytes: Uint8Array) => dbClient.importDb(bytes),
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success('Backup data restored.');
    },
    onError: (err) => notifyMutationError(err, 'Failed to restore backup.'),
  });
}
