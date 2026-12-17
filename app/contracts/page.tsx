'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Copy, FileCode2, ShieldCheck } from 'lucide-react';
import {
  BNB_TESTNET_CONFIG,
  PRIMUS_VERIFIER_SOLIDITY_SOURCE,
} from '@/lib/solidity-contract';
import { shortenHash } from '@/lib/tiers';
import { useProofHistory } from '@/components/ProofContext';

export default function ContractsPage() {
  const { latestProof } = useProofHistory();
  const [copiedSource, setCopiedSource] = useState(false);
  const [copiedCalldata, setCopiedCalldata] = useState(false);

  const handleCopySource = async () => {
    try {
      await navigator.clipboard.writeText(PRIMUS_VERIFIER_SOLIDITY_SOURCE);
      setCopiedSource(true);
      setTimeout(() => setCopiedSource(false), 1800);
    } catch {}
  };

  const tierEnumIndex =
    latestProof?.tierId === 'gold'
      ? 3
      : latestProof?.tierId === 'silver'
      ? 2
      : latestProof?.tierId === 'bronze'
      ? 1
      : 2;

  const formattedCalldata = latestProof
    ? JSON.stringify(
        {
          function: 'submitProofOfAssets(Attestation,uint8)',
          args: {
            attestation: latestProof.attestation,
            claimedTier: tierEnumIndex,
          },
        },
        null,
        2
      )
    : null;

  const handleCopyCalldata = async () => {
    if (!formattedCalldata) return;
    try {
      await navigator.clipboard.writeText(formattedCalldata);
      setCopiedCalldata(true);
      setTimeout(() => setCopiedCalldata(false), 1800);
    } catch {}
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-12 space-y-10">
      <div className="border-b border-slate-200 pb-6 space-y-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Proof Studio</span>
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          On-Chain BNB Chain Testnet Verifier
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Verify Primus Proof of Assets attestations directly on BNB Smart Chain
          Testnet using Primus&apos;s <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">IPrimusZKTLS</code>{' '}
          attestation verifier interface and Solidity Keccak256 packing.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
          <div className="text-xs text-slate-500">Target Network</div>
          <div className="text-sm font-semibold text-slate-900">
            {BNB_TESTNET_CONFIG.chainName}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
          <div className="text-xs text-slate-500">Chain ID</div>
          <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
            {BNB_TESTNET_CONFIG.chainId}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
          <div className="text-xs text-slate-500">Primus Verifier Interface</div>
          <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
            {shortenHash(BNB_TESTNET_CONFIG.primusVerifierAddress, 8, 6)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
          <div className="text-xs text-slate-500">Replay Protection</div>
          <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>consumedProofs[hash]</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <FileCode2 className="w-4 h-4 text-orange-600" aria-hidden="true" />
              <span className="font-mono">contracts/PrimusAssetTierVerifier.sol</span>
            </div>
            <button
              type="button"
              onClick={handleCopySource}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors cursor-pointer"
            >
              {copiedSource ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Solidity</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-5 bg-slate-950 text-slate-200 text-xs font-mono overflow-x-auto leading-relaxed max-h-[540px]">
            {PRIMUS_VERIFIER_SOLIDITY_SOURCE}
          </pre>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Contract Tuple Preview
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Every attestation generated in the studio uses the exact{' '}
              <code className="bg-slate-100 px-1 py-0.5 rounded">abi.encodePacked</code>{' '}
              field order verified by <code className="bg-slate-100 px-1 py-0.5 rounded">encodeAttestation</code>{' '}
              in Solidity.
            </p>

            {formattedCalldata ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">
                    Latest Proof ({latestProof?.tierName})
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCalldata}
                    className="inline-flex items-center gap-1 text-orange-700 hover:text-orange-800 font-medium cursor-pointer"
                  >
                    {copiedCalldata ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy Calldata JSON</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="rounded-lg bg-slate-950 text-slate-200 p-4 text-[11px] font-mono overflow-x-auto max-h-80 leading-relaxed">
                  {formattedCalldata}
                </pre>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center space-y-3">
                <p className="text-xs text-slate-600">
                  Generate a proof in the studio first to inspect its exact Solidity
                  struct tuple here.
                </p>
                <Link
                  href="/#verify-studio"
                  className="inline-flex items-center px-3.5 py-2 text-xs font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700 transition-colors"
                >
                  Go to Proof Studio
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
