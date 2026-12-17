import { KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';

export function ProblemSolutionSection() {
  return (
    <section id="problem" className="max-w-6xl mx-auto px-6 py-20 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-3">
          <p className="text-xs font-medium text-orange-700">
            The Verification Dilemma
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Stop choosing between financial privacy and cryptographic proof.
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Whether onboarding to an institutional desk, qualifying for credit, or
            gating high-value governance, Web2 balances remain trapped behind opaque
            APIs and invasive screenshots.
          </p>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>Without zkTLS</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sharing API read-keys, PDF bank statements, or wallet links exposes
              your exact net worth, counterparty history, and asset composition—or
              forces verifiers to trust easily forged screenshots.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>With Primus zkTLS</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Primus attests directly to the TLS session from your exchange API,
              evaluates <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">$.totalAssetsUSD &gt;= threshold</code>,
              and outputs a signed proof revealing only your qualified tier.
            </p>
          </div>
        </div>
      </div>

      <div id="how-it-works" className="pt-12 border-t border-slate-200 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-orange-700 mb-1.5">
              Architecture
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              How Primus Proof of Assets works
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Powered by @primuslabs/zktls-core-sdk · Solidity-packed Keccak256 attestations
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <div className="text-xs font-mono font-medium text-orange-700">01. Capture TLS</div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Authenticated Web2 Request
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">PrimusCoreTLS.generateRequestParams</code>{' '}
              targets the exchange balance endpoint with JSONPath extraction pinned to{' '}
              <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">$.totalAssetsUSD</code>.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <div className="text-xs font-mono font-medium text-orange-700">02. Evaluate Predicate</div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Threshold Zero-Knowledge Check
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              The attestor verifies the TLS data authenticity and checks whether the
              balance satisfies Bronze ($1k), Silver ($10k), or Gold ($100k) without
              writing the exact figure to the proof.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <div className="text-xs font-mono font-medium text-orange-700">03. Verify Anywhere</div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Portable ECDSA Attestation
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              The resulting proof hash and secp256k1 signature can be checked
              instantly in our Verify Proof page or submitted directly to the BNB
              Chain Testnet Solidity verifier.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-900 text-slate-100 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <KeyRound className="w-5 h-5 text-orange-400 shrink-0" aria-hidden="true" />
            <p className="text-xs sm:text-sm text-slate-300">
              Session tokens and exact USD balances are excluded from every generated proof artifact.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400 whitespace-nowrap shrink-0">
            parseType: json · parsePath: $.totalAssetsUSD
          </span>
        </div>
      </div>
    </section>
  );
}
