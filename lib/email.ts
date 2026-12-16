import { Resend } from 'resend';

export interface OrderNotificationPayload {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    street: string;
    city: string;
    state: string;
  };
  paymentMethod: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  notes?: string | null;
  receiptUrl?: string | null;
  receiptWhatsapp?: string | null;
  items: Array<{
    title: string;
    size: string;
    color: string;
    quantity: number;
    subtotal: number;
  }>;
}

const ADMIN_ORDER_EMAIL = process.env.ORDER_NOTIFICATION_EMAIL || 'medixascrubs@gmail.com';
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'Medixa Orders <onboarding@resend.dev>';

function formatMethodLabel(method: string): string {
  const upper = method.toUpperCase();
  if (upper === 'BANK_DEPOSIT') return 'Bank Account (Bank Deposit)';
  if (upper === 'JAZZCASH') return 'JazzCash';
  return 'Cash on Delivery (COD)';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendAdminOrderNotificationEmail(payload: OrderNotificationPayload) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn('RESEND_API_KEY is not set; skipping admin order notification email.');
    return { skipped: true };
  }

  const resend = new Resend(apiKey);
  const methodLabel = formatMethodLabel(payload.paymentMethod);

  const itemsRows = payload.items
    .map(
      (it) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #edf1f5;">${escapeHtml(it.title)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #edf1f5;">${escapeHtml(it.size)} / ${escapeHtml(it.color)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #edf1f5;text-align:center;">${it.quantity}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #edf1f5;text-align:right;">Rs ${it.subtotal.toLocaleString('en-PK')}</td>
      </tr>`,
    )
    .join('');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#131b2e;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#052263;color:#ffffff;padding:20px 24px;">
        <h2 style="margin:0;font-size:18px;">New Medixa Order: ${escapeHtml(payload.orderNumber)}</h2>
        <p style="margin:6px 0 0;font-size:13px;opacity:0.9;">Payment Method: ${escapeHtml(methodLabel)}</p>
      </div>

      <div style="padding:20px 24px;font-size:13px;line-height:1.6;">
        <h3 style="margin:0 0 8px;font-size:14px;color:#052263;">Customer Details</h3>
        <p style="margin:0 0 14px;">
          <strong>Name:</strong> ${escapeHtml(payload.customerName)}<br/>
          <strong>Email:</strong> ${escapeHtml(payload.customerEmail)}<br/>
          <strong>Phone:</strong> ${escapeHtml(payload.customerPhone)}<br/>
          ${payload.receiptWhatsapp ? `<strong>WhatsApp:</strong> ${escapeHtml(payload.receiptWhatsapp)}<br/>` : ''}
          <strong>Address:</strong> ${escapeHtml(payload.shippingAddress.street)}, ${escapeHtml(payload.shippingAddress.city)}, ${escapeHtml(payload.shippingAddress.state)}
        </p>

        ${
          payload.receiptUrl
            ? `<div style="margin:0 0 16px;padding:12px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;">
                <strong style="color:#065f46;">Payment Receipt Uploaded:</strong><br/>
                <span style="word-break:break-all;color:#047857;">${escapeHtml(payload.receiptUrl)}</span>
              </div>`
            : ''
        }

        <h3 style="margin:0 0 8px;font-size:14px;color:#052263;">Order Items</h3>
        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:14px;">
          <thead>
            <tr style="background:#f8fafc;text-align:left;">
              <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Item</th>
              <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Variant</th>
              <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:center;">Qty</th>
              <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;">Subtotal</th>
            </tr>
          </thead>
          <tbody>${itemsRows}</tbody>
        </table>

        <div style="text-align:right;font-size:13px;">
          <div>Subtotal: <strong>Rs ${payload.subtotal.toLocaleString('en-PK')}</strong></div>
          <div>Shipping: <strong>${payload.shippingFee === 0 ? 'Free' : `Rs ${payload.shippingFee.toLocaleString('en-PK')}`}</strong></div>
          <div style="font-size:15px;color:#052263;margin-top:4px;">Total: <strong>Rs ${payload.total.toLocaleString('en-PK')}</strong></div>
        </div>

        ${
          payload.notes
            ? `<p style="margin:14px 0 0;padding-top:12px;border-top:1px solid #edf1f5;color:#475569;"><strong>Notes:</strong> ${escapeHtml(payload.notes)}</p>`
            : ''
        }
      </div>
    </div>
  `;

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: [ADMIN_ORDER_EMAIL],
      subject: `New Order ${payload.orderNumber} (${methodLabel}) — Rs ${payload.total.toLocaleString('en-PK')}`,
      html,
    });

    if (error) {
      console.error('Resend order notification error:', error);
      return { error };
    }

    return { data };
  } catch (err) {
    console.error('Failed to send Resend order notification:', err);
    return { error: err };
  }
}
