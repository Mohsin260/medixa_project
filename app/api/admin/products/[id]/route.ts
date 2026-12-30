import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { requireAdmin, requireStaff } from '@/lib/auth/require-admin';
import { CACHE_TAGS } from '@/lib/server/public-cache';
import { db } from '@/lib/db';
import { normalizeProductColors } from '@/lib/product-colors';
import { ProductStatus } from '@/generated/prisma/client';
import { getStorageImageUrl } from '@/lib/server/storage-images';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authCheck = await requireStaff();
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const { id } = await params;

  try {
    const product = await db.product.findUnique({
      where: { id },
      include: {
        category: true,
        collection: true,
        variants: true,
        images: { orderBy: { sortOrder: 'asc' } },
        colors: { orderBy: { sortOrder: 'asc' } },
      },
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({
      product: {
        ...product,
        image: getStorageImageUrl(product.image),
        images: product.images.map((image) => ({
          ...image,
          url: getStorageImageUrl(image.url),
        })),
        colors: product.colors.map((color) => ({
          ...color,
          images: color.images.map(getStorageImageUrl),
        })),
      },
    });
  } catch (err) {
    console.error('Fetch product by id error:', err);
    return NextResponse.json({ error: 'Failed to fetch product' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authCheck = await requireStaff();
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const {
    title,
    subtitle,
    description,
    price,
    compareAt,
    badge,
    status,
    image,
    images,
    colors,
    colorImages,
    features,
    inventory,
    categoryName,
    collectionName,
  } = body;

  try {
    const updateData: Record<string, unknown> = {};

    if (title !== undefined) updateData.title = title;
    if (subtitle !== undefined) updateData.subtitle = subtitle;
    if (description !== undefined) updateData.description = description;
    if (price !== undefined) updateData.price = Number(price);
    if (compareAt !== undefined) updateData.compareAt = compareAt ? Number(compareAt) : null;
    if (badge !== undefined) updateData.badge = badge || null;
    if (status !== undefined) updateData.status = status as ProductStatus;
    if (features !== undefined) {
      updateData.features = Array.isArray(features) ? features : [features].filter(Boolean);
    }

    // Process media and cover image
    let normalizedImages: Array<{ url: string; alt?: string; sortOrder: number }> | null = null;
    if (images !== undefined) {
      const rawImagesList = Array.isArray(images) ? images : [];
      normalizedImages = rawImagesList
        .map((item: unknown, index: number) => {
          if (typeof item === 'string') return { url: item, alt: title, sortOrder: index };
          if (item && typeof item === 'object' && 'url' in item) {
            const typed = item as { url: string; alt?: string; sortOrder?: number };
            return { url: typed.url, alt: typed.alt || title, sortOrder: typed.sortOrder ?? index };
          }
          return null;
        })
        .filter((item): item is { url: string; alt: string | undefined; sortOrder: number } => Boolean(item && item.url));

      let featuredImage = image?.trim();
      if (!featuredImage && normalizedImages.length > 0) {
        featuredImage = normalizedImages[0].url;
      }

      if (featuredImage) {
        updateData.image = featuredImage;
        const existingIndex = normalizedImages.findIndex((img) => img.url === featuredImage);
        if (existingIndex > 0) {
          const [item] = normalizedImages.splice(existingIndex, 1);
          normalizedImages.unshift(item);
        } else if (existingIndex === -1) {
          normalizedImages.unshift({ url: featuredImage, alt: title, sortOrder: 0 });
        }
      }
    } else if (image !== undefined) {
      updateData.image = image;
    }

    // --- Colour palette + per-colour image tagging (Shopify-style media) ---
    // `colors`      -> which colours the product is offered in (ordered)
    // `colorImages` -> colour name -> ordered image URLs tagged to that colour
    const wantsColorSync = colors !== undefined || colorImages !== undefined;
    if (wantsColorSync) {
      const existingColors = await db.productColor.findMany({
        where: { productId: id },
        orderBy: { sortOrder: 'asc' },
      });

      const { rows, error: colorError } = normalizeProductColors({
        colors,
        colorImages,
        baseColors: existingColors,
        allowedUrls: normalizedImages
          ? new Set(normalizedImages.map((img) => img.url))
          : null,
      });

      if (colorError) {
        return NextResponse.json({ error: colorError }, { status: 400 });
      }

      // Drop colours the product no longer offers (their variants stay but unlink).
      const keepNames = new Set(rows.map((row) => row.name.toLowerCase()));
      const removed = existingColors.filter(
        (existing) => !keepNames.has(existing.name.toLowerCase()),
      );
      if (removed.length > 0) {
        await db.productColor.deleteMany({
          where: { id: { in: removed.map((existing) => existing.id) } },
        });
      }

      for (const [index, row] of rows.entries()) {
        const match = existingColors.find(
          (existing) => existing.name.toLowerCase() === row.name.toLowerCase(),
        );
        if (match) {
          await db.productColor.update({
            where: { id: match.id },
            data: { name: row.name, hex: row.hex, images: row.images, sortOrder: index },
          });
        } else {
          await db.productColor.create({
            data: {
              productId: id,
              name: row.name,
              hex: row.hex,
              images: row.images,
              sortOrder: index,
            },
          });
        }
      }
    }

    if (categoryName) {
      let category = await db.category.findFirst({
        where: { name: { equals: categoryName, mode: 'insensitive' } },
      });
      if (!category) {
        category = await db.category.create({
          data: {
            name: categoryName,
            slug: categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          },
        });
      }
      updateData.categoryId = category.id;
    }

    if (collectionName) {
      let collection = await db.collection.findFirst({
        where: { name: { equals: collectionName, mode: 'insensitive' } },
      });
      if (!collection) {
        collection = await db.collection.create({
          data: {
            name: collectionName,
            slug: collectionName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          },
        });
      }
      updateData.collectionId = collection.id;
    }

    if (normalizedImages !== null) {
      await db.productImage.deleteMany({ where: { productId: id } });
      if (normalizedImages.length > 0) {
        await db.productImage.createMany({
          data: normalizedImages.map((img, idx) => ({
            productId: id,
            url: img.url,
            alt: img.alt || null,
            sortOrder: idx,
          })),
        });
      }
    }

    const updated = await db.product.update({
      where: { id },
      data: updateData,
      include: {
        category: true,
        collection: true,
        variants: true,
        images: { orderBy: { sortOrder: 'asc' } },
        colors: { orderBy: { sortOrder: 'asc' } },
      },
    });

    // Update inventory on first variant if specified
    if (inventory !== undefined && updated.variants.length > 0) {
      await db.productVariant.update({
        where: { id: updated.variants[0].id },
        data: { inventory: Number(inventory) || 0 },
      });
    }

    revalidateTag(CACHE_TAGS.products, { expire: 0 });
    revalidatePath('/');
    revalidatePath('/shop');
    revalidatePath(`/products/${updated.slug}`);
    return NextResponse.json({ success: true, product: updated });
  } catch (err) {
    console.error('Update product error:', err);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authCheck = await requireAdmin();
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const { id } = await params;

  try {
    const deleted = await db.product.findUnique({ where: { id }, select: { slug: true } });

    // Delete variants, colors, sizes, images cascade or explicitly
    await db.$transaction([
      db.productVariant.deleteMany({ where: { productId: id } }),
      db.productImage.deleteMany({ where: { productId: id } }),
      db.productColor.deleteMany({ where: { productId: id } }),
      db.productSize.deleteMany({ where: { productId: id } }),
      db.product.delete({ where: { id } }),
    ]);

    revalidateTag(CACHE_TAGS.products, { expire: 0 });
    revalidatePath('/');
    revalidatePath('/shop');
    if (deleted?.slug) {
      revalidatePath(`/products/${deleted.slug}`);
    }
    return NextResponse.json({ success: true, message: 'Product deleted' });
  } catch (err) {
    console.error('Delete product error:', err);
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}

