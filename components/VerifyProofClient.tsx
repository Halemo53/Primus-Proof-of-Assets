'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { formatTimestamp, shortenHash } from '@/lib/tiers';
import type { PrimusProofPackage, VerificationResult } from '@/lib/types';
import { useProofHistory } from './ProofContext';
import { TierBadge } from './TierBadge';

function decodeShareToken(token: string): string | null {
  try {
    let base64 = token.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function VerifyProofClient() {
  const searchParams = useSearchParams();
  const { proofs } = useProofHistory();

  const initialToken = searchParams.get('proof');
  const initialDecoded = initialToken ? decodeShareToken(initialToken) : null;
  const initialText = (() => {
    if (!initialDecoded) return '';
    try {
      return JSON.stringify(JSON.parse(initialDecoded), null, 2);
    } catch {
      return initialDecoded;
    }
  })();

  const [proofInput, setProofInput] = useState<string>(initialText);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isGeneratingSample, setIsGeneratingSample] = useState<boolean>(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(
    initialToken && !initialDecoded
      ? 'The shared proof URL parameter could not be decoded.'
      : null
  );

  const runVerification = useCallback(async (rawJsonText: string) => {
    setParseError(null);
    setResult(null);

    if (!rawJsonText.trim()) {
      setParseError('Paste a Primus proof JSON payload or load one of your saved proofs.');
      return;
    }

    setIsVerifying(true);
    try {
      const res = await fetch('/api/attestations/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: rawJsonText,
      });
      const data = await res.json();
      if (!res.ok && !data.checks) {
        throw new Error(data.error || 'Verification request failed.');
      }
      setResult(data as VerificationResult);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Unable to parse or verify proof JSON.'
      );
    } finally {
      setIsVerifying(false);
    }
  }, []);

  useEffect(() => {
    if (!initialText) return;
    let cancelled = false;
    fetch('/api/attestations/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: initialText,
    })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data && 'valid' in data) {
          setResult(data as VerificationResult);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setParseError('Unable to verify shared proof.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialText]);

  const handleLoadSampleValid = async () => {
    setIsGeneratingSample(true);
    setParseError(null);
    try {
      const res = await fetch('/api/attestations/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exchangePresetId: 'coinbase-prime',
          tierId: 'silver',
          userAddress: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.proof) {
        throw new Error(data.error || 'Failed to generate sample proof.');
      }
      const formatted = JSON.stringify(data.proof, null, 2);
      setProofInput(formatted);
      await runVerification(formatted);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Failed to load sample proof.'
      );
    } finally {
      setIsGeneratingSample(false);
    }
  };

  const handleTamperTest = () => {
    if (!proofInput.trim()) {
      setParseError('Load or paste a valid proof first, then test tampering.');
      return;
    }
    try {
      const parsed = JSON.parse(proofInput) as PrimusProofPackage;
      if (parsed.attestation?.attConditions) {
        parsed.attestation.attConditions = parsed.attestation.attConditions.replace(
          /10000|1000|100000/,
          '9999999'
        );
      } else if (parsed.attestation) {
        parsed.attestation.timestamp = parsed.attestation.timestamp + 1;
      }
      const tampered = JSON.stringify(parsed, null, 2);
      setProofInput(tampered);
      runVerification(tampered);
    } catch {
      setParseError('Current input is not valid JSON.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Proof Studio</span>
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Verify a Primus Proof of Assets
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Paste any exported Primus zkTLS proof JSON or open a shared link to
            independently audit its Keccak256 digest, ECDSA attestor signature,
            threshold predicate, and zero-disclosure guarantee.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadSampleValid}
            disabled={isGeneratingSample}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            {isGeneratingSample ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
            )}
            <span>Load Sample Valid Proof</span>
          </button>

          <button
            type="button"
            onClick={handleTamperTest}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simulate Tampering</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Input textarea + saved proof loader */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="proof-json-input"
                className="text-sm font-semibold text-slate-900"
              >
                Proof JSON or Primus Attestation Payload
              </label>
              {proofInput && (
                <button
                  type="button"
                  onClick={() => {
                    setProofInput('');
                    setResult(null);
                    setParseError(null);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <textarea
              id="proof-json-input"
              rows={15}
              value={proofInput}
              onChange={(e) => setProofInput(e.target.value)}
              placeholder='Paste a PrimusProofPackage JSON object here ({ "version": "1.0", "proofHash": "0x...", "attestation": { ... } })'
              className="w-full rounded-lg border border-slate-300 bg-slate-950 text-slate-100 p-4 font-mono text-xs leading-relaxed focus:outline-none focus:border-orange-600 focus:ring-3 focus:ring-orange-500/35"
            />

            <div className="flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500">
                Verification runs stateless ECDSA recovery &amp; Solidity packing
              </span>

              <button
                type="button"
                onClick={() => runVerification(proofInput)}
                disabled={isVerifying}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-orange-500/35"
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                    <span>Verify Proof</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {proofs.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="text-xs font-semibold text-slate-900">
                Quick Load from Local Browser Proofs
              </div>
              <div className="space-y-2">
                {proofs.slice(0, 4).map((p) => (
                  <button
                    key={p.proofHash}
                    type="button"
                    onClick={() => {
                      const json = JSON.stringify(p, null, 2);
                      setProofInput(json);
                      runVerification(json);
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-orange-600 text-left text-xs transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-slate-900 shrink-0">
                        {p.tierName}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-600 truncate">{p.exchangeName}</span>
                    </div>
                    <span className="font-mono text-slate-500 tabular-nums shrink-0">
                      {shortenHash(p.proofHash, 8, 6)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Cryptographic Verification Report */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Cryptographic Verification Report
            </h2>

            {parseError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-4 flex items-start gap-2.5 text-xs text-red-900"
              >
                <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{parseError}</span>
              </div>
            )}

            {!result && !parseError && !isVerifying && (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center space-y-2">
                <ShieldCheck className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-800">
                  Waiting for proof payload
                </p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Paste a proof JSON on the left or click &quot;Load Sample Valid
                  Proof&quot; to inspect the full ECDSA &amp; privacy audit.
                </p>
              </div>
            )}

            {isVerifying && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 flex items-center justify-center gap-3 text-sm text-slate-700">
                <Loader2 className="w-5 h-5 text-orange-600 animate-spin" aria-hidden="true" />
                <span>Recomputing Keccak256 digest &amp; recovering signer...</span>
              </div>
            )}

            {result && !isVerifying && (
              <div className="space-y-6">
                {/* Explicit Status Banner */}
                <div
                  className={`rounded-xl border p-4 flex items-start gap-3 ${
                    result.valid
                      ? 'border-emerald-300 bg-emerald-50/80 text-emerald-950'
                      : 'border-red-300 bg-red-50/80 text-red-950'
                  }`}
                >
                  {result.valid ? (
                    <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div className="space-y-1">
                    <div className="text-sm font-bold">
                      {result.valid
                        ? 'Valid Primus zkTLS Proof'
                        : 'Proof Verification Failed'}
                    </div>
                    <p className="text-xs opacity-90">
                      {result.valid
                        ? 'All cryptographic integrity, attestor signature, predicate, and zero-disclosure checks passed.'
                        : result.error ||
                          'This payload was modified, signed by an unrecognized key, or failed privacy checks.'}
                    </p>
                  </div>
                </div>

                {result.valid && result.tierId && (
                  <TierBadge tierId={result.tierId} />
                )}

                {/* Attested Summary Metadata */}
                <dl className="divide-y divide-slate-100 text-xs">
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Computed Digest</dt>
                    <dd className="font-mono text-slate-900 tabular-nums">
                      {result.computedDigest ? shortenHash(result.computedDigest) : '—'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Recovered Signer</dt>
                    <dd className="font-mono text-slate-900 tabular-nums">
                      {result.recoveredSigner
                        ? shortenHash(result.recoveredSigner, 10, 8)
                        : 'Recovery failed'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Bound Recipient</dt>
                    <dd className="font-mono text-slate-900 tabular-nums">
                      {result.recipient ? shortenHash(result.recipient, 10, 8) : '—'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Attested Timestamp</dt>
                    <dd className="font-mono text-slate-900 tabular-nums">
                      {result.timestamp ? formatTimestamp(result.timestamp) : '—'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Exact Balance Exposed</dt>
                    <dd
                      className={`font-semibold ${
                        result.privacyPreserved ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {result.privacyPreserved ? 'No (Privacy Preserved)' : 'Audit Failed'}
                    </dd>
                  </div>
                </dl>

                {/* Individual Check Breakdown */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-900">
                    Verification Checklist
                  </div>
                  <div className="space-y-2.5">
                    {result.checks.map((check) => (
                      <div
                        key={check.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex items-start gap-2.5"
                      >
                        {check.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-xs font-semibold text-slate-900">
                            {check.label}
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed break-words">
                            {check.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
