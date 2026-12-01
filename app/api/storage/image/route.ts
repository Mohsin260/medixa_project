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
    return NextResponse.redirect(url, {
      status: 307,
      headers: {
        'Cache-Control': 'private, no-store',
        'Referrer-Policy': 'no-referrer',
      },
    });
  } catch (error) {
    console.error('Storage image signing failed:', error);
    return NextResponse.json({ error: 'Unable to load image' }, { status: 502 });
  }
}
