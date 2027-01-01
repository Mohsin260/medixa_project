import { sendGTMEvent } from '@next/third-parties/google';

export type CheckoutItem = {
  item_id: string;
  item_name: string;
  item_variant?: string;
  price: number;
  quantity: number;
};

export function trackViewItem(
  currency: string,
  value: number,
  items: CheckoutItem[],
) {
  sendGTMEvent({ ecommerce: null });
  sendGTMEvent({
    event: 'view_item',
    ecommerce: { currency, value, items },
  });
}

export function trackAddToCart(
  currency: string,
  value: number,
  items: CheckoutItem[],
) {
  sendGTMEvent({ ecommerce: null });
  sendGTMEvent({
    event: 'add_to_cart',
    ecommerce: { currency, value, items },
  });
}

export function trackBeginCheckout(
  currency: string,
  value: number,
  items: CheckoutItem[],
) {
  sendGTMEvent({ ecommerce: null });
  sendGTMEvent({
    event: 'begin_checkout',
    ecommerce: { currency, value, items },
  });
}

export function trackShippingStep(
  currency: string,
  value: number,
  shippingTier: string,
  items: CheckoutItem[],
) {
  sendGTMEvent({ ecommerce: null });
  sendGTMEvent({
    event: 'add_shipping_info',
    ecommerce: { currency, value, shipping_tier: shippingTier, items },
  });
}

export function trackPaymentStep(
  currency: string,
  value: number,
  paymentType: string,
  items: CheckoutItem[],
) {
  sendGTMEvent({ ecommerce: null });
  sendGTMEvent({
    event: 'add_payment_info',
    ecommerce: { currency, value, payment_type: paymentType, items },
  });
}

export function trackPurchase(
  transactionId: string,
  currency: string,
  value: number,
  shipping: number,
  items: CheckoutItem[],
) {
  sendGTMEvent({ ecommerce: null });
  sendGTMEvent({
    event: 'purchase',
    ecommerce: {
      transaction_id: transactionId,
      currency,
      value,
      shipping,
      items,
    },
  });
}
