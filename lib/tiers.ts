import type { ExchangePreset, TierDefinition, TierId } from './types';

export const ASSET_TIERS: TierDefinition[] = [
  {
    id: 'bronze',
    name: 'Bronze',
    label: 'Bronze Tier',
    thresholdUSD: 1000,
    summary: 'Verified balance of at least $1,000 USD',
    useCase: 'Bot-resistant community gating & faucet access',
  },
  {
    id: 'silver',
    name: 'Silver',
    label: 'Silver Tier',
    thresholdUSD: 10000,
    summary: 'Verified balance of at least $10,000 USD',
    useCase: 'Under-collateralized credit & institutional whitelist',
  },
  {
    id: 'gold',
    name: 'Gold',
    label: 'Gold Tier',
    thresholdUSD: 100000,
    summary: 'Verified balance of at least $100,000 USD',
    useCase: 'Qualified purchaser & OTC desk onboarding',
  },
];

export const TIER_MAP: Record<TierId, TierDefinition> = {
  bronze: ASSET_TIERS[0],
  silver: ASSET_TIERS[1],
  gold: ASSET_TIERS[2],
};

export const EXCHANGE_PRESETS: ExchangePreset[] = [
  {
    id: 'coinbase-prime',
    name: 'Coinbase Prime',
    institution: 'Coinbase Custody International',
    endpointUrl: 'https://api.coinbase-demo.primus.local/v1/account/balance',
    accountId: '0xabc84f92e19c3d418a0f67b212e99104d2c71f9a',
    defaultBalanceUSD: 18432.55,
    description: 'Qualifies for Bronze ($1k) and Silver ($10k)',
    holdings: [
      { asset: 'USD Coin', symbol: 'USDC', amount: 11250.0, valueUSD: 11250.0 },
      { asset: 'Ethereum', symbol: 'ETH', amount: 1.95, valueUSD: 5265.0 },
      { asset: 'BNB', symbol: 'BNB', amount: 3.15, valueUSD: 1917.55 },
    ],
  },
  {
    id: 'binance-spot',
    name: 'Binance Institutional',
    institution: 'Binance Global Holdings',
    endpointUrl: 'https://api.binance-demo.primus.local/v3/account/balance',
    accountId: '0x71d29e401a8b55c09e2f11a68c493b2048e5a312',
    defaultBalanceUSD: 142890.1,
    description: 'Qualifies for all tiers including Gold ($100k)',
    holdings: [
      { asset: 'Tether USD', symbol: 'USDT', amount: 75000.0, valueUSD: 75000.0 },
      { asset: 'Bitcoin', symbol: 'BTC', amount: 0.62, valueUSD: 56420.0 },
      { asset: 'Solana', symbol: 'SOL', amount: 68.27, valueUSD: 11470.1 },
    ],
  },
  {
    id: 'kraken-custody',
    name: 'Kraken Pro',
    institution: 'Payward Digital Custody',
    endpointUrl: 'https://api.kraken-demo.primus.local/0/private/Balance',
    accountId: '0x39e4012a98b1c77f0e41d9c30a882b17f6e90451',
    defaultBalanceUSD: 3250.0,
    description: 'Qualifies for Bronze ($1k) only',
    holdings: [
      { asset: 'US Dollar', symbol: 'USD', amount: 2100.0, valueUSD: 2100.0 },
      { asset: 'Chainlink', symbol: 'LINK', amount: 76.67, valueUSD: 1150.0 },
    ],
  },
  {
    id: 'starter-wallet',
    name: 'Mercury Treasury (Low)',
    institution: 'Mercury Checking Sandbox',
    endpointUrl: 'https://api.mercury-demo.primus.local/api/v1/accounts',
    accountId: '0x18f9203b44c1a89d7023f8e12b65a9c0d114287b',
    defaultBalanceUSD: 640.0,
    description: 'Below all thresholds — tests cryptographic rejection',
    holdings: [
      { asset: 'US Dollar', symbol: 'USD', amount: 640.0, valueUSD: 640.0 },
    ],
  },
];

export function formatUSD(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatTimestamp(ts: number): string {
  const ms = ts < 1e12 ? ts * 1000 : ts;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(ms));
}

export function shortenHash(value: string, head = 10, tail = 8): string {
  if (!value || value.length <= head + tail + 2) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}
