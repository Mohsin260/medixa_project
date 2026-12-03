import { NextRequest, NextResponse } from 'next/server';
import { connection } from 'next/server';
import { getJazzCashConfig, getJazzCashStatus } from '@/lib/payments/jazzcash';
import { isJazzCashEnabled } from '@/lib/payments/jazzcash-settings';

/**
 * Public, secret-free readiness check used by checkout to decide whether the
 * JazzCash option can be submitted. It reports missing variable names only.
 */
export async function GET(request: NextRequest) {
  await connection();

  try {
    const gatewayStatus = getJazzCashStatus(request.nextUrl.origin);
    const config = getJazzCashConfig(request.nextUrl.origin);
    const enabled = await isJazzCashEnabled();

    return NextResponse.json(
      {
        configured: Boolean(config),
        enabled,
        mode: config?.mode ?? gatewayStatus.mode,
        missing: config ? [] : gatewayStatus.missing,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('Failed to read JazzCash status:', error);
    return NextResponse.json(
      {
        configured: false,
        enabled: false,
        mode: 'sandbox',
        missing: ['JAZZCASH configuration is invalid'],
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
