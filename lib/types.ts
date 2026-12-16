export type TierId = 'bronze' | 'silver' | 'gold';

export interface TierDefinition {
  id: TierId;
  name: string;
  label: string;
  thresholdUSD: number;
  summary: string;
  useCase: string;
}

export interface ExchangeHolding {
  asset: string;
  symbol: string;
  amount: number;
  valueUSD: number;
}

export interface ExchangeBalancePayload {
  totalAssetsUSD: number;
  accountId: string;
  exchange: string;
  exchangeId: string;
  endpointUrl: string;
  currency: 'USD';
  timestamp: number;
  holdings: ExchangeHolding[];
}

export interface ExchangePreset {
  id: string;
  name: string;
  institution: string;
  endpointUrl: string;
  accountId: string;
  defaultBalanceUSD: number;
  description: string;
  holdings: ExchangeHolding[];
}

export interface PrimusAttNetworkRequest {
  url: string;
  header: string;
  method: string;
  body: string;
}

export interface PrimusAttResponseResolve {
  keyName: string;
  parseType: string;
  parsePath: string;
}

export interface PrimusAttestation {
  recipient: string;
  request: PrimusAttNetworkRequest;
  reponseResolve: PrimusAttResponseResolve[];
  data: string;
  attConditions: string;
  timestamp: number;
  additionParams: string;
  signatures: string[];
}

export type AttestationMode = 'primus-sdk-sandbox' | 'primus-live-network';

export interface PrimusProofPackage {
  version: '1.0';
  proofHash: string;
  tierId: TierId;
  tierName: string;
  thresholdUSD: number;
  exchangeName: string;
  mode: AttestationMode;
  attestorAddress: string;
  issuedAt: number;
  publicClaim: {
    statement: string;
    conditionOp: '>=';
    thresholdUSD: number;
    parsePath: string;
    exactBalanceDisclosed: false;
    balanceCommitment: string;
  };
  redactedFields: string[];
  attestation: PrimusAttestation;
}

export interface VerificationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface VerificationResult {
  valid: boolean;
  mode: AttestationMode | 'primus-mainnet' | 'unknown';
  proofHash: string;
  computedDigest: string;
  recoveredSigner: string | null;
  expectedSigners: string[];
  tierId: TierId | null;
  tierName: string | null;
  thresholdUSD: number | null;
  recipient: string | null;
  timestamp: number | null;
  privacyPreserved: boolean;
  checks: VerificationCheck[];
  error?: string;
}
