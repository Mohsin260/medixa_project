'use client';

import { useEffect, useRef } from 'react';
import { trackViewItem } from '@/lib/gtm-checkout';

interface ProductViewTrackerProps {
  slug: string;
  title: string;
  price: number;
  currency?: string;
}

export function ProductViewTracker({
  slug,
  title,
  price,
  currency = 'PKR',
}: ProductViewTrackerProps) {
  const lastTrackedSlug = useRef<string | null>(null);

  useEffect(() => {
    if (lastTrackedSlug.current === slug) return;
    lastTrackedSlug.current = slug;

    const unitPrice = Number(price) || 0;
    trackViewItem(currency, unitPrice, [
      {
        item_id: slug,
        item_name: title,
        price: unitPrice,
        quantity: 1,
      },
    ]);
  }, [slug, title, price, currency]);

  return null;
}
