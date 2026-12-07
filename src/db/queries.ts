import { dbClient } from '../db/client';
import type {
  AppSettings,
  AppSettingsInput,
  Customer,
  CustomerInput,
  Lead,
  LeadInput,
  LeadLog,
  LeadSource,
  LeadStatus,
  Order,
  OrderInput,
  OrderItem,
  OrderLog,
  OrderPayment,
  OrderPaymentInput,
  OrderStats,
  OrderStatusInput,
  OrderStatusMaster,
  Product,
  ProductInput,
} from '../types';

const nowIso = () => new Date().toISOString();

// ==================== CUSTOMERS ====================

export async function fetchCustomers(): Promise<Customer[]> {
  return dbClient.query<Customer>(`
    SELECT
      c.*,
      COUNT(DISTINCT o.id) AS order_count,
      COALESCE(SUM(o.order_amount), 0) AS total_billed,
      COALESCE((
        SELECT SUM(p.amount)
        FROM order_payments p
        INNER JOIN orders o2 ON o2.id = p.order_id
        WHERE o2.customer_id = c.id
          AND o2.deleted_at IS NULL
          AND p.deleted_at IS NULL
      ), 0) AS total_paid,
      COALESCE(SUM(o.order_amount), 0) - COALESCE((
        SELECT SUM(p.amount)
        FROM order_payments p
        INNER JOIN orders o2 ON o2.id = p.order_id
        WHERE o2.customer_id = c.id
          AND o2.deleted_at IS NULL
          AND p.deleted_at IS NULL
      ), 0) AS balance_due
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.id AND o.deleted_at IS NULL
    WHERE c.deleted_at IS NULL
    GROUP BY c.id
    ORDER BY c.name COLLATE NOCASE ASC
  `);
}

export async function createCustomer(input: CustomerInput): Promise<number> {
  const ts = nowIso();
  const res = await dbClient.execute(
    `INSERT INTO customers (name, phone, whatsapp_number, notes, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL)`,
    [
      input.name.trim(),
      input.phone.trim(),
      input.whatsapp_number.trim(),
      (input.notes ?? '').trim(),
      ts,
      ts,
    ]
  );
  return res.lastInsertRowId;
}

export async function updateCustomer(id: number, input: CustomerInput): Promise<void> {
  const ts = nowIso();
  await dbClient.execute(
    `UPDATE customers
     SET name = ?, phone = ?, whatsapp_number = ?, notes = ?, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [
      input.name.trim(),
      input.phone.trim(),
      input.whatsapp_number.trim(),
      (input.notes ?? '').trim(),
      ts,
      id,
    ]
  );
}

export async function softDeleteCustomer(id: number): Promise<void> {
  const ts = nowIso();
  await dbClient.execute(
    `UPDATE customers SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
    [ts, ts, id]
  );
}

// ==================== PRODUCTS (MASTERS) ====================

export async function fetchProducts(): Promise<Product[]> {
  return dbClient.query<Product>(`
    SELECT *
    FROM products
    WHERE deleted_at IS NULL
    ORDER BY name COLLATE NOCASE ASC
  `);
}

export async function createProduct(input: ProductInput): Promise<number> {
  const ts = nowIso();
  const res = await dbClient.execute(
    `INSERT INTO products (name, default_price, unit, notes, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL)`,
    [
      input.name.trim(),
      Number(input.default_price) || 0,
      (input.unit ?? 'pcs').trim() || 'pcs',
      (input.notes ?? '').trim(),
      ts,
      ts,
    ]
  );
  return res.lastInsertRowId;
}

export async function updateProduct(id: number, input: ProductInput): Promise<void> {
  const ts = nowIso();
  await dbClient.execute(
    `UPDATE products
     SET name = ?, default_price = ?, unit = ?, notes = ?, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [
      input.name.trim(),
      Number(input.default_price) || 0,
      (input.unit ?? 'pcs').trim() || 'pcs',
      (input.notes ?? '').trim(),
      ts,
      id,
    ]
  );
}

export async function softDeleteProduct(id: number): Promise<void> {
  const ts = nowIso();
  await dbClient.execute(
    `UPDATE products SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
    [ts, ts, id]
  );
}

// ==================== ORDER STATUSES (MASTERS) ====================

export async function fetchStatuses(): Promise<OrderStatusMaster[]> {
  return dbClient.query<OrderStatusMaster>(`
    SELECT *
    FROM order_statuses
    WHERE deleted_at IS NULL
    ORDER BY sort_order ASC, id ASC
  `);
}

export async function createStatus(input: OrderStatusInput): Promise<number> {
  const ts = nowIso();
  const statements: Array<{ sql: string; bind?: unknown[] }> = [];

  if (input.is_default) {
    statements.push({
      sql: `UPDATE order_statuses SET is_default = 0, updated_at = ? WHERE deleted_at IS NULL`,
      bind: [ts],
    });
  }

  statements.push({
    sql: `INSERT INTO order_statuses (name, color, sort_order, is_default, is_completed, created_at, updated_at, deleted_at)
          VALUES (?, ?, COALESCE(?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM order_statuses WHERE deleted_at IS NULL)), ?, ?, ?, ?, NULL)`,
    bind: [
      input.name.trim(),
      input.color,
      input.sort_order ?? null,
      input.is_default ? 1 : 0,
      input.is_completed ? 1 : 0,
      ts,
      ts,
    ],
  });

  const results = await dbClient.transaction(statements);
  return results[results.length - 1].lastInsertRowId;
}

export async function updateStatus(id: number, input: OrderStatusInput): Promise<void> {
  const ts = nowIso();
  const statements: Array<{ sql: string; bind?: unknown[] }> = [];

  if (input.is_default) {
    statements.push({
      sql: `UPDATE order_statuses SET is_default = 0, updated_at = ? WHERE deleted_at IS NULL`,
      bind: [ts],
    });
  }

  statements.push({
    sql: `UPDATE order_statuses
          SET name = ?, color = ?, sort_order = COALESCE(?, sort_order), is_default = ?, is_completed = COALESCE(?, is_completed), updated_at = ?
          WHERE id = ? AND deleted_at IS NULL`,
    bind: [
      input.name.trim(),
      input.color,
      input.sort_order ?? null,
      input.is_default ? 1 : 0,
      input.is_completed !== undefined ? (input.is_completed ? 1 : 0) : null,
      ts,
      id,
    ],
  });

  await dbClient.transaction(statements);
}

export async function reorderStatuses(orderedIds: number[]): Promise<void> {
  const ts = nowIso();
  const statements = orderedIds.map((id, idx) => ({
    sql: `UPDATE order_statuses SET sort_order = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
    bind: [idx + 1, ts, id],
  }));
  if (statements.length > 0) {
    await dbClient.transaction(statements);
  }
}

export async function softDeleteStatus(id: number): Promise<void> {
  const ts = nowIso();
  await dbClient.execute(
    `UPDATE order_statuses SET deleted_at = ?, is_default = 0, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
    [ts, ts, id]
  );
}

// ==================== ORDERS ====================

export async function fetchOrders(): Promise<Order[]> {
  const [orders, items] = await Promise.all([
    dbClient.query<Omit<Order, 'items'>>(`
      SELECT
        o.id,
        o.order_code,
        o.booking_date,
        o.delivery_date,
        o.customer_id,
        COALESCE(c.name, 'Unknown Customer') AS customer_name,
        COALESCE(c.phone, '') AS customer_phone,
        COALESCE(c.whatsapp_number, '') AS customer_whatsapp,
        o.product_name,
        o.quantity,
        o.order_amount,
        COALESCE(SUM(p.amount), 0) AS paid_amount,
        (o.order_amount - COALESCE(SUM(p.amount), 0)) AS balance_amount,
        o.status_id,
        COALESCE(s.name, 'Unknown') AS status_name,
        COALESCE(s.color, 'slate') AS status_color,
        COALESCE(s.is_completed, 0) AS status_is_completed,
        o.notes,
        o.reference_image,
        o.created_at,
        o.updated_at,
        o.deleted_at
      FROM orders o
      LEFT JOIN customers c ON c.id = o.customer_id
      LEFT JOIN order_statuses s ON s.id = o.status_id
      LEFT JOIN order_payments p ON p.order_id = o.id AND p.deleted_at IS NULL
      WHERE o.deleted_at IS NULL
      GROUP BY o.id
      ORDER BY o.id DESC
    `),
    dbClient.query<OrderItem>(`
      SELECT *
      FROM order_items
      WHERE deleted_at IS NULL
      ORDER BY id ASC
    `),
  ]);

  const itemsByOrder = new Map<number, OrderItem[]>();
  for (const item of items) {
    const list = itemsByOrder.get(item.order_id) ?? [];
    list.push(item);
    itemsByOrder.set(item.order_id, list);
  }

  return orders.map((o) => ({
    ...o,
    items: itemsByOrder.get(o.id) ?? [],
  }));
}

export async function fetchOrderStats(): Promise<OrderStats> {
  const rows = await dbClient.query<{
    total_orders: number;
    open_orders: number;
    pending_orders: number;
    total_billed: number;
    total_paid: number;
  }>(`
    SELECT
      COUNT(o.id) AS total_orders,
      COALESCE(SUM(CASE WHEN COALESCE(s.is_completed, 0) = 0 THEN 1 ELSE 0 END), 0) AS open_orders,
      COALESCE(SUM(CASE WHEN LOWER(COALESCE(s.name, '')) = 'pending' THEN 1 ELSE 0 END), 0) AS pending_orders,
      COALESCE(SUM(o.order_amount), 0) AS total_billed,
      COALESCE((
        SELECT SUM(p.amount)
        FROM order_payments p
        INNER JOIN orders o2 ON o2.id = p.order_id
        WHERE o2.deleted_at IS NULL AND p.deleted_at IS NULL
      ), 0) AS total_paid
    FROM orders o
    LEFT JOIN order_statuses s ON s.id = o.status_id
    WHERE o.deleted_at IS NULL
  `);

  const row = rows[0] ?? {
    total_orders: 0,
    open_orders: 0,
    pending_orders: 0,
    total_billed: 0,
    total_paid: 0,
  };

  return {
    total_orders: Number(row.total_orders),
    open_orders: Number(row.open_orders),
    pending_orders: Number(row.pending_orders),
    total_billed: Number(row.total_billed),
    total_paid: Number(row.total_paid),
    total_balance: Number(row.total_billed) - Number(row.total_paid),
  };
}

export async function createOrder(input: OrderInput): Promise<number> {
  const ts = nowIso();
  const [nextRows, settingsRows] = await Promise.all([
    dbClient.query<{ next_num: number }>(
      `SELECT COALESCE(MAX(id), 0) + 1 AS next_num FROM orders`
    ),
    dbClient.query<{ invoice_prefix: string }>(
      `SELECT invoice_prefix FROM app_settings WHERE id = 1`
    ),
  ]);
  const nextNum = nextRows[0]?.next_num ?? 1;
  const prefix = settingsRows[0]?.invoice_prefix?.trim() || 'KB-';
  const orderCode = `${prefix}${String(nextNum).padStart(3, '0')}`;

  const summaryName = input.items.map((i) => i.product_name.trim()).join(', ');
  const totalQty = input.items.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);

  const statements: Array<{ sql: string; bind?: unknown[] }> = [
    {
      sql: `INSERT INTO orders (
              order_code, booking_date, delivery_date, customer_id,
              product_name, quantity, order_amount, status_id, notes, reference_image,
              created_at, updated_at, deleted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      bind: [
        orderCode,
        input.booking_date,
        input.delivery_date || null,
        input.customer_id,
        summaryName,
        totalQty,
        input.order_amount,
        input.status_id,
        (input.notes ?? '').trim(),
        input.reference_image || null,
        ts,
        ts,
      ],
    },
  ];

  // Store order_id in a temp variable via subquery or last_insert_rowid() — wait:
  // after the first INSERT into order_items, last_insert_rowid() changes!
  // So we execute the order insert first or use MAX(id) from orders? Even cleaner:
  // execute order insert, get its id, then run items + initial payment in a transaction!
  const orderRes = await dbClient.execute(statements[0].sql, statements[0].bind);
  const orderId = orderRes.lastInsertRowId;

  const childStatements: Array<{ sql: string; bind?: unknown[] }> = input.items.map((item) => {
    const rawQty = Number(item.quantity);
    const qty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
    const unitPrice = Number(item.unit_price) || 0;
    return {
      sql: `INSERT INTO order_items (
              order_id, product_id, product_name, quantity, unit_price, line_total,
              created_at, updated_at, deleted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      bind: [
        orderId,
        item.product_id,
        item.product_name.trim(),
        qty,
        unitPrice,
        qty * unitPrice,
        ts,
        ts,
      ],
    };
  });

  if (input.initial_payment && input.initial_payment.amount > 0) {
    childStatements.push({
      sql: `INSERT INTO order_payments (
              order_id, amount, payment_date, payment_mode, note, created_at, updated_at, deleted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
      bind: [
        orderId,
        input.initial_payment.amount,
        input.booking_date,
        input.initial_payment.payment_mode,
        (input.initial_payment.note ?? 'Initial payment').trim(),
        ts,
        ts,
      ],
    });
  }

  const initPayText =
    input.initial_payment && input.initial_payment.amount > 0
      ? ` · Initial payment: ₹${input.initial_payment.amount} (${input.initial_payment.payment_mode})`
      : '';
  childStatements.push({
    sql: `INSERT INTO order_logs (order_id, action, changes, created_at, deleted_at)
          VALUES (?, 'Order Created', ?, ?, NULL)`,
    bind: [
      orderId,
      `${input.items.length} item(s) · Total ₹${input.order_amount}${initPayText}`,
      ts,
    ],
  });

  if (childStatements.length > 0) {
    await dbClient.transaction(childStatements);
  }

  return orderId;
}

export async function updateOrder(
  id: number,
  input: Omit<OrderInput, 'initial_payment'>
): Promise<void> {
  const ts = nowIso();
  const summaryName = input.items.map((i) => i.product_name.trim()).join(', ');
  const totalQty = input.items.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);

  // Read previous order state to log exact field diffs
  const prevRows = await dbClient.query<{
    booking_date: string;
    delivery_date: string | null;
    customer_id: number;
    customer_name: string;
    product_name: string;
    order_amount: number;
    status_id: number;
    status_name: string;
    notes: string;
    reference_image: string | null;
  }>(
    `SELECT o.booking_date, o.delivery_date, o.customer_id,
            COALESCE(c.name, '') AS customer_name,
            o.product_name, o.order_amount, o.status_id,
            COALESCE(s.name, '') AS status_name, o.notes, o.reference_image
     FROM orders o
     LEFT JOIN customers c ON c.id = o.customer_id
     LEFT JOIN order_statuses s ON s.id = o.status_id
     WHERE o.id = ? AND o.deleted_at IS NULL`,
    [id]
  );
  const prev = prevRows[0];

  const diffs: string[] = [];
  if (prev) {
    if (prev.customer_id !== input.customer_id) {
      const nextCust = await dbClient.query<{ name: string }>(
        `SELECT name FROM customers WHERE id = ?`,
        [input.customer_id]
      );
      diffs.push(`Customer: ${prev.customer_name || '—'} → ${nextCust[0]?.name || '—'}`);
    }
    if (prev.product_name !== summaryName) {
      diffs.push(`Products: ${prev.product_name || '—'} → ${summaryName}`);
    }
    if (Number(prev.order_amount) !== Number(input.order_amount)) {
      diffs.push(`Total: ₹${prev.order_amount} → ₹${input.order_amount}`);
    }
    if (prev.booking_date !== input.booking_date) {
      diffs.push(`Booking Date: ${prev.booking_date} → ${input.booking_date}`);
    }
    if ((prev.delivery_date ?? '') !== (input.delivery_date ?? '')) {
      diffs.push(
        `Delivery Date: ${prev.delivery_date || '—'} → ${input.delivery_date || '—'}`
      );
    }
    if (prev.status_id !== input.status_id) {
      const nextStatus = await dbClient.query<{ name: string }>(
        `SELECT name FROM order_statuses WHERE id = ?`,
        [input.status_id]
      );
      diffs.push(`Status: ${prev.status_name || '—'} → ${nextStatus[0]?.name || '—'}`);
    }
    if ((prev.notes ?? '') !== (input.notes ?? '').trim()) {
      diffs.push(`Notes updated`);
    }
    if ((prev.reference_image ?? null) !== (input.reference_image ?? null)) {
      diffs.push(input.reference_image ? 'Reference image updated' : 'Reference image removed');
    }
  }

  const statements: Array<{ sql: string; bind?: unknown[] }> = [
    {
      sql: `UPDATE orders
            SET booking_date = ?, delivery_date = ?, customer_id = ?,
                product_name = ?, quantity = ?, order_amount = ?,
                status_id = ?, notes = ?, reference_image = ?, updated_at = ?
            WHERE id = ? AND deleted_at IS NULL`,
      bind: [
        input.booking_date,
        input.delivery_date || null,
        input.customer_id,
        summaryName,
        totalQty,
        input.order_amount,
        input.status_id,
        (input.notes ?? '').trim(),
        input.reference_image || null,
        ts,
        id,
      ],
    },
    {
      sql: `UPDATE order_items SET deleted_at = ?, updated_at = ? WHERE order_id = ? AND deleted_at IS NULL`,
      bind: [ts, ts, id],
    },
    ...input.items.map((item) => {
      const rawQty = Number(item.quantity);
    const qty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
      const unitPrice = Number(item.unit_price) || 0;
      return {
        sql: `INSERT INTO order_items (
                order_id, product_id, product_name, quantity, unit_price, line_total,
                created_at, updated_at, deleted_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        bind: [
          id,
          item.product_id,
          item.product_name.trim(),
          qty,
          unitPrice,
          qty * unitPrice,
          ts,
          ts,
        ],
      };
    }),
  ];

  if (diffs.length > 0) {
    statements.push({
      sql: `INSERT INTO order_logs (order_id, action, changes, created_at, deleted_at)
            VALUES (?, 'Order Updated', ?, ?, NULL)`,
      bind: [id, diffs.join(' · '), ts],
    });
  }

  await dbClient.transaction(statements);
}

export async function updateOrderStatus(id: number, statusId: number): Promise<void> {
  const ts = nowIso();
  const [prevRows, nextRows] = await Promise.all([
    dbClient.query<{ status_name: string; status_id: number }>(
      `SELECT o.status_id, COALESCE(s.name, 'Unknown') AS status_name
       FROM orders o
       LEFT JOIN order_statuses s ON s.id = o.status_id
       WHERE o.id = ? AND o.deleted_at IS NULL`,
      [id]
    ),
    dbClient.query<{ name: string }>(
      `SELECT name FROM order_statuses WHERE id = ?`,
      [statusId]
    ),
  ]);

  const prev = prevRows[0];
  const nextName = nextRows[0]?.name ?? 'Unknown';
  const statements: Array<{ sql: string; bind?: unknown[] }> = [
    {
      sql: `UPDATE orders SET status_id = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
      bind: [statusId, ts, id],
    },
  ];

  if (prev && prev.status_id !== statusId) {
    statements.push({
      sql: `INSERT INTO order_logs (order_id, action, changes, created_at, deleted_at)
            VALUES (?, 'Status Changed', ?, ?, NULL)`,
      bind: [id, `${prev.status_name} → ${nextName}`, ts],
    });
  }

  await dbClient.transaction(statements);
}

export async function softDeleteOrder(id: number): Promise<void> {
  const ts = nowIso();
  await dbClient.transaction([
    {
      sql: `UPDATE orders SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
      bind: [ts, ts, id],
    },
    {
      sql: `UPDATE order_items SET deleted_at = ?, updated_at = ? WHERE order_id = ? AND deleted_at IS NULL`,
      bind: [ts, ts, id],
    },
    {
      sql: `UPDATE order_payments SET deleted_at = ?, updated_at = ? WHERE order_id = ? AND deleted_at IS NULL`,
      bind: [ts, ts, id],
    },
    {
      sql: `UPDATE order_logs SET deleted_at = ? WHERE order_id = ? AND deleted_at IS NULL`,
      bind: [ts, id],
    },
  ]);
}

// ==================== ORDER PAYMENTS ====================

export async function fetchOrderPayments(orderId: number): Promise<OrderPayment[]> {
  return dbClient.query<OrderPayment>(
    `SELECT * FROM order_payments
     WHERE order_id = ? AND deleted_at IS NULL
     ORDER BY payment_date DESC, id DESC`,
    [orderId]
  );
}

export async function addOrderPayment(input: OrderPaymentInput): Promise<number> {
  const ts = nowIso();
  const noteStr = (input.note ?? '').trim();
  const res = await dbClient.transaction([
    {
      sql: `INSERT INTO order_payments (order_id, amount, payment_date, payment_mode, note, created_at, updated_at, deleted_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
      bind: [
        input.order_id,
        input.amount,
        input.payment_date,
        input.payment_mode,
        noteStr,
        ts,
        ts,
      ],
    },
    {
      sql: `INSERT INTO order_logs (order_id, action, changes, created_at, deleted_at)
            VALUES (?, 'Payment Added', ?, ?, NULL)`,
      bind: [
        input.order_id,
        `₹${input.amount} via ${input.payment_mode}${noteStr ? ` (${noteStr})` : ''}`,
        ts,
      ],
    },
  ]);
  return res[0].lastInsertRowId;
}

export async function softDeleteOrderPayment(paymentId: number): Promise<void> {
  const ts = nowIso();
  const rows = await dbClient.query<{
    order_id: number;
    amount: number;
    payment_mode: string;
  }>(
    `SELECT order_id, amount, payment_mode FROM order_payments WHERE id = ? AND deleted_at IS NULL`,
    [paymentId]
  );
  const payment = rows[0];

  const statements: Array<{ sql: string; bind?: unknown[] }> = [
    {
      sql: `UPDATE order_payments SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
      bind: [ts, ts, paymentId],
    },
  ];

  if (payment) {
    statements.push({
      sql: `INSERT INTO order_logs (order_id, action, changes, created_at, deleted_at)
            VALUES (?, 'Payment Removed', ?, ?, NULL)`,
      bind: [payment.order_id, `Removed ₹${payment.amount} (${payment.payment_mode})`, ts],
    });
  }

  await dbClient.transaction(statements);
}

// ==================== ORDER CHANGE LOGS ====================

export async function fetchOrderLogs(orderId: number): Promise<OrderLog[]> {
  return dbClient.query<OrderLog>(
    `SELECT * FROM order_logs
     WHERE order_id = ? AND deleted_at IS NULL
     ORDER BY id DESC`,
    [orderId]
  );
}

// ==================== APP SETTINGS ====================

export async function fetchAppSettings(): Promise<AppSettings | null> {
  const rows = await dbClient.query<AppSettings>(
    `SELECT * FROM app_settings WHERE id = 1`
  );
  return rows[0] ?? null;
}

export async function saveAppSettings(input: AppSettingsInput): Promise<void> {
  const ts = nowIso();
  await dbClient.execute(
    `INSERT INTO app_settings (
       id, owner_name, company_name, address, mobile,
       invoice_prefix, currency_symbol, date_format,
       pin_hash, idle_timeout_minutes, created_at, updated_at
     ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       owner_name = excluded.owner_name,
       company_name = excluded.company_name,
       address = excluded.address,
       mobile = excluded.mobile,
       invoice_prefix = excluded.invoice_prefix,
       currency_symbol = excluded.currency_symbol,
       date_format = excluded.date_format,
       pin_hash = excluded.pin_hash,
       idle_timeout_minutes = excluded.idle_timeout_minutes,
       updated_at = excluded.updated_at`,
    [
      input.owner_name.trim(),
      input.company_name.trim(),
      input.address.trim(),
      input.mobile.trim(),
      input.invoice_prefix.trim() || 'KB-',
      input.currency_symbol?.trim() || '₹',
      input.date_format || 'DD MMM YYYY',
      input.pin_hash,
      Number(input.idle_timeout_minutes) ?? 5,
      ts,
      ts,
    ]
  );
}

// ==================== LEADS ====================

export async function fetchLeads(): Promise<Lead[]> {
  return dbClient.query<Lead>(`
    SELECT *
    FROM leads
    WHERE deleted_at IS NULL
    ORDER BY id DESC
  `);
}

export async function createLead(input: LeadInput): Promise<number> {
  const ts = nowIso();
  const nextRows = await dbClient.query<{ next_num: number }>(
    `SELECT COALESCE(MAX(id), 0) + 1 AS next_num FROM leads`
  );
  const nextNum = nextRows[0]?.next_num ?? 1;
  const leadCode = `LD-${String(nextNum).padStart(3, '0')}`;

  const res = await dbClient.execute(
    `INSERT INTO leads (
       lead_code, name, phone, whatsapp_number, social_media,
       product_id, product_name, estimated_amount, source, status,
       follow_up_date, notes, converted_order_id, created_at, updated_at, deleted_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL)`,
    [
      leadCode,
      input.name.trim(),
      input.phone.trim(),
      input.whatsapp_number.trim(),
      (input.social_media ?? '').trim(),
      input.product_id,
      input.product_name.trim(),
      Number(input.estimated_amount) || 0,
      input.source,
      input.status,
      input.follow_up_date || null,
      (input.notes ?? '').trim(),
      ts,
      ts,
    ]
  );

  const leadId = res.lastInsertRowId;
  await dbClient.execute(
    `INSERT INTO lead_logs (lead_id, action, changes, created_at, deleted_at)
     VALUES (?, 'Lead Created', ?, ?, NULL)`,
    [
      leadId,
      `${input.source}${input.product_name ? ` · ${input.product_name}` : ''}${
        input.estimated_amount > 0 ? ` · Est. ₹${input.estimated_amount}` : ''
      }`,
      ts,
    ]
  );
  return leadId;
}

export async function updateLead(id: number, input: LeadInput): Promise<void> {
  const ts = nowIso();
  const prevRows = await dbClient.query<Lead>(
    `SELECT * FROM leads WHERE id = ? AND deleted_at IS NULL`,
    [id]
  );
  const prev = prevRows[0];

  const diffs: string[] = [];
  if (prev) {
    if (prev.status !== input.status) diffs.push(`Status: ${prev.status} → ${input.status}`);
    if ((prev.follow_up_date ?? '') !== (input.follow_up_date ?? '')) {
      diffs.push(
        `Follow-Up: ${prev.follow_up_date || '—'} → ${input.follow_up_date || '—'}`
      );
    }
    if (Number(prev.estimated_amount) !== Number(input.estimated_amount)) {
      diffs.push(`Est. Amount: ₹${prev.estimated_amount} → ₹${input.estimated_amount}`);
    }
    if (prev.product_name !== input.product_name.trim()) {
      diffs.push(`Product: ${prev.product_name || '—'} → ${input.product_name.trim() || '—'}`);
    }
    if ((prev.notes ?? '') !== (input.notes ?? '').trim()) {
      diffs.push('Notes updated');
    }
  }

  const statements: Array<{ sql: string; bind?: unknown[] }> = [
    {
      sql: `UPDATE leads
            SET name = ?, phone = ?, whatsapp_number = ?, social_media = ?,
                product_id = ?, product_name = ?, estimated_amount = ?,
                source = ?, status = ?, follow_up_date = ?, notes = ?, updated_at = ?
            WHERE id = ? AND deleted_at IS NULL`,
      bind: [
        input.name.trim(),
        input.phone.trim(),
        input.whatsapp_number.trim(),
        (input.social_media ?? '').trim(),
        input.product_id,
        input.product_name.trim(),
        Number(input.estimated_amount) || 0,
        input.source,
        input.status,
        input.follow_up_date || null,
        (input.notes ?? '').trim(),
        ts,
        id,
      ],
    },
  ];

  if (diffs.length > 0) {
    statements.push({
      sql: `INSERT INTO lead_logs (lead_id, action, changes, created_at, deleted_at)
            VALUES (?, 'Lead Updated', ?, ?, NULL)`,
      bind: [id, diffs.join(' · '), ts],
    });
  }

  await dbClient.transaction(statements);
}

export async function updateLeadStatus(id: number, status: LeadStatus): Promise<void> {
  const ts = nowIso();
  const prevRows = await dbClient.query<{ status: string }>(
    `SELECT status FROM leads WHERE id = ? AND deleted_at IS NULL`,
    [id]
  );
  const prevStatus = prevRows[0]?.status ?? 'New';

  const statements: Array<{ sql: string; bind?: unknown[] }> = [
    {
      sql: `UPDATE leads SET status = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
      bind: [status, ts, id],
    },
  ];
  if (prevStatus !== status) {
    statements.push({
      sql: `INSERT INTO lead_logs (lead_id, action, changes, created_at, deleted_at)
            VALUES (?, 'Status Changed', ?, ?, NULL)`,
      bind: [id, `${prevStatus} → ${status}`, ts],
    });
  }
  await dbClient.transaction(statements);
}

export async function addLeadFollowUpNote(
  leadId: number,
  note: string,
  nextFollowUpDate?: string | null
): Promise<void> {
  const ts = nowIso();
  const statements: Array<{ sql: string; bind?: unknown[] }> = [];

  if (nextFollowUpDate !== undefined) {
    statements.push({
      sql: `UPDATE leads SET follow_up_date = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
      bind: [nextFollowUpDate || null, ts, leadId],
    });
  }

  const parts: string[] = [];
  if (note.trim()) parts.push(note.trim());
  if (nextFollowUpDate) parts.push(`Next Follow-Up: ${nextFollowUpDate}`);

  if (parts.length > 0) {
    statements.push({
      sql: `INSERT INTO lead_logs (lead_id, action, changes, created_at, deleted_at)
            VALUES (?, 'Follow-Up Note', ?, ?, NULL)`,
      bind: [leadId, parts.join(' · '), ts],
    });
  }

  if (statements.length > 0) {
    await dbClient.transaction(statements);
  }
}

export async function softDeleteLead(id: number): Promise<void> {
  const ts = nowIso();
  await dbClient.transaction([
    {
      sql: `UPDATE leads SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
      bind: [ts, ts, id],
    },
    {
      sql: `UPDATE lead_logs SET deleted_at = ? WHERE lead_id = ? AND deleted_at IS NULL`,
      bind: [ts, id],
    },
  ]);
}

export async function fetchLeadLogs(leadId: number): Promise<LeadLog[]> {
  return dbClient.query<LeadLog>(
    `SELECT * FROM lead_logs WHERE lead_id = ? AND deleted_at IS NULL ORDER BY id DESC`,
    [leadId]
  );
}

export async function convertLeadToOrder(leadId: number): Promise<{
  orderId: number;
  customerId: number;
}> {
  const ts = nowIso();
  const leadRows = await dbClient.query<Lead>(
    `SELECT * FROM leads WHERE id = ? AND deleted_at IS NULL`,
    [leadId]
  );
  const lead = leadRows[0];
  if (!lead) throw new Error('Lead not found');

  // Match existing active customer by phone or name, or create a new customer
  let customerId: number | null = null;
  if (lead.phone.trim()) {
    const byPhone = await dbClient.query<{ id: number }>(
      `SELECT id FROM customers WHERE deleted_at IS NULL AND phone = ? LIMIT 1`,
      [lead.phone.trim()]
    );
    customerId = byPhone[0]?.id ?? null;
  }
  if (!customerId) {
    const byName = await dbClient.query<{ id: number }>(
      `SELECT id FROM customers WHERE deleted_at IS NULL AND LOWER(name) = LOWER(?) LIMIT 1`,
      [lead.name.trim()]
    );
    customerId = byName[0]?.id ?? null;
  }
  if (!customerId) {
    customerId = await createCustomer({
      name: lead.name,
      phone: lead.phone,
      whatsapp_number: lead.whatsapp_number || lead.phone,
      notes: lead.social_media ? `Social: ${lead.social_media}` : '',
    });
  }

  // Pick default status
  const statusRows = await dbClient.query<{ id: number }>(
    `SELECT id FROM order_statuses WHERE deleted_at IS NULL ORDER BY is_default DESC, sort_order ASC LIMIT 1`
  );
  const statusId = statusRows[0]?.id;
  if (!statusId) throw new Error('No active order status found');

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(today.getDate()).padStart(2, '0')}`;

  const orderId = await createOrder({
    booking_date: todayStr,
    delivery_date: lead.follow_up_date || null,
    customer_id: customerId,
    items: [
      {
        product_id: lead.product_id,
        product_name: lead.product_name || 'Custom Inquiry',
        quantity: 1,
        unit_price: Number(lead.estimated_amount) || 0,
      },
    ],
    order_amount: Number(lead.estimated_amount) || 0,
    status_id: statusId,
    notes: lead.notes,
  });

  await dbClient.transaction([
    {
      sql: `UPDATE leads SET status = 'Converted', converted_order_id = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
      bind: [orderId, ts, leadId],
    },
    {
      sql: `INSERT INTO lead_logs (lead_id, action, changes, created_at, deleted_at)
            VALUES (?, 'Converted to Order', ?, ?, NULL)`,
      bind: [leadId, `Converted to Order #${orderId}`, ts],
    },
  ]);

  return { orderId, customerId };
}

// ==================== PAGINATED & SCOPED QUERIES ====================

export interface PaginatedResult<T> {
  items: T[];
  total: number;
}

export type CustomerSortBy = 'newest' | 'oldest' | 'name_asc' | 'balance_due';

const CUSTOMER_ORDER_BY_CLAUSES: Record<CustomerSortBy, string> = {
  newest: 'c.id DESC',
  oldest: 'c.id ASC',
  name_asc: 'c.name COLLATE NOCASE ASC, c.id DESC',
  balance_due: 'balance_due DESC, c.id DESC',
};

export async function fetchCustomersPage(params: {
  page: number;
  pageSize: number;
  search?: string;
  sortBy?: CustomerSortBy;
}): Promise<PaginatedResult<Customer>> {
  const { page, pageSize, search = '', sortBy = 'newest' } = params;
  const term = search.trim();
  const whereParts = ['c.deleted_at IS NULL'];
  const bind: unknown[] = [];

  if (term) {
    const like = `%${term}%`;
    whereParts.push('(c.name LIKE ? OR c.phone LIKE ? OR c.whatsapp_number LIKE ?)');
    bind.push(like, like, like);
  }

  const whereSql = whereParts.join(' AND ');
  const offset = Math.max(0, (page - 1) * pageSize);

  const [countRows, items] = await Promise.all([
    dbClient.query<{ total: number }>(
      `SELECT COUNT(*) AS total FROM customers c WHERE ${whereSql}`,
      bind
    ),
    dbClient.query<Customer>(
      `SELECT
        c.*,
        COUNT(DISTINCT o.id) AS order_count,
        COALESCE(SUM(o.order_amount), 0) AS total_billed,
        COALESCE((
          SELECT SUM(p.amount)
          FROM order_payments p
          INNER JOIN orders o2 ON o2.id = p.order_id
          WHERE o2.customer_id = c.id
            AND o2.deleted_at IS NULL
            AND p.deleted_at IS NULL
        ), 0) AS total_paid,
        COALESCE(SUM(o.order_amount), 0) - COALESCE((
          SELECT SUM(p.amount)
          FROM order_payments p
          INNER JOIN orders o2 ON o2.id = p.order_id
          WHERE o2.customer_id = c.id
            AND o2.deleted_at IS NULL
            AND p.deleted_at IS NULL
        ), 0) AS balance_due
      FROM customers c
      LEFT JOIN orders o ON o.customer_id = c.id AND o.deleted_at IS NULL
      WHERE ${whereSql}
      GROUP BY c.id
      ORDER BY ${CUSTOMER_ORDER_BY_CLAUSES[sortBy] ?? CUSTOMER_ORDER_BY_CLAUSES.newest}
      LIMIT ? OFFSET ?`,
      [...bind, pageSize, offset]
    ),
  ]);

  return { items, total: countRows[0]?.total ?? 0 };
}

export async function fetchCustomerById(id: number): Promise<Customer | null> {
  const rows = await dbClient.query<Customer>(
    `SELECT
      c.*,
      COUNT(DISTINCT o.id) AS order_count,
      COALESCE(SUM(o.order_amount), 0) AS total_billed,
      COALESCE((
        SELECT SUM(p.amount)
        FROM order_payments p
        INNER JOIN orders o2 ON o2.id = p.order_id
        WHERE o2.customer_id = c.id
          AND o2.deleted_at IS NULL
          AND p.deleted_at IS NULL
      ), 0) AS total_paid,
      COALESCE(SUM(o.order_amount), 0) - COALESCE((
        SELECT SUM(p.amount)
        FROM order_payments p
        INNER JOIN orders o2 ON o2.id = p.order_id
        WHERE o2.customer_id = c.id
          AND o2.deleted_at IS NULL
          AND p.deleted_at IS NULL
      ), 0) AS balance_due
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.id AND o.deleted_at IS NULL
    WHERE c.id = ? AND c.deleted_at IS NULL
    GROUP BY c.id
    LIMIT 1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function fetchProductsPage(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<PaginatedResult<Product>> {
  const { page, pageSize, search = '' } = params;
  const term = search.trim();
  const whereParts = ['deleted_at IS NULL'];
  const bind: unknown[] = [];

  if (term) {
    const like = `%${term}%`;
    whereParts.push('(name LIKE ? OR unit LIKE ? OR notes LIKE ?)');
    bind.push(like, like, like);
  }

  const whereSql = whereParts.join(' AND ');
  const offset = Math.max(0, (page - 1) * pageSize);

  const [countRows, items] = await Promise.all([
    dbClient.query<{ total: number }>(
      `SELECT COUNT(*) AS total FROM products WHERE ${whereSql}`,
      bind
    ),
    dbClient.query<Product>(
      `SELECT *
       FROM products
       WHERE ${whereSql}
       ORDER BY name COLLATE NOCASE ASC
       LIMIT ? OFFSET ?`,
      [...bind, pageSize, offset]
    ),
  ]);

  return { items, total: countRows[0]?.total ?? 0 };
}

export async function fetchProductById(id: number): Promise<Product | null> {
  const rows = await dbClient.query<Product>(
    `SELECT * FROM products WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
    [id]
  );
  return rows[0] ?? null;
}

async function attachOrderItems(orders: Array<Omit<Order, 'items'>>): Promise<Order[]> {
  if (orders.length === 0) return [];
  const ids = orders.map((o) => o.id);
  const placeholders = ids.map(() => '?').join(', ');
  const items = await dbClient.query<OrderItem>(
    `SELECT * FROM order_items WHERE deleted_at IS NULL AND order_id IN (${placeholders}) ORDER BY id ASC`,
    ids
  );

  const itemsByOrder = new Map<number, OrderItem[]>();
  for (const item of items) {
    const list = itemsByOrder.get(item.order_id) ?? [];
    list.push(item);
    itemsByOrder.set(item.order_id, list);
  }

  return orders.map((o) => ({
    ...o,
    items: itemsByOrder.get(o.id) ?? [],
  }));
}

export type OrderSortBy = 'newest' | 'oldest' | 'booking_date' | 'delivery_date';

const ORDER_BY_CLAUSES: Record<OrderSortBy, string> = {
  newest: 'o.id DESC',
  oldest: 'o.id ASC',
  booking_date: 'o.booking_date DESC, o.id DESC',
  delivery_date: "COALESCE(NULLIF(o.delivery_date, ''), o.booking_date) ASC, o.id DESC",
};

export async function fetchOrdersPage(params: {
  page: number;
  pageSize: number;
  search?: string;
  statusId?: number | 'all';
  paymentFilter?: 'all' | 'paid' | 'partial' | 'unpaid';
  targetDateFrom?: string;
  targetDateTo?: string;
  sortBy?: OrderSortBy;
}): Promise<PaginatedResult<Order>> {
  const {
    page,
    pageSize,
    search = '',
    statusId = 'all',
    paymentFilter = 'all',
    targetDateFrom = '',
    targetDateTo = '',
    sortBy = 'newest',
  } = params;
  const term = search.trim();
  const whereParts = ['o.deleted_at IS NULL'];
  const bind: unknown[] = [];

  if (statusId !== 'all') {
    whereParts.push('o.status_id = ?');
    bind.push(statusId);
  }

  if (targetDateFrom) {
    whereParts.push(`COALESCE(NULLIF(o.delivery_date, ''), o.booking_date) >= ?`);
    bind.push(targetDateFrom);
  }

  if (targetDateTo) {
    whereParts.push(`COALESCE(NULLIF(o.delivery_date, ''), o.booking_date) <= ?`);
    bind.push(targetDateTo);
  }

  if (paymentFilter === 'paid') {
    whereParts.push('(o.order_amount - COALESCE(pay.paid_amount, 0)) <= 0');
  } else if (paymentFilter === 'partial') {
    whereParts.push(
      'COALESCE(pay.paid_amount, 0) > 0 AND (o.order_amount - COALESCE(pay.paid_amount, 0)) > 0'
    );
  } else if (paymentFilter === 'unpaid') {
    whereParts.push('COALESCE(pay.paid_amount, 0) <= 0 AND o.order_amount > 0');
  }

  if (term) {
    const like = `%${term}%`;
    whereParts.push(
      `(o.order_code LIKE ? OR o.product_name LIKE ? OR COALESCE(c.name, '') LIKE ? OR COALESCE(c.phone, '') LIKE ? OR o.notes LIKE ? OR EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.id AND oi.deleted_at IS NULL AND oi.product_name LIKE ?))`
    );
    bind.push(like, like, like, like, like, like);
  }

  const whereSql = whereParts.join(' AND ');
  const offset = Math.max(0, (page - 1) * pageSize);

  const joinSql = `
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN order_statuses s ON s.id = o.status_id
    LEFT JOIN (
      SELECT order_id, COALESCE(SUM(amount), 0) AS paid_amount
      FROM order_payments
      WHERE deleted_at IS NULL
      GROUP BY order_id
    ) pay ON pay.order_id = o.id
  `;

  const [countRows, rawOrders] = await Promise.all([
    dbClient.query<{ total: number }>(
      `SELECT COUNT(*) AS total ${joinSql} WHERE ${whereSql}`,
      bind
    ),
    dbClient.query<Omit<Order, 'items'>>(
      `SELECT
        o.id,
        o.order_code,
        o.booking_date,
        o.delivery_date,
        o.customer_id,
        COALESCE(c.name, 'Unknown Customer') AS customer_name,
        COALESCE(c.phone, '') AS customer_phone,
        COALESCE(c.whatsapp_number, '') AS customer_whatsapp,
        o.product_name,
        o.quantity,
        o.order_amount,
        COALESCE(pay.paid_amount, 0) AS paid_amount,
        (o.order_amount - COALESCE(pay.paid_amount, 0)) AS balance_amount,
        o.status_id,
        COALESCE(s.name, 'Unknown') AS status_name,
        COALESCE(s.color, 'slate') AS status_color,
        COALESCE(s.is_completed, 0) AS status_is_completed,
        o.notes,
        o.reference_image,
        o.created_at,
        o.updated_at,
        o.deleted_at
      ${joinSql}
      WHERE ${whereSql}
      ORDER BY ${ORDER_BY_CLAUSES[sortBy] ?? ORDER_BY_CLAUSES.newest}
      LIMIT ? OFFSET ?`,
      [...bind, pageSize, offset]
    ),
  ]);

  const items = await attachOrderItems(rawOrders);
  return { items, total: countRows[0]?.total ?? 0 };
}

export async function fetchOrderById(id: number): Promise<Order | null> {
  const rows = await dbClient.query<Omit<Order, 'items'>>(
    `SELECT
      o.id,
      o.order_code,
      o.booking_date,
      o.delivery_date,
      o.customer_id,
      COALESCE(c.name, 'Unknown Customer') AS customer_name,
      COALESCE(c.phone, '') AS customer_phone,
      COALESCE(c.whatsapp_number, '') AS customer_whatsapp,
      COALESCE(c.notes, '') AS customer_notes,
      o.product_name,
      o.quantity,
      o.order_amount,
      COALESCE(SUM(p.amount), 0) AS paid_amount,
      (o.order_amount - COALESCE(SUM(p.amount), 0)) AS balance_amount,
      o.status_id,
      COALESCE(s.name, 'Unknown') AS status_name,
      COALESCE(s.color, 'slate') AS status_color,
      COALESCE(s.is_completed, 0) AS status_is_completed,
      o.notes,
      o.reference_image,
      o.created_at,
      o.updated_at,
      o.deleted_at
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN order_statuses s ON s.id = o.status_id
    LEFT JOIN order_payments p ON p.order_id = o.id AND p.deleted_at IS NULL
    WHERE o.id = ? AND o.deleted_at IS NULL
    GROUP BY o.id
    LIMIT 1`,
    [id]
  );
  if (rows.length === 0) return null;
  const attached = await attachOrderItems(rows);
  return attached[0] ?? null;
}

export async function fetchOrdersByCustomerId(customerId: number): Promise<Order[]> {
  const rawOrders = await dbClient.query<Omit<Order, 'items'>>(
    `SELECT
      o.id,
      o.order_code,
      o.booking_date,
      o.delivery_date,
      o.customer_id,
      COALESCE(c.name, 'Unknown Customer') AS customer_name,
      COALESCE(c.phone, '') AS customer_phone,
      COALESCE(c.whatsapp_number, '') AS customer_whatsapp,
      o.product_name,
      o.quantity,
      o.order_amount,
      COALESCE(SUM(p.amount), 0) AS paid_amount,
      (o.order_amount - COALESCE(SUM(p.amount), 0)) AS balance_amount,
      o.status_id,
      COALESCE(s.name, 'Unknown') AS status_name,
      COALESCE(s.color, 'slate') AS status_color,
      COALESCE(s.is_completed, 0) AS status_is_completed,
      o.notes,
      o.created_at,
      o.updated_at,
      o.deleted_at
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN order_statuses s ON s.id = o.status_id
    LEFT JOIN order_payments p ON p.order_id = o.id AND p.deleted_at IS NULL
    WHERE o.customer_id = ? AND o.deleted_at IS NULL
    GROUP BY o.id
    ORDER BY o.booking_date DESC, o.id DESC`,
    [customerId]
  );
  return attachOrderItems(rawOrders);
}

export async function fetchOrdersByMonth(monthPrefix: string): Promise<Order[]> {
  const like = `${monthPrefix}-%`;
  const rawOrders = await dbClient.query<Omit<Order, 'items'>>(
    `SELECT
      o.id,
      o.order_code,
      o.booking_date,
      o.delivery_date,
      o.customer_id,
      COALESCE(c.name, 'Unknown Customer') AS customer_name,
      COALESCE(c.phone, '') AS customer_phone,
      COALESCE(c.whatsapp_number, '') AS customer_whatsapp,
      COALESCE(c.notes, '') AS customer_notes,
      o.product_name,
      o.quantity,
      o.order_amount,
      COALESCE(SUM(p.amount), 0) AS paid_amount,
      (o.order_amount - COALESCE(SUM(p.amount), 0)) AS balance_amount,
      o.status_id,
      COALESCE(s.name, 'Unknown') AS status_name,
      COALESCE(s.color, 'slate') AS status_color,
      COALESCE(s.is_completed, 0) AS status_is_completed,
      o.notes,
      o.reference_image,
      o.created_at,
      o.updated_at,
      o.deleted_at
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN order_statuses s ON s.id = o.status_id
    LEFT JOIN order_payments p ON p.order_id = o.id AND p.deleted_at IS NULL
    WHERE o.deleted_at IS NULL AND (o.booking_date LIKE ? OR o.delivery_date LIKE ?)
    GROUP BY o.id
    ORDER BY o.booking_date DESC, o.id DESC`,
    [like, like]
  );
  return attachOrderItems(rawOrders);
}

export type LeadSortBy = 'newest' | 'oldest' | 'follow_up';

const LEAD_ORDER_BY_CLAUSES: Record<LeadSortBy, string> = {
  newest: 'id DESC',
  oldest: 'id ASC',
  follow_up:
    "CASE WHEN status IN ('Converted', 'Lost') THEN 1 ELSE 0 END ASC, COALESCE(follow_up_date, '9999-12-31') ASC, id DESC",
};

export async function fetchLeadsPage(params: {
  page: number;
  pageSize: number;
  search?: string;
  statusFilter?: LeadStatus | 'all';
  sourceFilter?: LeadSource | 'all';
  followUpMaxDate?: string;
  sortBy?: LeadSortBy;
}): Promise<PaginatedResult<Lead>> {
  const {
    page,
    pageSize,
    search = '',
    statusFilter = 'all',
    sourceFilter = 'all',
    followUpMaxDate = '',
    sortBy = 'newest',
  } = params;
  const term = search.trim();
  const whereParts = ['deleted_at IS NULL'];
  const bind: unknown[] = [];

  if (statusFilter !== 'all') {
    whereParts.push('status = ?');
    bind.push(statusFilter);
  }

  if (sourceFilter !== 'all') {
    whereParts.push('source = ?');
    bind.push(sourceFilter);
  }

  if (followUpMaxDate) {
    whereParts.push(`follow_up_date IS NOT NULL AND follow_up_date != '' AND follow_up_date <= ?`);
    bind.push(followUpMaxDate);
  }

  if (term) {
    const like = `%${term}%`;
    whereParts.push(
      '(lead_code LIKE ? OR name LIKE ? OR phone LIKE ? OR whatsapp_number LIKE ? OR product_name LIKE ? OR social_media LIKE ? OR notes LIKE ?)'
    );
    bind.push(like, like, like, like, like, like, like);
  }

  const whereSql = whereParts.join(' AND ');
  const offset = Math.max(0, (page - 1) * pageSize);

  const [countRows, items] = await Promise.all([
    dbClient.query<{ total: number }>(
      `SELECT COUNT(*) AS total FROM leads WHERE ${whereSql}`,
      bind
    ),
    dbClient.query<Lead>(
      `SELECT *
       FROM leads
       WHERE ${whereSql}
       ORDER BY ${LEAD_ORDER_BY_CLAUSES[sortBy] ?? LEAD_ORDER_BY_CLAUSES.newest}
       LIMIT ? OFFSET ?`,
      [...bind, pageSize, offset]
    ),
  ]);

  return { items, total: countRows[0]?.total ?? 0 };
}

export async function fetchLeadById(id: number): Promise<Lead | null> {
  const rows = await dbClient.query<Lead>(
    `SELECT * FROM leads WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function fetchGlobalSearch(search: string): Promise<{
  orders: Order[];
  leads: Lead[];
  customers: Customer[];
  products: Product[];
}> {
  const [ordersRes, leadsRes, customersRes, productsRes] = await Promise.all([
    fetchOrdersPage({ page: 1, pageSize: 10, search }),
    fetchLeadsPage({ page: 1, pageSize: 10, search }),
    fetchCustomersPage({ page: 1, pageSize: 10, search }),
    fetchProductsPage({ page: 1, pageSize: 10, search }),
  ]);

  return {
    orders: ordersRes.items,
    leads: leadsRes.items,
    customers: customersRes.items,
    products: productsRes.items,
  };
}
