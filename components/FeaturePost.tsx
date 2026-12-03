'use client';

import { useEffect, useRef, useState } from 'react';
import { useProducts } from '@/lib/hooks/use-products';
import styles from './FeaturePost.module.css';

interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt?: string;
  tags?: string[];
  createdAt: string;
  image?: string | null;
  imageAlt?: string;
}

export default function FeaturePost() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [itemsPerPage, setItemsPerPage] = useState(2);
  const [activeIndex, setActiveIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const { data: products = [] } = useProducts();

  useEffect(() => {
    let ignore = false;
    fetch('/api/blogs')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!ignore && Array.isArray(data) && data.length > 0) {
          setPosts(data);
        }
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  const displayPosts = posts
    .filter(
      (post): post is BlogPost & { image: string } =>
        typeof post.image === 'string' && post.image.trim().length > 0,
    )
    .slice(0, 3);
  const bannerProduct = products[0];
  const bannerExtraImage = bannerProduct?.images[1] || bannerProduct?.image || bannerProduct?.images[0];
  const getPostImage = (post: BlogPost & { image: string }) => {
    if (post.slug !== 'inside-our-karachi-medical-apparel-studio') return post.image;

    const relatedProduct = products.find(
      (product) => product.slug === 'rebel-collar-neck-female-medical-scrubs-pakistan',
    );
    return relatedProduct?.images.find(
      (image) => image !== post.image && image !== bannerExtraImage,
    ) ?? post.image;
  };
  const maxIndex = Math.max(0, displayPosts.length - itemsPerPage);
  const currentIndex = Math.min(activeIndex, maxIndex);

  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const updateItemsPerPage = () => setItemsPerPage(mobileQuery.matches ? 1 : 2);

    updateItemsPerPage();
    mobileQuery.addEventListener('change', updateItemsPerPage);
    return () => mobileQuery.removeEventListener('change', updateItemsPerPage);
  }, []);

  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0 });
  }, [displayPosts.length, itemsPerPage]);

  const handleTrackScroll = () => {
    const track = trackRef.current;
    const firstSlide = track?.firstElementChild;
    if (!track || !(firstSlide instanceof HTMLElement) || firstSlide.offsetWidth === 0) return;

    const index = Math.round(track.scrollLeft / firstSlide.offsetWidth);
    setActiveIndex(Math.min(index, maxIndex));
  };

  const scrollToIndex = (index: number) => {
    const track = trackRef.current;
    const firstSlide = track?.firstElementChild;
    if (!track || !(firstSlide instanceof HTMLElement) || firstSlide.offsetWidth === 0) return;

    track.scrollTo({ left: index * firstSlide.offsetWidth, behavior: 'smooth' });
  };

  const moveCarousel = (direction: -1 | 1) => {
    const stepCount = maxIndex + 1;
    scrollToIndex((currentIndex + direction + stepCount) % stepCount);
  };

  const controls = maxIndex > 0 && (
    <div className={styles.controls}>
      <button
        type="button"
        className={styles.control}
        aria-label="Previous featured posts"
        onClick={() => moveCarousel(-1)}
      >
        <i className="fa fa-angle-left" aria-hidden="true" />
      </button>
      <button
        type="button"
        className={styles.control}
        aria-label="Next featured posts"
        onClick={() => moveCarousel(1)}
      >
        <i className="fa fa-angle-right" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <div className="feature-post-area">
      <div className="container">
        <div className="row">
          <div className="col-xs-12">
            <div className={`feature-post-head ${styles.head}`}>
              <div className="section-title">
                <span>MEDIXA JOURNAL</span>
                <h2>Featured POSTS</h2>
              </div>
              {controls}
            </div>
          </div>
        </div>
        <div className="row">
          <div
            className={styles.carousel}
            role="region"
            aria-label="Featured posts"
            aria-roledescription="carousel"
          >
            <div className={styles.track} ref={trackRef} onScroll={handleTrackScroll} tabIndex={0}>
              {displayPosts.map((post) => (
                <div key={post.id} className={styles.slide}>
                  <div className="single-feature-post">
                    <div className="feature-post-img">
                      <a href={`/blog/${post.slug}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getPostImage(post)}
                          alt={post.imageAlt || post.title}
                          style={{ width: '100%', height: 'auto', display: 'block' }}
                        />
                      </a>
                      <div className="fp-cat">
                        <span>{post.tags?.[0] || 'Medical'}</span>
                      </div>
                    </div>
                    <div className="feature-post-content">
                      <a className="fp-title" href={`/blog/${post.slug}`}>
                        {post.title}
                      </a>
                      <div className="fp-meta">
                        <span className="comment">
                          <i className="fa fa-comments" /> Medixa Article
                        </span>
                        <span className="date">
                          <i className="fa fa-clock-o" />{' '}
                          {new Date(post.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {maxIndex > 0 && (
              <div className={styles.dots} aria-label="Choose featured post slide">
                {Array.from({ length: maxIndex + 1 }, (_, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`${styles.dot} ${currentIndex === index ? styles.activeDot : ''}`}
                    aria-label={`Go to featured post slide ${index + 1}`}
                    aria-current={currentIndex === index ? 'true' : undefined}
                    onClick={() => scrollToIndex(index)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
