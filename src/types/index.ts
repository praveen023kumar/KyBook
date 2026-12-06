export type StatusColor = 'amber' | 'emerald' | 'blue' | 'rose' | 'slate' | 'purple';

export interface Customer {
  id: number;
  name: string;
  phone: string;
  whatsapp_number: string;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  order_count?: number;
  total_billed?: number;
  total_paid?: number;
  balance_due?: number;
}

export interface CustomerInput {
  name: string;
  phone: string;
  whatsapp_number: string;
  notes?: string;
}

export interface Product {
  id: number;
  name: string;
  default_price: number;
  unit: string;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ProductInput {
  name: string;
  default_price: number;
  unit?: string;
  notes?: string;
}

export interface OrderStatusMaster {
  id: number;
  name: string;
  color: StatusColor;
  sort_order: number;
  is_default: number;
  is_completed: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface OrderStatusInput {
  name: string;
  color: StatusColor;
  sort_order?: number;
  is_default?: boolean;
  is_completed?: boolean;
}

export type PaymentMode = 'Cash' | 'UPI' | 'Card' | 'Bank';

export interface OrderPayment {
  id: number;
  order_id: number;
  amount: number;
  payment_date: string;
  payment_mode: PaymentMode;
  note: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface OrderPaymentInput {
  order_id: number;
  amount: number;
  payment_date: string;
  payment_mode: PaymentMode;
  note?: string;
}

export interface OrderLog {
  id: number;
  order_id: number;
  action: string;
  changes: string;
  created_at: string;
  deleted_at: string | null;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface OrderItemInput {
  product_id: number | null;
  product_name: string;
  quantity: number;
  unit_price: number;
}

export interface Order {
  id: number;
  order_code: string;
  booking_date: string;
  delivery_date: string | null;
  customer_id: number;
  customer_name: string;
  customer_phone: string;
  customer_whatsapp: string;
  customer_notes?: string;
  product_name: string;
  quantity: number;
  items: OrderItem[];
  order_amount: number;
  paid_amount: number;
  balance_amount: number;
  status_id: number;
  status_name: string;
  status_color: StatusColor;
  status_is_completed: number;
  notes: string;
  reference_image?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface OrderInput {
  booking_date: string;
  delivery_date?: string | null;
  customer_id: number;
  items: OrderItemInput[];
  order_amount: number;
  status_id: number;
  notes?: string;
  reference_image?: string | null;
  initial_payment?: {
    amount: number;
    payment_mode: PaymentMode;
    note?: string;
  };
}

export interface OrderStats {
  total_orders: number;
  open_orders: number;
  pending_orders: number;
  total_billed: number;
  total_paid: number;
  total_balance: number;
}

export type DateFormatOption =
  | 'DD MMM YYYY'
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY'
  | 'YYYY-MM-DD';

export interface AppSettings {
  id: number;
  owner_name: string;
  company_name: string;
  address: string;
  mobile: string;
  invoice_prefix: string;
  currency_symbol: string;
  date_format: DateFormatOption;
  pin_hash: string;
  idle_timeout_minutes: number;
  created_at: string;
  updated_at: string;
}

export interface AppSettingsInput {
  owner_name: string;
  company_name: string;
  address: string;
  mobile: string;
  invoice_prefix: string;
  currency_symbol?: string;
  date_format?: DateFormatOption;
  pin_hash: string;
  idle_timeout_minutes: number;
}

export type LeadSource = 'Walk-in' | 'WhatsApp' | 'Phone' | 'Instagram' | 'Referral' | 'Other';
export type LeadStatus = 'New' | 'Contacted' | 'Follow-Up' | 'Converted' | 'Lost';

export interface Lead {
  id: number;
  lead_code: string;
  name: string;
  phone: string;
  whatsapp_number: string;
  social_media: string;
  product_id: number | null;
  product_name: string;
  estimated_amount: number;
  source: LeadSource;
  status: LeadStatus;
  follow_up_date: string | null;
  notes: string;
  converted_order_id: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LeadInput {
  name: string;
  phone: string;
  whatsapp_number: string;
  social_media?: string;
  product_id: number | null;
  product_name: string;
  estimated_amount: number;
  source: LeadSource;
  status: LeadStatus;
  follow_up_date?: string | null;
  notes?: string;
}

export interface LeadLog {
  id: number;
  lead_id: number;
  action: string;
  changes: string;
  created_at: string;
  deleted_at: string | null;
}
