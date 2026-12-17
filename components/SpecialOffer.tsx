'use client';

import Image from 'next/image';
import { useProducts } from '@/lib/hooks/use-products';

export default function SpecialOffer() {
  const { data: products = [] } = useProducts();
  const product = products[0];
  return (
    <div className="special-offer-area">
      {product?.image && (
        <div className="special-offer-image">
          <Image
            src={product.image}
            alt={`${product.title} medical scrubs`}
            fill
            loading="lazy"
            decoding="async"
            sizes="(max-width: 767px) 100vw, 50vw"
            style={{ objectFit: 'cover' }}
          />
        </div>
      )}
      <div className="container">
        <div className="row">
          <div className="col-md-6 col-xs-12">
            <div className="special-offer">
              <div className="so-title">
                <span>Healthcare Privilege</span>
                <h2>{product?.title || 'Premium Medical Scrubs'}</h2>
              </div>

              <p className="so-text">
                {product?.description || 'Precision-engineered medical apparel for demanding hospital shifts.'}
              </p>

              <h2 className="so-off-percent">Free Shipping Over Rs 10,000</h2>

              <div className="timer-area">
                <div data-countdown="2027/12/31"></div>
              </div>

              <a className="so-view hvr-bs" href="/shop">
                View All Medical Scrubs
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
