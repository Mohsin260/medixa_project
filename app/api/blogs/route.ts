import { NextResponse } from 'next/server';
import { getCachedPublicBlogs } from '@/lib/server/public-cache';

export async function GET() {
  try {
    const posts = await getCachedPublicBlogs();
    return NextResponse.json(posts, {
      headers: {
        'Cache-Control': 'private, no-cache, must-revalidate',
      },
    });
  } catch (err) {
    console.error('Failed to get public blogs:', err);
    return NextResponse.json([]);
  }
}

