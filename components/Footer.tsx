import Link from 'next/link';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white mt-24">
      <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <Logo variant="light" size="sm" showText />
          <p className="text-xs text-slate-500">
            Private, verifiable asset proofs powered by Primus zkTLS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
          <Link href="/#verify-studio" className="hover:text-orange-700 transition-colors whitespace-nowrap">
            Generate Proof
          </Link>
          <Link href="/verify" className="hover:text-orange-700 transition-colors whitespace-nowrap">
            Verify Proof
          </Link>
          <Link href="/contracts" className="hover:text-orange-700 transition-colors whitespace-nowrap">
            BNB Testnet Verifier
          </Link>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="text-slate-400 whitespace-nowrap">No exact balances stored</span>
        </div>
      </div>
    </footer>
  );
}
