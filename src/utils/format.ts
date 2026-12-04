import type { DateFormatOption, Order, StatusColor } from '../types';
import { saveFileToDevice } from './fileDownload';

export const CURRENCY_SYMBOL_OPTIONS = [
  { value: '₹', label: '₹ (INR)' },
  { value: '$', label: '$ (USD)' },
  { value: '€', label: '€ (EUR)' },
  { value: '£', label: '£ (GBP)' },
  { value: 'AED ', label: 'AED' },
  { value: 'SAR ', label: 'SAR' },
  { value: 'RM ', label: 'RM (MYR)' },
  { value: 'S$', label: 'S$ (SGD)' },
];

export const DATE_FORMAT_OPTIONS: Array<{ value: DateFormatOption; label: string }> = [
  { value: 'DD MMM YYYY', label: 'DD MMM YYYY (04 Dec 2026)' },
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY (04/12/2026)' },
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY (12/04/2026)' },
  { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (2026-12-04)' },
];

let activeCurrencySymbol = '₹';
let activeDateFormat: DateFormatOption = 'DD MMM YYYY';

export function setAppFormatConfig(config: {
  currencySymbol?: string;
  dateFormat?: DateFormatOption;
}): void {
  if (config.currencySymbol && config.currencySymbol.trim()) {
    activeCurrencySymbol = config.currencySymbol;
  }
  if (config.dateFormat) {
    activeDateFormat = config.dateFormat;
  }
}

export function getActiveCurrencySymbol(): string {
  return activeCurrencySymbol;
}

export function getActiveDateFormat(): DateFormatOption {
  return activeDateFormat;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatCurrency(amount: number, symbol?: string): string {
  const num = Number(amount) || 0;
  const sym = symbol ?? activeCurrencySymbol;
  return `${sym}${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(
  isoDate: string | null | undefined,
  format?: DateFormatOption
): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  const fmt = format ?? activeDateFormat;

  if (fmt === 'DD/MM/YYYY') return `${d}/${m}/${y}`;
  if (fmt === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  if (fmt === 'YYYY-MM-DD') return `${y}-${m}-${d}`;

  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const STATUS_BADGE_CLASSES: Record<StatusColor, string> = {
  amber:
    'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30',
  emerald:
    'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30',
  blue:
    'bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-500/30',
  rose:
    'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-500/30',
  slate:
    'bg-slate-100 text-slate-700 ring-slate-600/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-500/30',
  purple:
    'bg-purple-50 text-purple-700 ring-purple-600/20 dark:bg-purple-950/60 dark:text-purple-300 dark:ring-purple-500/30',
};

export const STATUS_DOT_CLASSES: Record<StatusColor, string> = {
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  blue: 'bg-blue-500',
  rose: 'bg-rose-500',
  slate: 'bg-slate-500',
  purple: 'bg-purple-500',
};

export function cleanPhoneForWhatsApp(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function exportOrdersToCsv(orders: Order[]): void {
  const headers = [
    'Order Code',
    'Booking Date',
    'Delivery Date',
    'Customer',
    'Phone',
    'WhatsApp',
    'Products',
    'Total Qty',
    'Order Amount',
    'Paid Amount',
    'Balance Due',
    'Status',
    'Notes',
  ];

  const escapeCell = (val: unknown) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = orders.map((o) => {
    const productsSummary =
      o.items && o.items.length > 0
        ? o.items.map((i) => `${i.product_name} (x${i.quantity})`).join('; ')
        : o.product_name;
    return [
      o.order_code,
      o.booking_date,
      o.delivery_date ?? '',
      o.customer_name,
      o.customer_phone,
      o.customer_whatsapp,
      productsSummary,
      o.quantity,
      o.order_amount,
      o.paid_amount,
      o.balance_amount,
      o.status_name,
      o.notes,
    ]
      .map(escapeCell)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  void saveFileToDevice(csv, `kybook-orders-${todayIsoDate()}.csv`, 'text/csv;charset=utf-8;');
}
