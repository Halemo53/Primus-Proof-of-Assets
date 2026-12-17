'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type { Eip1193Provider, Eip6963ProviderDetail } from '@/types/ethereum';

export const BNB_CHAIN_ID_HEX = '0x38';

const BNB_CHAIN_PARAMS = {
  chainId: BNB_CHAIN_ID_HEX,
  chainName: 'BNB Smart Chain',
  nativeCurrency: {
    name: 'BNB',
    symbol: 'BNB',
    decimals: 18,
  },
  rpcUrls: ['https://bsc-dataseed.binance.org/'],
  blockExplorerUrls: ['https://bscscan.com/'],
};

interface ToastState {
  id: number;
  variant: 'info' | 'warning' | 'success';
  message: string;
}

export interface WalletContextValue {
  address: string | null;
  chainId: string | null;
  isConnecting: boolean;
  error: string | null;
  isConnected: boolean;
  hasProvider: boolean;
  isChainMismatch: boolean;
  connect: () => Promise<string | null>;
  disconnect: () => void;
  switchToBNBChain: () => Promise<boolean>;
  clearError: () => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

// Module-level EIP-6963 registry to avoid window.ethereum multi-wallet collisions
const discoveredEip6963Providers: Eip6963ProviderDetail[] = [];

function resolveInjectedProvider(): Eip1193Provider | undefined {
  if (typeof window === 'undefined') return undefined;

  if (discoveredEip6963Providers.length > 0) {
    const metamask = discoveredEip6963Providers.find(
      (item) =>
        item.info.rdns === 'io.metamask' ||
        item.info.name.toLowerCase().includes('metamask') ||
        item.provider.isMetaMask
    );
    if (metamask) return metamask.provider;
    return discoveredEip6963Providers[0].provider;
  }

  try {
    const eth = window.ethereum;
    if (!eth) return undefined;
    if (Array.isArray(eth.providers) && eth.providers.length > 0) {
      const metamask = eth.providers.find((p) => p && p.isMetaMask);
      return metamask ?? eth.providers[0];
    }
    return eth;
  } catch {
    return undefined;
  }
}

function extractRpcErrorCode(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const record = err as {
    code?: unknown;
    data?: { originalError?: { code?: unknown } };
  };
  if (typeof record.code === 'number') return record.code;
  if (typeof record.data?.originalError?.code === 'number') {
    return record.data.originalError.code;
  }
  return undefined;
}

function subscribeProviderAvailability(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleEip6963 = (event: Event) => {
    const customEvent = event as CustomEvent<Eip6963ProviderDetail>;
    const detail = customEvent.detail;
    if (detail?.provider && detail?.info?.uuid) {
      const exists = discoveredEip6963Providers.some(
        (p) => p.info.uuid === detail.info.uuid
      );
      if (!exists) {
        discoveredEip6963Providers.push(detail);
        callback();
      }
    }
  };

  window.addEventListener('ethereum#initialized', callback);
  window.addEventListener('eip6963:announceProvider', handleEip6963);
  try {
    window.dispatchEvent(new Event('eip6963:requestProvider'));
  } catch {
    // Ignore dispatch errors
  }

  return () => {
    window.removeEventListener('ethereum#initialized', callback);
    window.removeEventListener('eip6963:announceProvider', handleEip6963);
  };
}

function getProviderSnapshot(): boolean {
  return Boolean(resolveInjectedProvider());
}

function getProviderServerSnapshot(): boolean {
  return true;
}

export function formatChainName(chainId: string | null): string {
  if (!chainId) return 'Unknown Network';
  switch (chainId.toLowerCase()) {
    case '0x38':
      return 'BNB Chain';
    case '0x61':
      return 'BNB Testnet';
    case '0x1':
      return 'Ethereum';
    case '0xaa36a7':
      return 'Sepolia';
    case '0x89':
      return 'Polygon';
    case '0xa4b1':
      return 'Arbitrum';
    case '0x2105':
      return 'Base';
    default:
      return `Chain ${parseInt(chainId, 16) || chainId}`;
  }
}

export function truncateWalletAddress(addr: string): string {
  if (!addr || addr.length < 12) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-5)}`;
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const hasProvider = useSyncExternalStore(
    subscribeProviderAvailability,
    getProviderSnapshot,
    getProviderServerSnapshot
  );

  const manuallyDisconnectedRef = useRef<boolean>(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeProviderRef = useRef<Eip1193Provider | null>(null);

  const showToast = useCallback(
    (message: string, variant: ToastState['variant'] = 'info') => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), variant, message });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 4500);
    },
    []
  );

  useEffect(() => {
    const ethereum = resolveInjectedProvider();
    if (!ethereum) {
      return;
    }
    activeProviderRef.current = ethereum;

    let cancelled = false;

    if (!manuallyDisconnectedRef.current) {
      Promise.all([
        ethereum.request<string[]>({ method: 'eth_accounts' }),
        ethereum.request<string>({ method: 'eth_chainId' }),
      ])
        .then(([accounts, currentChain]) => {
          if (cancelled || manuallyDisconnectedRef.current) return;
          if (Array.isArray(accounts) && accounts.length > 0 && accounts[0]) {
            setAddress(accounts[0]);
            setChainId(typeof currentChain === 'string' ? currentChain : null);
          }
        })
        .catch(() => {});
    }

    const handleAccountsChanged = (accountsArg: unknown) => {
      const accounts = Array.isArray(accountsArg) ? (accountsArg as string[]) : [];
      if (accounts.length === 0) {
        setAddress(null);
        setChainId(null);
      } else {
        manuallyDisconnectedRef.current = false;
        setAddress(accounts[0]);
        setError(null);
        ethereum
          .request<string>({ method: 'eth_chainId' })
          .then((cid) => {
            if (typeof cid === 'string') setChainId(cid);
          })
          .catch(() => {});
      }
    };

    const handleChainChanged = (nextChainArg: unknown) => {
      if (typeof nextChainArg === 'string') {
        setChainId(nextChainArg);
      }
    };

    ethereum.on?.('accountsChanged', handleAccountsChanged);
    ethereum.on?.('chainChanged', handleChainChanged);

    return () => {
      cancelled = true;
      ethereum.removeListener?.('accountsChanged', handleAccountsChanged);
      ethereum.removeListener?.('chainChanged', handleChainChanged);
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, [hasProvider]);

  const connect = useCallback(async (): Promise<string | null> => {
    const ethereum = activeProviderRef.current ?? resolveInjectedProvider();
    if (!ethereum) {
      setError(
        'No Web3 wallet detected. Please install MetaMask or another EIP-1193 wallet.'
      );
      return null;
    }
    activeProviderRef.current = ethereum;

    setIsConnecting(true);
    setError(null);

    try {
      const accounts = await ethereum.request<string[]>({
        method: 'eth_requestAccounts',
      });
      const currentChain = await ethereum.request<string>({
        method: 'eth_chainId',
      });

      const primary = Array.isArray(accounts) && accounts[0] ? accounts[0] : null;
      if (!primary) {
        setError('No account returned from wallet.');
        return null;
      }

      manuallyDisconnectedRef.current = false;
      setAddress(primary);
      setChainId(typeof currentChain === 'string' ? currentChain : null);
      showToast(`Wallet connected: ${truncateWalletAddress(primary)}`, 'success');
      return primary;
    } catch (err) {
      const code = extractRpcErrorCode(err);
      if (code === 4001) {
        setError('Wallet connection cancelled');
        showToast('Wallet connection cancelled', 'warning');
      } else if (code === -32002) {
        const pendingMsg =
          'Check your wallet extension — a connection request is already open.';
        setError(pendingMsg);
        showToast(pendingMsg, 'warning');
      } else {
        const fallbackMsg =
          err instanceof Error ? err.message : 'Failed to connect wallet.';
        setError(fallbackMsg);
        showToast(fallbackMsg, 'warning');
      }
      return null;
    } finally {
      setIsConnecting(false);
    }
  }, [showToast]);

  const disconnect = useCallback(() => {
    manuallyDisconnectedRef.current = true;
    setAddress(null);
    setChainId(null);
    setError(null);
    showToast('Wallet disconnected', 'info');
  }, [showToast]);

  const switchToBNBChain = useCallback(async (): Promise<boolean> => {
    const ethereum = activeProviderRef.current ?? resolveInjectedProvider();
    if (!ethereum) {
      setError(
        'No Web3 wallet detected. Please install MetaMask or another EIP-1193 wallet.'
      );
      return false;
    }

    setError(null);
    try {
      await ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: BNB_CHAIN_ID_HEX }],
      });
      setChainId(BNB_CHAIN_ID_HEX);
      showToast('Switched to BNB Smart Chain', 'success');
      return true;
    } catch (switchErr) {
      const code = extractRpcErrorCode(switchErr);
      if (code === 4902) {
        try {
          await ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [BNB_CHAIN_PARAMS],
          });
          setChainId(BNB_CHAIN_ID_HEX);
          showToast('BNB Smart Chain added and selected', 'success');
          return true;
        } catch (addErr) {
          const addCode = extractRpcErrorCode(addErr);
          if (addCode === 4001) {
            showToast('Network switch cancelled', 'warning');
          } else {
            setError(
              addErr instanceof Error
                ? addErr.message
                : 'Failed to add BNB Smart Chain.'
            );
          }
          return false;
        }
      } else if (code === 4001) {
        showToast('Network switch cancelled', 'warning');
      } else if (code === -32002) {
        const pendingMsg =
          'Check your wallet extension — a connection request is already open.';
        setError(pendingMsg);
        showToast(pendingMsg, 'warning');
      } else {
        setError(
          switchErr instanceof Error
            ? switchErr.message
            : 'Unable to switch to BNB Smart Chain.'
        );
      }
      return false;
    }
  }, [showToast]);

  const clearError = useCallback(() => setError(null), []);

  const isConnected = Boolean(address);
  const isChainMismatch = Boolean(
    isConnected && chainId && chainId.toLowerCase() !== BNB_CHAIN_ID_HEX
  );

  return (
    <WalletContext.Provider
      value={{
        address,
        chainId,
        isConnecting,
        error,
        isConnected,
        hasProvider,
        isChainMismatch,
        connect,
        disconnect,
        switchToBNBChain,
        clearError,
      }}
    >
      {children}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-slate-200 bg-slate-900 text-white px-4 py-3 shadow-lg flex items-center gap-3 text-xs"
        >
          {toast.variant === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          )}
          <span className="leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white ml-1 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error('useWallet must be used within WalletProvider');
  }
  return ctx;
}
