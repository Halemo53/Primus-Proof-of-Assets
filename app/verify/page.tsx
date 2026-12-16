import { Suspense } from 'react';
import { VerifyProofClient } from '@/components/VerifyProofClient';

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-6 py-16 text-sm text-slate-500">
          Loading verifier...
        </div>
      }
    >
      <VerifyProofClient />
    </Suspense>
  );
}
