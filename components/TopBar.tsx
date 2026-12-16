'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowRight, Loader2, LogOut, Wallet } from 'lucide-react';
import {
  formatChainName,
  truncateWalletAddress,
  useWallet,
} from '@/hooks/useWallet';
import { Logo } from './Logo';

export function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    address,
    chainId,
    isConnecting,
    isConnected,
    isChainMismatch,
    connect,
    disconnect,
    switchToBNBChain,
  } = useWallet();

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b ${
      active
        ? 'text-slate-900 border-blue-700'
        : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
    }`;

  const scrollToStudio = () => {
    if (pathname !== '/') {
      router.push('/#verify-studio');
      return;
    }
    const el = document.getElementById('verify-studio');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleConnectAndVerify = async () => {
    if (!isConnected) {
      await connect();
    }
    scrollToStudio();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <Link
          href="/"
          className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 rounded-sm"
          aria-label="Primus Proof of Assets Home"
        >
          <Logo variant="light" size="md" showText hideTextOnMobile />
        </Link>

        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7"
        >
          <Link href="/#problem" className={navLinkClass(false)}>
            Overview
          </Link>
          <Link href="/#how-it-works" className={navLinkClass(false)}>
            How It Works
          </Link>
          <Link href="/verify" className={navLinkClass(pathname === '/verify')}>
            Verify Proof
          </Link>
          <Link href="/contracts" className={navLinkClass(pathname === '/contracts')}>
            On-Chain Contract
          </Link>
        </nav>

        <div className="flex items-center shrink-0">
          {isConnected && address ? (
            <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs whitespace-nowrap shrink-0">
              <Wallet className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {truncateWalletAddress(address)}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              {isChainMismatch ? (
                <button
                  type="button"
                  onClick={switchToBNBChain}
                  className="font-medium text-amber-800 hover:text-amber-950 underline underline-offset-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Switch to BNB Chain
                </button>
              ) : (
                <span className="text-emerald-800 font-medium whitespace-nowrap">
                  {formatChainName(chainId)}
                </span>
              )}
              <span aria-hidden="true" className="text-slate-300">·</span>
              <button
                type="button"
                onClick={disconnect}
                className="inline-flex items-center gap-1 text-slate-600 hover:text-red-700 font-medium cursor-pointer whitespace-nowrap shrink-0"
                aria-label="Disconnect wallet"
              >
                <LogOut className="w-3 h-3" aria-hidden="true" />
                <span>Disconnect</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleConnectAndVerify}
              disabled={isConnecting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-70 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Connecting...</span>
                </>
              ) : (
                <>
                  <span>Connect &amp; Verify</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
