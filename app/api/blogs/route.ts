import { NextResponse } from 'next/server';
import { getCachedPublicBlogs } from '@/lib/server/public-cache';

export async function GET() {
  try {
    const posts = await getCachedPublicBlogs();
    return NextResponse.json(posts, {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (err) {
    console.error('Failed to get public blogs:', err);
    return NextResponse.json([]);
  }
}

