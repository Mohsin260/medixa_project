'use client';

import Image from 'next/image';
import { useProducts } from '@/lib/hooks/use-products';

export default function Banner2() {
  const { data: products = [] } = useProducts();
  const bannerProducts = products.slice(0, 4);
  const primaryProduct = bannerProducts[0];
  const productImage = (index: number) => {
    const product = bannerProducts[index];
    return product ? product.image || product.images[0] : undefined;
  };
  const primaryImage = productImage(0);
  const secondImage = productImage(1);
  const thirdImage = productImage(2);
  const fourthImage = productImage(3);
  const extraImage = primaryProduct?.images[1] || primaryImage;

  return (
    <section className="banner2-area" aria-labelledby="banner2-heading">
      <div className="container-fluid">
        <div className="banner2-heading section-title text-center">
          <h2 id="banner2-heading">Explore Our Collection</h2>
        </div>
        <div className="row">
          <div className="col-md-6 col-sm-6 col-xs-12">
            <div className="banner2-left">
              <div className="single-b2-item b2l-item1">
                {primaryProduct && primaryImage && (
                  <Image
                    className="banner2-main-image"
                    src={primaryImage}
                    alt={primaryProduct.title}
                    width={1200}
                    height={1800}
                    sizes="(max-width: 767px) 100vw, 50vw"
                  />
                )}
                {' '}
                <span className="b2-item-discount">EXPORT QUALITY</span>
                {' '}
                <div className="b2-item-content2 text-white">
                  <h2 style={{ color: '#ffffff' }}>{primaryProduct?.title || 'Medixa Scrub Suits'}</h2>
                  <p style={{ color: '#ffffff' }}>{primaryProduct?.subtitle || 'Engineered for 24-Hour Hospital Shifts'}</p>
                  <a href={primaryProduct ? `/products/${primaryProduct.slug}` : '/shop'} style={{ color: '#ffffff' }}>SHOP NOW</a>
                </div>
              </div>
            </div>
          </div>
          {' '}
          <div className="col-md-6 col-sm-6 col-xs-12">
            <div className="banner2-right">
              <div className="row">
                <div className="col-md-6 col-xs-12">
                  <div className="single-b2-item b2r-item1" style={{ position: 'relative', overflow: 'hidden' }}>
                    {bannerProducts[1] && secondImage && (
                      <Image
                        src={secondImage}
                        alt={bannerProducts[1].title}
                        width={800}
                        height={1200}
                        sizes="(max-width: 767px) 100vw, 25vw"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    )}
                    {' '}
                    <div className="single-b2-item-content">
                      <span className="sb2ic-icon">
                        <i className="fa fa-instagram"></i>
                      </span>
                      <p>FOLLOW US ON INSTAGRAM</p>
                      <a className="hvr-bs" href="https://instagram.com/medixa.pk" target="_blank" rel="noopener noreferrer">@medixa.pk</a>
                    </div>
                  </div>
                </div>
                {' '}
                <div className="col-md-6 hidden-sm col-xs-12">
                  <div className="single-b2-item b2r-item2" style={{ position: 'relative', overflow: 'hidden' }}>
                    {bannerProducts[2] && thirdImage && (
                      <Image
                        src={thirdImage}
                        alt={bannerProducts[2].title}
                        width={800}
                        height={1200}
                        sizes="(max-width: 767px) 100vw, 25vw"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    )}
                    {' '}
                    <div className="single-b2-item-content">
                      <span className="sb2ic-icon">
                        <i className="fa fa-instagram"></i>
                      </span>
                      <p>PAKISTAN HEALTHCARE HEROES</p>
                      <a className="hvr-bs" href="/shop">#medixascrubs</a>
                    </div>
                  </div>
                </div>
                {' '}
                <div className="col-md-6 hidden-sm col-xs-12">
                  <div className="single-b2-item b2r-item3" style={{ position: 'relative', overflow: 'hidden' }}>
                    {bannerProducts[3] && fourthImage && (
                      <Image
                        src={fourthImage}
                        alt={bannerProducts[3].title}
                        width={800}
                        height={1200}
                        sizes="(max-width: 767px) 100vw, 25vw"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    )}
                  </div>
                </div>
                {' '}
                <div className="col-md-6 hidden-sm col-xs-12">
                  <div className="single-b2-item b2r-item4" style={{ position: 'relative', overflow: 'hidden' }}>
                    {primaryProduct && extraImage && (
                      <Image
                        src={extraImage}
                        alt={`${primaryProduct.title} product image`}
                        width={800}
                        height={1200}
                        sizes="(max-width: 767px) 100vw, 25vw"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
