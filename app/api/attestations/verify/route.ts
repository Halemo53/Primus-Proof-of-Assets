import { NextRequest, NextResponse } from 'next/server';
import { verifyProofInput } from '@/lib/primus-service';

export async function POST(req: NextRequest) {
  try {
    const rawText = await req.text();
    if (rawText.length > 100_000) {
      return NextResponse.json(
        { error: 'Proof payload exceeds 100KB limit.' },
        { status: 413 }
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON payload. Paste a complete Primus proof JSON object.' },
        { status: 400 }
      );
    }

    // If caller wrapped it in { proof: ... }, unwrap cleanly
    const payload =
      parsed &&
      typeof parsed === 'object' &&
      'proof' in parsed &&
      typeof (parsed as { proof: unknown }).proof === 'object'
        ? (parsed as { proof: unknown }).proof
        : parsed;

    const result = verifyProofInput(payload);

    return NextResponse.json(result, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to verify Primus proof payload.',
      },
      { status: 500 }
    );
  }
}
