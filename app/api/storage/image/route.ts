import { NextRequest, NextResponse } from 'next/server';
import { getObjectUrl, STORAGE_BUCKET } from '@/lib/storage';
import { isValidStorageImageSignature } from '@/lib/server/storage-images';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const bucket = searchParams.get('bucket') || '';
  const key = searchParams.get('key') || '';
  const signature = searchParams.get('signature') || '';

  try {
    if (bucket !== STORAGE_BUCKET || !isValidStorageImageSignature(bucket, key, signature)) {
      return new NextResponse(null, { status: 404 });
    }

    const url = await getObjectUrl(key, 3600, bucket);
    const image = await fetch(url, { cache: 'no-store' });
    if (!image.ok || !image.body) {
      console.error(`Storage image fetch failed with status ${image.status}.`);
      return NextResponse.json({ error: 'Unable to load image' }, { status: 502 });
    }

    const headers = new Headers({
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    });
    const contentType = image.headers.get('content-type');
    if (contentType) headers.set('Content-Type', contentType);

    return new NextResponse(image.body, { headers });
  } catch (error) {
    console.error('Storage image retrieval failed:', error);
    return NextResponse.json({ error: 'Unable to load image' }, { status: 502 });
  }
}
