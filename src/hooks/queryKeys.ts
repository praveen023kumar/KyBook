export const queryKeys = {
  customers: ['customers'] as const,
  products: ['products'] as const,
  statuses: ['statuses'] as const,
  orders: ['orders'] as const,
  stats: ['stats'] as const,
  settings: ['settings'] as const,
  payments: (orderId: number) => ['payments', orderId] as const,
  orderLogs: (orderId: number) => ['order-logs', orderId] as const,
  leads: ['leads'] as const,
  leadLogs: (leadId: number) => ['lead-logs', leadId] as const,
};
