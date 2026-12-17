'use client';

import Image from 'next/image';
import { useProducts } from '@/lib/hooks/use-products';
import Link from 'next/link';

export default function TopBanner() {
  const { data: products = [] } = useProducts();

  return (
    <div className="top-banner-area">
      <div className="container">
        <div className="row">
          {products.slice(0, 4).map((product, idx) => (
            <div key={product.slug} className="col-md-3 col-sm-6 col-xs-12">
              <Link href={`/products/${product.slug}`}>
                <div className="single-top-banner">
                  <div className="stb-img">
                    <Image
                      src={product.image}
                      alt={product.title}
                      width={600}
                      height={900}
                      loading={idx < 2 ? 'eager' : 'lazy'}
                      decoding="async"
                      sizes="(max-width: 767px) 50vw, 25vw"
                      style={{ width: '100%', height: 'auto' }}
                    />
                  </div>
                  <div className="stb-content">
                    <h4 className="stb-title2">{product.collection}</h4>
                    <h2 className="stb-title">{product.title}</h2>
                    <p className="stb-text">{product.subtitle}</p>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
