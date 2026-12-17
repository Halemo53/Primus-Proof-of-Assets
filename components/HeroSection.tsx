'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowDown, ArrowRight, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { ASSET_TIERS } from '@/lib/tiers';
import type { TierId } from '@/lib/types';
import { useWallet } from '@/hooks/useWallet';
import { Logo } from './Logo';

export function HeroSection() {
  const [previewTier, setPreviewTier] = useState<TierId>('silver');
  const { isConnected, isConnecting, connect } = useWallet();

  const activeTier =
    ASSET_TIERS.find((t) => t.id === previewTier) ?? ASSET_TIERS[1];

  const handleStartFlow = async () => {
    if (!isConnected) {
      await connect();
    }
    const el = document.getElementById('verify-studio');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="border-b border-slate-200 bg-white">
      <div className="max-w-6xl mx-auto px-6 py-16 lg:py-22 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-3.5">
            <Logo variant="light" size="xl" showText={false} />
            <div className="flex flex-col text-xs font-medium text-slate-500">
              <span className="text-orange-700 font-semibold">Primus zkTLS Core SDK</span>
              <span>Zero-Knowledge Balance Attestations</span>
            </div>
          </div>

          <h1
            className="font-display font-bold tracking-tight text-slate-900 text-balance leading-[1.08]"
            style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
          >
            Prove your asset tier without exposing your balance.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
            Today, verifying financial standing forces a broken trade-off: hand over
            private bank statements and exact balances, or keep your data private
            and lose access. Primus zkTLS turns live Web2 HTTPS sessions into
            cryptographic proofs that verify only what matters.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={handleStartFlow}
              disabled={isConnecting}
              className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700 disabled:opacity-70 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-orange-500/35"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Connecting Wallet...</span>
                </>
              ) : (
                <>
                  <span>Connect &amp; Verify</span>
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>

            <Link
              href="/verify"
              className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-medium text-slate-700 hover:text-orange-700 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Verify an existing proof</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
            <span>Bronze ($1,000+)</span>
            <span aria-hidden="true">·</span>
            <span>Silver ($10,000+)</span>
            <span aria-hidden="true">·</span>
            <span>Gold ($100,000+)</span>
            <span aria-hidden="true">·</span>
            <span>BNB Chain &amp; Off-Chain Verifiable</span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-xl border border-slate-200 bg-slate-900 text-slate-100 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <span className="text-xs font-medium text-slate-300">
                Interactive Privacy Transformation
              </span>
              <div
                className="flex items-center gap-1 p-1 bg-slate-800 rounded-lg"
                role="group"
                aria-label="Preview tier threshold"
              >
                {ASSET_TIERS.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setPreviewTier(tier.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      previewTier === tier.id
                        ? 'bg-orange-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tier.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span>Web2 Exchange TLS Response (Stays Private)</span>
                </span>
                <span className="font-mono text-slate-500">GET /v1/account/balance</span>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-4 font-mono text-xs leading-relaxed">
                <div className="text-slate-500">{'{'}</div>
                <div className="pl-4 flex items-center justify-between gap-4">
                  <span>
                    <span className="text-slate-400">&quot;totalAssetsUSD&quot;: </span>
                    <span className="text-orange-300 blur-[4px] select-none" aria-label="Redacted private balance">
                      18432.55
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <EyeOff className="w-3 h-3" aria-hidden="true" />
                    <span>Redacted</span>
                  </span>
                </div>
                <div className="pl-4 text-slate-500">
                  &quot;accountId&quot;: &quot;0xabc84f...1f9a&quot;,
                </div>
                <div className="pl-4 text-slate-500">
                  &quot;timestamp&quot;: 1730000000
                </div>
                <div className="text-slate-500">{'}'}</div>
              </div>
            </div>

            <motion.div
              key={previewTier}
              initial={{ opacity: 0.6, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-3 pt-1"
            >
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5 font-medium text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Signed Primus zkTLS Attestation (Public Output)</span>
                </span>
                <span className="font-mono text-slate-400">ECDSA Verified</span>
              </div>

              <div className="rounded-lg border border-slate-700/80 bg-slate-800/70 p-4 font-mono text-xs space-y-1.5">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">parsePath</span>
                  <span className="text-slate-100">$.totalAssetsUSD</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">attCondition</span>
                  <span className="text-orange-300 tabular-nums">
                    &gt;= ${activeTier.thresholdUSD.toLocaleString('en-US')}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">verifiedTier</span>
                  <span className="text-white font-semibold">{activeTier.label}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">exactBalanceExposed</span>
                  <span className="text-emerald-400">false</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
