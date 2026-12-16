'use client';

import Image from 'next/image';
import { useProducts } from '@/lib/hooks/use-products';

export default function TopBanner() {
  const { data: products = [] } = useProducts();

  return (
    <div className="top-banner-area">
      <div className="container">
        <div className="row">
          {products.slice(0, 4).map((product) => (
          <div key={product.slug} className="col-md-3 col-sm-6 col-xs-12">
            <div className="single-top-banner">
              <div className="stb-img">
                <a href={`/products/${product.slug}`}>
                  <Image
                    src={product.image}
                    alt={product.title}
                    width={600}
                    height={900}
                    loading="eager"
                    sizes="(max-width: 767px) 50vw, 25vw"
                    style={{ width: '100%', height: 'auto' }}
                  />
                </a>
              </div>
              <div className="stb-content">
                <h4 className="stb-title2">{product.collection}</h4>
                <h2 className="stb-title">{product.title}</h2>
                <p className="stb-text">{product.subtitle}</p>
              </div>
            </div>
          </div>
          ))}
        </div>
      </div>
    </div>
  );
}
