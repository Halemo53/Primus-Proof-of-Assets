import { NextResponse } from 'next/server';
import { getAttestorMetadata } from '@/lib/primus-service';

export async function GET() {
  const metadata = getAttestorMetadata();
  return NextResponse.json(metadata, {
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}
