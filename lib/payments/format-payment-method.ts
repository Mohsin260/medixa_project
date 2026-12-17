export function resolveOrderPaymentMethod(order: {
  paymentMethod: string;
  notes?: string | null;
  transactions?: Array<{ rawResponse?: unknown }>;
}): 'BANK_DEPOSIT' | 'JAZZCASH' | 'COD' {
  const latestRaw = (order.transactions?.[0]?.rawResponse as Record<string, unknown> | null) || null;
  const option = String(latestRaw?.paymentOption || '').toUpperCase();

  if (option === 'BANK_DEPOSIT' || order.notes?.includes('[Payment: Bank Deposit')) {
    return 'BANK_DEPOSIT';
  }
  if (
    option === 'JAZZCASH' ||
    order.notes?.includes('[Payment: JazzCash') ||
    String(order.paymentMethod).toUpperCase() === 'JAZZCASH'
  ) {
    return 'JAZZCASH';
  }
  return 'COD';
}

export function formatPaymentMethodLabel(method: string): string {
  const upper = String(method || '').toUpperCase();
  if (upper === 'BANK_DEPOSIT') return 'Bank Account';
  if (upper === 'JAZZCASH') return 'JazzCash';
  return 'Cash on Delivery (COD)';
}
