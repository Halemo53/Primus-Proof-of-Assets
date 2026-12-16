import { NextRequest, NextResponse } from 'next/server';
import { ethers } from 'ethers';
import { generateProofOfAssets } from '@/lib/primus-service';
import type { TierId } from '@/lib/types';

const VALID_TIERS = new Set<TierId>(['bronze', 'silver', 'gold']);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const exchangePresetId =
      typeof body?.exchangePresetId === 'string' ? body.exchangePresetId : 'coinbase-prime';
    const tierId = body?.tierId as TierId;
    const userAddress =
      typeof body?.userAddress === 'string' ? body.userAddress.trim() : undefined;
    const customBalanceUSD =
      typeof body?.customBalanceUSD === 'number' ? body.customBalanceUSD : undefined;
    const preferLiveNetwork = Boolean(body?.preferLiveNetwork);

    if (!VALID_TIERS.has(tierId)) {
      return NextResponse.json(
        { error: 'Invalid asset tier. Must be bronze, silver, or gold.' },
        { status: 400 }
      );
    }

    if (userAddress && !ethers.utils.isAddress(userAddress)) {
      return NextResponse.json(
        { error: 'Invalid recipient EVM address format.' },
        { status: 400 }
      );
    }

    if (
      customBalanceUSD !== undefined &&
      (!Number.isFinite(customBalanceUSD) || customBalanceUSD < 0 || customBalanceUSD > 1e12)
    ) {
      return NextResponse.json(
        { error: 'Custom balance must be between $0 and $1,000,000,000,000.' },
        { status: 400 }
      );
    }

    const result = await generateProofOfAssets({
      exchangePresetId,
      tierId,
      userAddress,
      customBalanceUSD,
      preferLiveNetwork,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.message,
          code: result.code,
          thresholdUSD: result.thresholdUSD,
        },
        { status: result.code === 'INSUFFICIENT_ASSETS' ? 422 : 400 }
      );
    }

    return NextResponse.json(
      { proof: result.proof },
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate Primus zkTLS attestation.',
      },
      { status: 500 }
    );
  }
}
