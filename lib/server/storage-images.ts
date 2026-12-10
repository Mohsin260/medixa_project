import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { STORAGE_BUCKET } from '@/lib/storage';

interface StorageObjectLocation {
  bucket: string;
  key: string;
}

const IMAGE_ROUTE = '/api/storage/image';

function getSigningSecret(): string {
  const secret = process.env.AWS_SECRET_ACCESS_KEY;
  if (!secret) {
    throw new Error('AWS_SECRET_ACCESS_KEY is required to sign storage image URLs.');
  }
  return secret;
}

function isValidBucket(bucket: string): boolean {
  return /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket);
}

function isValidObjectKey(key: string): boolean {
  return (
    key.length > 0 &&
    key.length <= 1024 &&
    !key.startsWith('/') &&
    !key.includes('\\') &&
    !/[\u0000-\u001f\u007f]/.test(key) &&
    key.split('/').every((segment) => segment !== '.' && segment !== '..' && segment.length > 0)
  );
}

function signStorageObject(bucket: string, key: string): string {
  return createHmac('sha256', getSigningSecret())
    .update(`${bucket}/${key}`)
    .digest('hex');
}

function decodePathSegments(pathname: string): string[] | undefined {
  try {
    return pathname
      .split('/')
      .slice(1)
      .map((segment) => decodeURIComponent(segment));
  } catch {
    return undefined;
  }
}

function getStorageObjectLocation(value: string): StorageObjectLocation | undefined {
  let url: URL;
  try {
    url = new URL(value, 'https://medixa.invalid');
  } catch {
    return undefined;
  }

  if (url.pathname === IMAGE_ROUTE) {
    if (url.origin !== 'https://medixa.invalid') return undefined;
    const bucket = url.searchParams.get('bucket') || '';
    const key = url.searchParams.get('key') || '';
    return bucket === STORAGE_BUCKET && isValidObjectKey(key) ? { bucket, key } : undefined;
  }

  if (
    url.protocol !== 'https:' ||
    !url.hostname.endsWith('.aws.neon.tech') ||
    !url.hostname.includes('.storage.')
  ) {
    return undefined;
  }

  // Neon storage hosts change when the storage branch is recreated, so media
  // rows saved earlier keep pointing at the previous host. Serve those through
  // the signed proxy (which uses the bucket credentials configured now) instead
  // of handing the browser a stale presigned URL that expires after a week.
  const [bucket, ...keySegments] = decodePathSegments(url.pathname) || [];
  const key = keySegments.join('/');
  return bucket === STORAGE_BUCKET && isValidObjectKey(key)
    ? { bucket, key }
    : undefined;
}

export function getStorageImageUrlForObject(key: string, bucket = STORAGE_BUCKET): string {
  if (bucket !== STORAGE_BUCKET || !isValidObjectKey(key)) {
    throw new Error('Invalid storage image location.');
  }

  const signature = signStorageObject(bucket, key);
  const search = new URLSearchParams({
    bucket,
    key,
    signature,
  });
  return `${IMAGE_ROUTE}?${search.toString()}`;
}

export function getStorageImageUrl(value: string): string {
  const location = getStorageObjectLocation(value);
  return location
    ? getStorageImageUrlForObject(location.key, location.bucket)
    : value;
}

export function isValidStorageImageSignature(
  bucket: string,
  key: string,
  signature: string,
): boolean {
  if (!isValidBucket(bucket) || !isValidObjectKey(key) || !/^[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }

  const expected = Buffer.from(signStorageObject(bucket, key), 'hex');
  const actual = Buffer.from(signature, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
