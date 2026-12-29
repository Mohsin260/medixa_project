import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';
import { buildColorImages, getFeaturedImageColor } from '@/lib/server/products';
import { getStorageImageUrl } from '@/lib/server/storage-images';

export const CACHE_TAGS = {
  products: 'storefront-products',
  blogs: 'storefront-blogs',
  settings: 'storefront-settings',
} as const;

export const getCachedPublicProducts = unstable_cache(
  async (params: {
    category?: string | null;
    collection?: string | null;
    search?: string | null;
    sort?: string | null;
    limit: number;
  }) => {
    const where: Record<string, unknown> = {
      status: 'PUBLISHED',
    };

    if (params.category) {
      where.category = {
        name: { equals: params.category, mode: 'insensitive' },
      };
    }

    if (params.collection) {
      where.collection = {
        slug: { equals: params.collection, mode: 'insensitive' },
      };
    }

    if (params.search) {
      where.OR = [
        { title: { contains: params.search, mode: 'insensitive' } },
        { subtitle: { contains: params.search, mode: 'insensitive' } },
        { description: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    let orderBy: Record<string, 'asc' | 'desc'> = { createdAt: 'desc' };
    if (params.sort === 'price-asc') orderBy = { price: 'asc' };
    if (params.sort === 'price-desc') orderBy = { price: 'desc' };
    if (params.sort === 'rating') orderBy = { rating: 'desc' };
    if (params.sort === 'popular') orderBy = { reviewCount: 'desc' };

    const dbProducts = await db.product.findMany({
      where,
      take: params.limit,
      orderBy,
      select: {
        slug: true,
        title: true,
        subtitle: true,
        description: true,
        price: true,
        compareAt: true,
        rating: true,
        reviewCount: true,
        badge: true,
        image: true,
        category: { select: { name: true } },
        collection: { select: { name: true } },
        images: {
          orderBy: { sortOrder: 'asc' },
          select: { url: true },
        },
        colors: {
          orderBy: { sortOrder: 'asc' },
          select: { name: true, hex: true, images: true },
        },
        sizes: {
          orderBy: { sortOrder: 'asc' },
          select: { name: true },
        },
      },
    });

    if (dbProducts.length === 0) return [];

    return dbProducts.map((p) => {
      const imageList = p.images.length > 0 ? p.images.map((img) => img.url) : p.image ? [p.image] : [];
      const featuredImage = p.image || imageList[0] || '';
      const finalImages = (
        imageList.includes(featuredImage)
          ? [featuredImage, ...imageList.filter((url) => url !== featuredImage)]
          : [featuredImage, ...imageList].filter(Boolean)
      ).slice(0, 2);
      const colorImages = buildColorImages(p.colors, undefined, imageList);
      const compactColorImages = colorImages
        ? Object.fromEntries(
            Object.entries(colorImages)
              .filter(([, urls]) => urls.length > 0)
              .map(([color, urls]) => [color, [getStorageImageUrl(urls[0])]]),
          )
        : undefined;

      return {
        slug: p.slug,
        title: p.title,
        subtitle: p.subtitle,
        category: (p.category?.name?.includes('Women')
          ? 'Women'
          : p.category?.name?.includes('Men')
            ? 'Men'
            : 'Unisex') as 'Men' | 'Women' | 'Unisex',
        collection: p.collection?.name || 'Standard',
        price: Number(p.price),
        compareAt: p.compareAt ? Number(p.compareAt) : Number(p.price),
        rating: p.rating || 0,
        reviews: p.reviewCount || 0,
        badge: p.badge,
        sku: `${p.slug.toUpperCase()}-STD`,
        image: getStorageImageUrl(featuredImage),
        featuredColor: getFeaturedImageColor(featuredImage, p.colors),
        images: (finalImages.length > 0 ? finalImages : [featuredImage].filter(Boolean)).map(
          getStorageImageUrl,
        ),
        colorImages: compactColorImages,
        colors: p.colors.map((c) => ({ name: c.name, value: c.hex })),
        sizes: p.sizes.map((s) => s.name),
        description: p.description || '',
        features: [] as string[],
        care: '',
        shipping: '',
      };
    });
  },
  ['public-products-list'],
  { revalidate: 300, tags: [CACHE_TAGS.products] },
);

export const getCachedPublicBlogs = unstable_cache(
  async () => {
    const posts = await db.post.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        tags: true,
        createdAt: true,
        author: { select: { name: true } },
        featuredMedia: { select: { url: true, altText: true } },
      },
    });

    return posts.map((post) => {
      const resolvedUrl = post.featuredMedia?.url
        ? getStorageImageUrl(post.featuredMedia.url)
        : null;
      return {
        ...post,
        featuredMedia: post.featuredMedia ? { ...post.featuredMedia, url: resolvedUrl } : null,
        image: resolvedUrl,
        imageAlt: post.featuredMedia?.altText || post.title,
      };
    });
  },
  ['public-blogs-list'],
  { revalidate: 300, tags: [CACHE_TAGS.blogs] },
);

export const getCachedPublicSettings = unstable_cache(
  async () => {
    const settingsRows = await db.storeSetting.findMany({
      select: { key: true, value: true },
    });
    const map: Record<string, unknown> = {};
    for (const row of settingsRows) {
      map[row.key] = row.value;
    }
    return map;
  },
  ['public-store-settings'],
  { revalidate: 300, tags: [CACHE_TAGS.settings] },
);
