import { jsPDF } from 'jspdf';
import type { AppSettings, Order, OrderPayment } from '../types';
import { cleanPhoneForWhatsApp, formatDate, getActiveCurrencySymbol } from './format';
import { saveFileToDevice } from './fileDownload';

function pdfMoney(amount: number): string {
  const num = Number(amount) || 0;
  const sym = getActiveCurrencySymbol();
  // jsPDF's built-in Helvetica font does not render the ₹ glyph, so use "Rs. " for INR
  const pdfSym = sym === '₹' ? 'Rs. ' : sym;
  return `${pdfSym}${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateOrderPdf(
  order: Order,
  payments: OrderPayment[],
  settings?: AppSettings | null
): { blob: Blob; filename: string } {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const companyName = settings?.company_name?.trim() || 'KyBook';
  const companyAddress = settings?.address?.trim() || '';
  const companyMobile = settings?.mobile?.trim() || '';

  // Top Teal Accent Bar
  doc.setFillColor(15, 118, 110); // teal-700
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(companyName, margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const subParts = [companyMobile ? `Ph: ${companyMobile}` : '', companyAddress].filter(
    Boolean
  );
  if (subParts.length > 0) {
    const subText = doc.splitTextToSize(subParts.join(' | '), contentWidth * 0.6);
    doc.text(subText, margin, 18);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('ORDER INVOICE', pageWidth - margin, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(order.order_code, pageWidth - margin, 18, { align: 'right' });

  let y = 36;

  // Bill To & Order Info Box
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setFillColor(248, 250, 252); // slate-50
  doc.rect(margin, y, contentWidth, 28, 'FD');

  doc.setTextColor(100, 116, 139); // slate-500
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('BILL TO', margin + 4, y + 6);
  doc.text('ORDER DETAILS', pageWidth / 2 + 4, y + 6);

  doc.setTextColor(15, 23, 42); // slate-900
  doc.setFontSize(10);
  doc.text(order.customer_name, margin + 4, y + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Phone: ${order.customer_phone || '—'}`,
    margin + 4,
    y + 18
  );
  if (order.customer_whatsapp) {
    doc.text(`WhatsApp: ${order.customer_whatsapp}`, margin + 4, y + 23);
  }

  doc.text(
    `Booking Date: ${formatDate(order.booking_date)}`,
    pageWidth / 2 + 4,
    y + 12
  );
  doc.text(
    `Delivery Date: ${order.delivery_date ? formatDate(order.delivery_date) : '—'}`,
    pageWidth / 2 + 4,
    y + 18
  );
  doc.text(`Status: ${order.status_name}`, pageWidth / 2 + 4, y + 23);

  y += 36;

  // Items Table Header
  doc.setFillColor(241, 245, 249); // slate-100
  doc.rect(margin, y, contentWidth, 8, 'F');
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('#', margin + 3, y + 5.5);
  doc.text('PRODUCT', margin + 12, y + 5.5);
  doc.text('QTY', margin + 112, y + 5.5, { align: 'right' });
  doc.text('RATE', margin + 145, y + 5.5, { align: 'right' });
  doc.text('AMOUNT', pageWidth - margin - 3, y + 5.5, { align: 'right' });
  y += 8;

  const lineItems =
    order.items && order.items.length > 0
      ? order.items.map((it) => ({
          name: it.product_name,
          qty: it.quantity,
          rate: it.unit_price,
          total: it.line_total,
        }))
      : [
          {
            name: order.product_name,
            qty: order.quantity || 1,
            rate:
              order.quantity > 0
                ? order.order_amount / order.quantity
                : order.order_amount,
            total: order.order_amount,
          },
        ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  lineItems.forEach((item, index) => {
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
    const nameLines = doc.splitTextToSize(item.name, 90);
    const rowHeight = Math.max(8, nameLines.length * 5 + 3);

    doc.setTextColor(15, 23, 42);
    doc.text(String(index + 1), margin + 3, y + 5.5);
    doc.text(nameLines, margin + 12, y + 5.5);
    doc.text(String(item.qty), margin + 112, y + 5.5, { align: 'right' });
    doc.text(pdfMoney(item.rate), margin + 145, y + 5.5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(pdfMoney(item.total), pageWidth - margin - 3, y + 5.5, {
      align: 'right',
    });
    doc.setFont('helvetica', 'normal');

    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);
    y += rowHeight;
  });

  y += 6;

  // Totals Summary Box (Right aligned)
  const totalPaid =
    payments.length > 0
      ? payments.reduce((sum, p) => sum + Number(p.amount), 0)
      : Number(order.paid_amount) || 0;
  const balance = Number(order.order_amount) - totalPaid;

  const boxWidth = 76;
  const boxX = pageWidth - margin - boxWidth;
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.rect(boxX, y, boxWidth, 24, 'FD');

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Order Total:', boxX + 4, y + 6.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(pdfMoney(order.order_amount), pageWidth - margin - 4, y + 6.5, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Total Paid:', boxX + 4, y + 13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(4, 120, 87); // emerald-700
  doc.text(pdfMoney(totalPaid), pageWidth - margin - 4, y + 13, {
    align: 'right',
  });

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Balance Due:', boxX + 4, y + 20);
  if (balance > 0) {
    doc.setTextColor(225, 29, 72); // rose-600
  } else {
    doc.setTextColor(4, 120, 87);
  }
  doc.text(
    balance > 0 ? pdfMoney(balance) : 'Settled',
    pageWidth - margin - 4,
    y + 20,
    { align: 'right' }
  );

  y += 32;

  // Payment History (if any)
  if (payments.length > 0) {
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Payment History', margin, y);
    y += 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    payments.forEach((p) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      doc.setTextColor(71, 85, 105);
      const label = `${formatDate(p.payment_date)} · ${p.payment_mode}${
        p.note ? ` (${p.note})` : ''
      }`;
      doc.text(label, margin, y + 4);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text(pdfMoney(p.amount), pageWidth - margin, y + 4, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      y += 6;
    });
    y += 4;
  }

  // Notes
  if (order.notes) {
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text('Notes:', margin, y);
    doc.setFont('helvetica', 'normal');
    const noteLines = doc.splitTextToSize(order.notes, contentWidth);
    doc.text(noteLines, margin, y + 5);
  }

  // Footer
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Thank you for your business — ${companyName}`, pageWidth / 2, pageHeight - 10, {
    align: 'center',
  });

  const safeName = order.customer_name.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const filename = `${order.order_code}-${safeName}.pdf`;
  const blob = doc.output('blob');
  return { blob, filename };
}

export async function downloadOrderPdf(
  order: Order,
  payments: OrderPayment[],
  settings?: AppSettings | null
): Promise<void> {
  const { blob, filename } = generateOrderPdf(order, payments, settings);
  await saveFileToDevice(blob, filename, 'application/pdf');
}

export async function shareOrderPdfOnWhatsApp(
  order: Order,
  payments: OrderPayment[],
  settings?: AppSettings | null
): Promise<'shared' | 'downloaded_and_opened'> {
  const { blob, filename } = generateOrderPdf(order, payments, settings);
  const file = new File([blob], filename, { type: 'application/pdf' });

  const totalPaid =
    payments.length > 0
      ? payments.reduce((sum, p) => sum + Number(p.amount), 0)
      : Number(order.paid_amount) || 0;
  const balance = Number(order.order_amount) - totalPaid;

  const companyName = settings?.company_name?.trim() || 'KyBook';
  const summaryText = [
    `*${companyName} — Order ${order.order_code}*`,
    `Customer: ${order.customer_name}`,
    `Order Total: ${pdfMoney(order.order_amount)}`,
    `Paid: ${pdfMoney(totalPaid)}`,
    `Balance Due: ${balance > 0 ? pdfMoney(balance) : 'Settled'}`,
    order.delivery_date ? `Delivery Date: ${formatDate(order.delivery_date)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  // Native Web Share API with PDF file (works on mobile WhatsApp share sheet)
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `${order.order_code} — ${companyName}`,
        text: summaryText,
        files: [file],
      });
      return 'shared';
    } catch {
      // User cancelled or share failed; fall through to download + wa.me
    }
  }

  // Fallback for desktop browsers: download PDF + open WhatsApp Web directly in a reused tab
  await downloadOrderPdf(order, payments, settings);
  const waDigits = cleanPhoneForWhatsApp(
    order.customer_whatsapp || order.customer_phone
  );
  const encoded = encodeURIComponent(summaryText);
  const waUrl = waDigits
    ? `https://web.whatsapp.com/send?phone=${waDigits}&text=${encoded}`
    : `https://web.whatsapp.com/send?text=${encoded}`;
  window.open(waUrl, 'kybook-whatsapp');
  return 'downloaded_and_opened';
}
