import { NextRequest, NextResponse } from 'next/server';
import { getCachedPublicProducts } from '@/lib/server/public-cache';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  const collection = searchParams.get('collection');
  const search = searchParams.get('search');
  const sort = searchParams.get('sort');
  const limit = Math.min(Number(searchParams.get('limit')) || 50, 50);

  try {
    const formatted = await getCachedPublicProducts({
      category,
      collection,
      search,
      sort,
      limit,
    });

    if (formatted.length > 0) {
      return NextResponse.json(formatted, {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      });
    }
    return NextResponse.json([]);
  } catch (err) {
    console.error('Error fetching public products:', err);
    return NextResponse.json([]);
  }
}
