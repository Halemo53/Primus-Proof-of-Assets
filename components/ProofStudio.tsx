'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  ASSET_TIERS,
  EXCHANGE_PRESETS,
  formatTimestamp,
  formatUSD,
  shortenHash,
} from '@/lib/tiers';
import type {
  ExchangeBalancePayload,
  PrimusProofPackage,
  TierId,
  VerificationResult,
} from '@/lib/types';
import {
  formatChainName,
  truncateWalletAddress,
  useWallet,
} from '@/hooks/useWallet';
import { useProofHistory } from './ProofContext';
import { TierBadge } from './TierBadge';
import { Logo } from './Logo';

const EVM_ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;

function encodeShareToken(proof: PrimusProofPackage): string {
  const json = JSON.stringify(proof);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function ProofStudio() {
  const { proofs, addProof, removeProof, clearProofs } = useProofHistory();
  const {
    address: walletAddress,
    chainId,
    isConnecting: isWalletConnecting,
    error: walletError,
    isConnected: isWalletConnected,
    hasProvider,
    isChainMismatch,
    connect: connectWallet,
    disconnect: disconnectWallet,
    switchToBNBChain,
  } = useWallet();

  // Step 1: Exchange simulation state
  const [selectedPresetId, setSelectedPresetId] = useState<string>('coinbase-prime');
  const [useCustomBalance, setUseCustomBalance] = useState<boolean>(false);
  const [customBalanceInput, setCustomBalanceInput] = useState<string>('24500');
  const [demoEmail, setDemoEmail] = useState<string>('treasury@primus-demo.io');
  const [isConnectingExchange, setIsConnectingExchange] = useState<boolean>(false);
  const [exchangeData, setExchangeData] = useState<ExchangeBalancePayload | null>(null);
  const [hideExactBalance, setHideExactBalance] = useState<boolean>(false);

  // Step 2: Threshold & Recipient state
  const [selectedTier, setSelectedTier] = useState<TierId>('silver');
  const [manualAddress, setManualAddress] = useState<string>('');

  // Step 3 & 4: Attestation generation & verification state
  const [isProving, setIsProving] = useState<boolean>(false);
  const [provingStep, setProvingStep] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [generatedProof, setGeneratedProof] = useState<PrimusProofPackage | null>(null);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [copiedAction, setCopiedAction] = useState<string | null>(null);
  const [attestorAddr, setAttestorAddr] = useState<string>('');

  const effectiveRecipientAddress =
    isWalletConnected && walletAddress ? walletAddress : manualAddress.trim();
  const isRecipientAddressValid = EVM_ADDRESS_REGEX.test(effectiveRecipientAddress);

  useEffect(() => {
    fetch('/api/attestations/health')
      .then((res) => res.json())
      .then((data) => {
        if (data?.sandboxAttestorAddress) {
          setAttestorAddr(data.sandboxAttestorAddress);
        }
      })
      .catch(() => {});
  }, []);

  const performExchangeFetch = async () => {
    setIsConnectingExchange(true);
    setErrorMessage(null);
    setGeneratedProof(null);
    setVerification(null);

    try {
      const customNum = useCustomBalance ? Number(customBalanceInput) : undefined;
      if (useCustomBalance && (!Number.isFinite(customNum) || (customNum ?? -1) < 0)) {
        setErrorMessage('Enter a valid non-negative USD balance to simulate.');
        setIsConnectingExchange(false);
        return;
      }

      const res = await fetch('/api/exchange/balance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exchangePresetId: selectedPresetId,
          customBalanceUSD: customNum,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to connect simulated exchange.');
      }
      setExchangeData(data);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to fetch exchange balance.'
      );
    } finally {
      setIsConnectingExchange(false);
    }
  };

  const handleConnectExchange = async () => {
    if (!isWalletConnected) {
      const connectedAddr = await connectWallet();
      // If a wallet provider exists and the user rejected/has pending prompt, halt before fetching;
      // if no EIP-1193 wallet is installed, allow continuing with manual fallback.
      if (hasProvider && !connectedAddr) {
        return;
      }
    }
    await performExchangeFetch();
  };

  const handleSelectPreset = async (presetId: string) => {
    setSelectedPresetId(presetId);
    setUseCustomBalance(false);
    setErrorMessage(null);
    setGeneratedProof(null);
    setVerification(null);

    if (exchangeData) {
      setIsConnectingExchange(true);
      try {
        const res = await fetch('/api/exchange/balance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ exchangePresetId: presetId }),
        });
        const data = await res.json();
        if (res.ok) {
          setExchangeData(data);
        }
      } finally {
        setIsConnectingExchange(false);
      }
    }
  };

  const handleGenerateAndVerify = async () => {
    if (!exchangeData) {
      setErrorMessage('Connect a simulated exchange account in Step 01 first.');
      return;
    }

    if (!isRecipientAddressValid) {
      setErrorMessage(
        'Connect a Web3 wallet or enter a valid 0x EVM recipient address before generating a proof.'
      );
      return;
    }

    setIsProving(true);
    setProvingStep(1);
    setErrorMessage(null);
    setGeneratedProof(null);
    setVerification(null);

    try {
      await new Promise((r) => setTimeout(r, 180));
      setProvingStep(2);

      const genRes = await fetch('/api/attestations/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exchangePresetId: exchangeData.exchangeId,
          tierId: selectedTier,
          userAddress: effectiveRecipientAddress,
          customBalanceUSD: useCustomBalance ? Number(customBalanceInput) : undefined,
        }),
      });

      const genData = await genRes.json();
      if (!genRes.ok) {
        throw new Error(genData.error || 'Attestation generation rejected.');
      }

      setProvingStep(3);
      await new Promise((r) => setTimeout(r, 180));
      setProvingStep(4);

      const verifyRes = await fetch('/api/attestations/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(genData.proof),
      });
      const verifyData = (await verifyRes.json()) as VerificationResult;

      if (!verifyRes.ok || !verifyData.valid) {
        throw new Error(
          verifyData.error || 'Generated attestation failed verification checks.'
        );
      }

      setGeneratedProof(genData.proof);
      setVerification(verifyData);
      addProof(genData.proof);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to generate zkTLS proof.'
      );
    } finally {
      setIsProving(false);
      setProvingStep(0);
    }
  };

  const copyWithFeedback = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAction(key);
      setTimeout(() => setCopiedAction(null), 1800);
    } catch {
      // Clipboard blocked in some contexts
    }
  };

  const handleShareProof = (proof: PrimusProofPackage) => {
    const token = encodeShareToken(proof);
    const shareUrl = `${window.location.origin}/verify?proof=${token}`;
    copyWithFeedback(`share-${proof.proofHash}`, shareUrl);
  };

  const handleDownloadJson = (proof: PrimusProofPackage) => {
    const blob = new Blob([JSON.stringify(proof, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `primus-proof-${proof.tierId}-${proof.proofHash.slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const currentTier = ASSET_TIERS.find((t) => t.id === selectedTier) ?? ASSET_TIERS[1];

  return (
    <section id="verify-studio" className="max-w-6xl mx-auto px-6 py-16 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-blue-700">
            Interactive Verification Studio
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Generate your Proof of Assets
          </h2>
        </div>
        {attestorAddr && (
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Sandbox Attestor: {shortenHash(attestorAddr, 8, 6)}
          </div>
        )}
      </div>

      {/* Inline Wallet Status & Alerts */}
      {!hasProvider && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950"
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              No Web3 wallet detected. Please install MetaMask or another EIP-1193
              wallet. You can still enter a manual address fallback below.
            </span>
          </div>
          <a
            href="https://metamask.io/download/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Install MetaMask</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      )}

      {hasProvider && walletError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-center justify-between gap-3 text-xs text-amber-950"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>{walletError}</span>
          </div>
          {!isWalletConnected && (
            <button
              type="button"
              onClick={() => connectWallet()}
              className="px-3 py-1.5 font-semibold text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Retry Connect
            </button>
          )}
        </div>
      )}

      {isChainMismatch && (
        <div
          role="alert"
          className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-900"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
            <span>
              Wallet is currently on <strong>{formatChainName(chainId)}</strong>.
              Switch to BNB Smart Chain (Chain ID 56 / <code className="font-mono">0x38</code>) for
              BNB Chain attestation binding.
            </span>
          </div>
          <button
            type="button"
            onClick={switchToBNBChain}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Switch to BNB Chain
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: Steps 01 & 02 */}
        <div className="lg:col-span-7 space-y-8">
          {/* Step 01: Simulated Exchange Account */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-blue-700 font-medium">
                  01. Web2 Account Simulation
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                  Connect an Exchange Account
                </h3>
              </div>
              {exchangeData && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Session Active</span>
                </span>
              )}
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-700">
                Select Demo Institution Preset
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {EXCHANGE_PRESETS.map((preset) => {
                  const active = !useCustomBalance && selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-blue-700 bg-blue-50/50'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {preset.name}
                        </span>
                        <span className="font-mono text-xs font-medium text-slate-700 tabular-nums shrink-0">
                          {formatUSD(preset.defaultBalanceUSD)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {preset.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Simulated Login Credentials & Custom Balance Override */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div className="space-y-1.5">
                <label
                  htmlFor="exchange-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Simulated Account Login
                </label>
                <input
                  id="exchange-email"
                  type="email"
                  value={demoEmail}
                  onChange={(e) => setDemoEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="custom-balance"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Custom Balance (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseCustomBalance((v) => !v)}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    {useCustomBalance ? 'Use Preset' : 'Override USD'}
                  </button>
                </div>
                <input
                  id="custom-balance"
                  type="number"
                  min={0}
                  step="100"
                  disabled={!useCustomBalance}
                  value={customBalanceInput}
                  onChange={(e) => setCustomBalanceInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>
                  {isWalletConnected
                    ? 'Wallet connected · OAuth token stays server-side'
                    : hasProvider
                    ? 'Connects your EIP-1193 wallet first, then simulates login'
                    : 'Manual fallback mode · OAuth token stays server-side'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleConnectExchange}
                disabled={isConnectingExchange || isWalletConnecting}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isWalletConnecting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Connecting Wallet...</span>
                  </>
                ) : isConnectingExchange ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Fetching Balance...</span>
                  </>
                ) : exchangeData ? (
                  <>
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Refresh Balance JSON</span>
                  </>
                ) : (
                  <span>Simulate Login &amp; Fetch Balance</span>
                )}
              </button>
            </div>

            {/* Simulated Balance JSON Response */}
            {exchangeData && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-500">
                    <span className="font-medium text-slate-800">{exchangeData.exchange}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span className="font-mono">GET {exchangeData.endpointUrl}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHideExactBalance((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    {hideExactBalance ? (
                      <>
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reveal Local Balance</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Mask Balance</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="rounded-lg bg-slate-950 text-slate-200 p-4 text-xs font-mono overflow-x-auto leading-relaxed">
{JSON.stringify(
  {
    totalAssetsUSD: hideExactBalance ? '••••••••' : exchangeData.totalAssetsUSD,
    accountId: exchangeData.accountId,
    currency: exchangeData.currency,
    timestamp: exchangeData.timestamp,
  },
  null,
  2
)}
                </pre>
              </div>
            )}
          </div>

          {/* Step 02: Select Threshold Tier & Recipient Wallet */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <div>
              <div className="text-xs font-mono text-blue-700 font-medium">
                02. Zero-Knowledge Predicate
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                Choose Asset Verification Tier
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ASSET_TIERS.map((tier) => {
                const isSelected = selectedTier === tier.id;
                const meetsLocally = exchangeData
                  ? exchangeData.totalAssetsUSD >= tier.thresholdUSD
                  : null;

                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      setSelectedTier(tier.id);
                      setErrorMessage(null);
                    }}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                      isSelected
                        ? 'border-blue-700 bg-blue-50/60'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-slate-900">
                        {tier.name}
                      </span>
                      <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                        &gt;= ${(tier.thresholdUSD / 1000).toFixed(0)}k
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-snug">
                      {tier.useCase}
                    </p>
                    {meetsLocally !== null && (
                      <div
                        className={`text-[11px] font-medium pt-1 ${
                          meetsLocally ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {meetsLocally ? 'Eligible locally' : 'Below threshold'}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="recipient-address"
                  className="text-xs font-medium text-slate-700 flex items-center gap-1.5"
                >
                  <Wallet className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>
                    {isWalletConnected
                      ? 'Bound Recipient EVM Address (Connected Wallet)'
                      : 'Bound Recipient EVM Address — Manual address (fallback)'}
                  </span>
                </label>

                {isWalletConnected && walletAddress ? (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-emerald-700 font-medium">
                      {truncateWalletAddress(walletAddress)} · {formatChainName(chainId)}
                    </span>
                    <button
                      type="button"
                      onClick={disconnectWallet}
                      className="text-slate-500 hover:text-red-700 font-medium cursor-pointer"
                    >
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => connectWallet()}
                    disabled={isWalletConnecting}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                  >
                    {isWalletConnecting ? 'Connecting...' : 'Connect MetaMask'}
                  </button>
                )}
              </div>

              <input
                id="recipient-address"
                type="text"
                readOnly={isWalletConnected}
                value={effectiveRecipientAddress}
                onChange={(e) => {
                  if (!isWalletConnected) {
                    setManualAddress(e.target.value);
                  }
                }}
                placeholder="0x71C7656EC7ab88b098defB751B7401B5f6d8976F"
                className={`w-full px-3 py-2 text-xs sm:text-sm font-mono rounded-lg border focus:outline-none ${
                  isWalletConnected
                    ? 'border-slate-200 bg-slate-100 text-slate-700 cursor-not-allowed'
                    : manualAddress.trim() && !isRecipientAddressValid
                    ? 'border-red-400 bg-white text-slate-900 focus:border-red-600'
                    : 'border-slate-300 bg-white text-slate-900 focus:border-blue-700'
                }`}
              />

              {!isWalletConnected && manualAddress.trim() !== '' && !isRecipientAddressValid && (
                <p className="text-xs text-red-700">
                  Enter a valid 42-character EVM address matching <code className="font-mono">0x[40 hex chars]</code>.
                </p>
              )}
              {!isWalletConnected && manualAddress.trim() === '' && (
                <p className="text-xs text-slate-500">
                  Connect your Web3 wallet above or enter a manual <code className="font-mono">0x...</code> address to enable proof generation.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="text-xs text-slate-500">
                Predicate:{' '}
                <code className="font-mono text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                  $.totalAssetsUSD &gt;= {currentTier.thresholdUSD}
                </code>
              </div>

              <button
                type="button"
                onClick={handleGenerateAndVerify}
                disabled={isProving || !exchangeData || !isRecipientAddressValid}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isProving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Generating zkTLS Proof...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Generate &amp; Verify Proof</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right column: Live Execution & Verified Success Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <div>
              <div className="text-xs font-mono text-blue-700 font-medium">
                03. Cryptographic Output
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                Verified Asset Tier Card
              </h3>
            </div>

            {/* Idle empty state */}
            {!isProving && !errorMessage && !generatedProof && (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-6 space-y-3 text-center">
                <Lock className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-800">
                    No attestation generated yet
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Connect your wallet and simulated exchange account on the left,
                    select Bronze, Silver, or Gold, and generate a Primus zkTLS proof.
                  </p>
                </div>
              </div>
            )}

            {/* Proving progress */}
            {isProving && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Loader2 className="w-4 h-4 text-blue-700 animate-spin" aria-hidden="true" />
                  <span>Executing Primus zkTLS Pipeline</span>
                </div>
                <ol className="space-y-2 text-xs text-slate-600">
                  {[
                    'PrimusCoreTLS.generateRequestParams($.totalAssetsUSD)',
                    'Evaluating threshold predicate against TLS response',
                    'Packing Keccak256 digest & ECDSA attestor signature',
                    'Running independent verification via /api/attestations/verify',
                  ].map((label, index) => {
                    const stepNum = index + 1;
                    const done = provingStep > stepNum;
                    const active = provingStep === stepNum;
                    return (
                      <li key={label} className="flex items-center gap-2">
                        {done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                        ) : active ? (
                          <Loader2 className="w-3.5 h-3.5 text-blue-700 animate-spin shrink-0" aria-hidden="true" />
                        ) : (
                          <span className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0" />
                        )}
                        <span className={done || active ? 'text-slate-900 font-medium' : 'text-slate-400'}>
                          {label}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {/* Error state (e.g. insufficient balance) */}
            {errorMessage && !isProving && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-2"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-red-900">
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
                  <span>Attestation Rejected</span>
                </div>
                <p className="text-xs text-red-800 leading-relaxed">{errorMessage}</p>
              </div>
            )}

            {/* Success Card */}
            <AnimatePresence mode="wait">
              {generatedProof && verification && !isProving && (
                <motion.div
                  key={generatedProof.proofHash}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-5"
                >
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Logo variant="light" size="sm" showText={false} />
                      <span className="text-xs font-semibold text-slate-900">
                        Primus Proof of Assets
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      Attestation Certificate
                    </span>
                  </div>

                  <TierBadge tierId={generatedProof.tierId} />

                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-900">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                      <span>ECDSA Signature &amp; Privacy Verified</span>
                    </span>
                    <span className="font-mono text-[11px] text-emerald-800">
                      {generatedProof.mode === 'primus-live-network'
                        ? 'Primus Live'
                        : 'Sandbox Attestor'}
                    </span>
                  </div>

                  {/* Metadata Table */}
                  <dl className="divide-y divide-slate-100 text-xs">
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Proof Hash</dt>
                      <dd className="flex items-center gap-1.5 font-mono text-slate-900 tabular-nums">
                        <span>{shortenHash(generatedProof.proofHash)}</span>
                        <button
                          type="button"
                          onClick={() =>
                            copyWithFeedback('hash', generatedProof.proofHash)
                          }
                          className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                          aria-label="Copy proof hash"
                        >
                          {copiedAction === 'hash' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </dd>
                    </div>

                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Bound Recipient</dt>
                      <dd className="font-mono text-slate-900 tabular-nums">
                        {shortenHash(generatedProof.attestation.recipient, 8, 6)}
                      </dd>
                    </div>

                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Timestamp</dt>
                      <dd className="font-mono text-slate-900 tabular-nums">
                        {formatTimestamp(generatedProof.issuedAt)}
                      </dd>
                    </div>

                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Attestor Signer</dt>
                      <dd className="font-mono text-slate-900 tabular-nums">
                        {shortenHash(generatedProof.attestorAddress, 8, 6)}
                      </dd>
                    </div>

                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Exact Balance Exposed</dt>
                      <dd className="font-semibold text-emerald-700">
                        No (Redacted)
                      </dd>
                    </div>
                  </dl>

                  {/* Privacy Diff */}
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs">
                    <div className="font-medium text-slate-800">
                      What verifiers see vs. what stays private
                    </div>
                    <div className="text-slate-600 space-y-1">
                      <div>
                        <span className="font-medium text-slate-900">Disclosed: </span>
                        <span className="font-mono">
                          {generatedProof.publicClaim.statement} ({generatedProof.tierName})
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-slate-900">Hidden: </span>
                        <span>
                          Exact USD balance, asset breakdown, session token
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Share & Export Actions */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleShareProof(generatedProof)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {copiedAction === `share-${generatedProof.proofHash}` ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Share Link Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Share Proof Link</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        copyWithFeedback(
                          'json',
                          JSON.stringify(generatedProof, null, 2)
                        )
                      }
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {copiedAction === 'json' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span>JSON Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy Proof JSON</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadJson(generatedProof)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download JSON</span>
                    </button>

                    <Link
                      href={`/verify?proof=${encodeShareToken(generatedProof)}`}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap"
                    >
                      <span>Open in Verifier</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Saved Demo Proofs in localStorage */}
      {proofs.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Saved Demo Proofs (Local Browser History)
              </h3>
              <p className="text-xs text-slate-500">
                Stored locally in your browser without exposing your underlying balance.
              </p>
            </div>
            <button
              type="button"
              onClick={clearProofs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">Verified Tier</th>
                  <th className="py-2.5 pr-4 font-medium">Source Account</th>
                  <th className="py-2.5 pr-4 font-medium">Proof Hash</th>
                  <th className="py-2.5 pr-4 font-medium">Issued</th>
                  <th className="py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {proofs.map((item) => (
                  <tr key={item.proofHash} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <TierBadge tierId={item.tierId} compact />
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{item.exchangeName}</td>
                    <td className="py-3 pr-4 font-mono text-slate-700 tabular-nums">
                      {shortenHash(item.proofHash)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {formatTimestamp(item.issuedAt)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => handleShareProof(item)}
                        className="text-blue-700 hover:text-blue-900 font-medium cursor-pointer"
                      >
                        {copiedAction === `share-${item.proofHash}` ? 'Copied' : 'Share'}
                      </button>
                      <Link
                        href={`/verify?proof=${encodeShareToken(item)}`}
                        className="text-slate-700 hover:text-slate-900 font-medium"
                      >
                        Verify
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeProof(item.proofHash)}
                        className="text-slate-400 hover:text-red-700 cursor-pointer"
                        aria-label="Remove proof"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
