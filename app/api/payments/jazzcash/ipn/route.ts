import { NextRequest, NextResponse } from 'next/server';
import { buildIpnAcknowledgement, getJazzCashConfig } from '@/lib/payments/jazzcash';
import { readJazzCashFields } from '@/lib/payments/jazzcash-http';
import { processJazzCashNotification } from '@/lib/payments/jazzcash-processor';

async function handleIpn(request: NextRequest) {
  const fields = await readJazzCashFields(request);
  const result = await processJazzCashNotification(fields, 'ipn');
  const config = getJazzCashConfig(request.nextUrl.origin);

  if (result.outcome === 'invalid') {
    return NextResponse.json(
      { ok: false, error: 'Invalid JazzCash signature.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  if (result.outcome === 'not_configured') {
    return NextResponse.json(
      { ok: false, error: 'JazzCash is not configured.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const acknowledgement = config
    ? buildIpnAcknowledgement(config.integritySalt)
    : { pp_ResponseCode: '000', pp_ResponseMessage: 'IPN received' };

  return NextResponse.json(
    {
      ok: result.outcome === 'paid' || result.outcome === 'pending' || result.outcome === 'failed',
      outcome: result.outcome,
      ...acknowledgement,
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(request: NextRequest) {
  return handleIpn(request);
}

export async function GET(request: NextRequest) {
  return handleIpn(request);
}
