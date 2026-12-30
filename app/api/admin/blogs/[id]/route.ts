import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { requireAdmin, requireStaff } from '@/lib/auth/require-admin';
import { CACHE_TAGS } from '@/lib/server/public-cache';
import { db } from '@/lib/db';
import { ProductStatus } from '@/generated/prisma/client';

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
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const { title, excerpt, body: content, tags, status, image, imageAlt } = body;

  try {
    const updateData: Record<string, unknown> = {};
    if (title !== undefined) updateData.title = title;
    if (excerpt !== undefined) updateData.excerpt = excerpt;
    if (content !== undefined) updateData.body = content;
    if (tags !== undefined) {
      updateData.tags = Array.isArray(tags) ? tags : [tags].filter(Boolean);
    }
    if (status !== undefined) {
      updateData.status = status as ProductStatus;
      if (status === 'PUBLISHED') updateData.publishedAt = new Date();
    }

    if (image !== undefined) {
      if (typeof image === 'string' && image.trim()) {
        const mediaUrl = image.trim();
        let media = await db.media.findFirst({ where: { url: mediaUrl } });
        if (!media) {
          media = await db.media.create({
            data: {
              key: `blog/${Date.now()}-${id}`,
              url: mediaUrl,
              filename: `${title || 'article'}.jpg`,
              mimeType: 'image/jpeg',
              altText: imageAlt || title || '',
            },
          });
        } else if (imageAlt) {
          await db.media.update({ where: { id: media.id }, data: { altText: imageAlt } });
        }
        updateData.featuredMediaId = media.id;
      } else {
        updateData.featuredMediaId = null;
      }
    }

    const updated = await db.post.update({
      where: { id },
      data: updateData,
      include: { author: true },
    });

    revalidateTag(CACHE_TAGS.blogs, { expire: 0 });
    return NextResponse.json({ success: true, post: updated });
  } catch (err) {
    console.error('Update blog post error:', err);
    return NextResponse.json({ error: 'Failed to update blog post' }, { status: 500 });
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
    await db.post.delete({ where: { id } });
    revalidateTag(CACHE_TAGS.blogs, { expire: 0 });
    return NextResponse.json({ success: true, message: 'Post deleted' });
  } catch (err) {
    console.error('Delete blog post error:', err);
    return NextResponse.json({ error: 'Failed to delete blog post' }, { status: 500 });
  }
}

