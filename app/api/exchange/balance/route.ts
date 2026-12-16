import { NextRequest, NextResponse } from 'next/server';
import { resolveSimulatedExchangeBalance } from '@/lib/primus-service';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const presetId = searchParams.get('preset') ?? 'coinbase-prime';
  const customParam = searchParams.get('customBalanceUSD');
  const customBalanceUSD =
    customParam !== null && customParam.trim() !== ''
      ? Number(customParam)
      : undefined;

  if (
    customBalanceUSD !== undefined &&
    (!Number.isFinite(customBalanceUSD) || customBalanceUSD < 0 || customBalanceUSD > 1e12)
  ) {
    return NextResponse.json(
      { error: 'customBalanceUSD must be a valid non-negative number.' },
      { status: 400 }
    );
  }

  const payload = resolveSimulatedExchangeBalance({
    exchangePresetId: presetId,
    customBalanceUSD,
  });

  return NextResponse.json(payload, {
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const presetId =
      typeof body?.exchangePresetId === 'string' ? body.exchangePresetId : 'coinbase-prime';
    const customBalanceUSD =
      typeof body?.customBalanceUSD === 'number' ? body.customBalanceUSD : undefined;

    if (
      customBalanceUSD !== undefined &&
      (!Number.isFinite(customBalanceUSD) || customBalanceUSD < 0 || customBalanceUSD > 1e12)
    ) {
      return NextResponse.json(
        { error: 'customBalanceUSD must be a valid non-negative number.' },
        { status: 400 }
      );
    }

    const payload = resolveSimulatedExchangeBalance({
      exchangePresetId: presetId,
      customBalanceUSD,
    });

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}
