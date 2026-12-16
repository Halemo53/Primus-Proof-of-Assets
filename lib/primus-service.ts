import crypto from 'node:crypto';
import { ethers } from 'ethers';
import { PrimusCoreTLS } from '@primuslabs/zktls-core-sdk';
import { EXCHANGE_PRESETS, TIER_MAP } from './tiers';
import type {
  AttestationMode,
  ExchangeBalancePayload,
  PrimusAttestation,
  PrimusProofPackage,
  TierId,
  VerificationCheck,
  VerificationResult,
} from './types';

const PRIMUS_PRODUCTION_ATTESTOR = '0x5Ed3176045F68617B0958a61ac1868875C98C14d';
const PRIMUS_TESTNET_ATTESTOR = '0xe02bd7a6c8aa401189aebb5bad755c2610940a73';

declare global {
  var __primusSandboxKey: string | undefined;
}

function getSandboxSignerWallet(): ethers.Wallet {
  const configuredKey = process.env.PRIMUS_ATTESTOR_PRIVATE_KEY?.trim();
  if (configuredKey && /^0x[0-9a-fA-F]{64}$/.test(configuredKey)) {
    return new ethers.Wallet(configuredKey);
  }
  if (!globalThis.__primusSandboxKey) {
    globalThis.__primusSandboxKey = `0x${crypto.randomBytes(32).toString('hex')}`;
  }
  return new ethers.Wallet(globalThis.__primusSandboxKey);
}

export function getAttestorMetadata() {
  const sandboxWallet = getSandboxSignerWallet();
  const hasLiveCredentials = Boolean(
    process.env.PRIMUS_APP_ID?.trim() && process.env.PRIMUS_APP_SECRET?.trim()
  );

  return {
    sandboxAttestorAddress: sandboxWallet.address,
    primusProductionAddress: PRIMUS_PRODUCTION_ATTESTOR,
    primusTestnetAddress: PRIMUS_TESTNET_ATTESTOR,
    liveCredentialsConfigured: hasLiveCredentials,
  };
}

export function resolveSimulatedExchangeBalance(params: {
  exchangePresetId: string;
  customBalanceUSD?: number;
}): ExchangeBalancePayload {
  const preset =
    EXCHANGE_PRESETS.find((item) => item.id === params.exchangePresetId) ??
    EXCHANGE_PRESETS[0];

  const hasCustom =
    typeof params.customBalanceUSD === 'number' &&
    Number.isFinite(params.customBalanceUSD) &&
    params.customBalanceUSD >= 0;

  const totalAssetsUSD = hasCustom
    ? Math.round((params.customBalanceUSD as number) * 100) / 100
    : preset.defaultBalanceUSD;

  const holdings = hasCustom
    ? [
        {
          asset: 'USD Coin',
          symbol: 'USDC',
          amount: totalAssetsUSD,
          valueUSD: totalAssetsUSD,
        },
      ]
    : preset.holdings;

  return {
    totalAssetsUSD,
    accountId: preset.accountId,
    exchange: preset.name,
    exchangeId: preset.id,
    endpointUrl: preset.endpointUrl,
    currency: 'USD',
    timestamp: Math.floor(Date.now() / 1000),
    holdings,
  };
}

/**
 * Matches @primuslabs/zktls-core-sdk/dist/utils.js encodeAttestation exact packing.
 */
export function encodePrimusAttestation(att: PrimusAttestation): string {
  const encodedRequest = ethers.utils.keccak256(
    ethers.utils.solidityPack(
      ['string', 'string', 'string', 'string'],
      [
        att.request.url ?? '',
        att.request.header ?? '',
        att.request.method ?? 'GET',
        att.request.body ?? '',
      ]
    )
  );

  let responsePack = '0x';
  const resolves = Array.isArray(att.reponseResolve) ? att.reponseResolve : [];
  for (const item of resolves) {
    responsePack = ethers.utils.solidityPack(
      ['bytes', 'string', 'string', 'string'],
      [
        responsePack,
        item.keyName ?? '',
        item.parseType ?? 'json',
        item.parsePath ?? '',
      ]
    );
  }
  const encodedResponse = ethers.utils.keccak256(responsePack);

  const encodedData = ethers.utils.solidityPack(
    ['address', 'bytes32', 'bytes32', 'string', 'string', 'uint64', 'string'],
    [
      att.recipient,
      encodedRequest,
      encodedResponse,
      att.data,
      att.attConditions,
      att.timestamp,
      att.additionParams ?? '',
    ]
  );

  return ethers.utils.keccak256(encodedData);
}

export async function generateProofOfAssets(input: {
  exchangePresetId: string;
  tierId: TierId;
  userAddress?: string;
  customBalanceUSD?: number;
  preferLiveNetwork?: boolean;
}): Promise<{
  ok: true;
  proof: PrimusProofPackage;
} | {
  ok: false;
  code: 'INSUFFICIENT_ASSETS' | 'INVALID_INPUT' | 'SDK_ERROR';
  message: string;
  thresholdUSD?: number;
}> {
  const tier = TIER_MAP[input.tierId];
  if (!tier) {
    return { ok: false, code: 'INVALID_INPUT', message: 'Unsupported asset tier selected.' };
  }

  const recipient =
    input.userAddress && ethers.utils.isAddress(input.userAddress)
      ? ethers.utils.getAddress(input.userAddress)
      : '0x0000000000000000000000000000000000000000';

  const balancePayload = resolveSimulatedExchangeBalance({
    exchangePresetId: input.exchangePresetId,
    customBalanceUSD: input.customBalanceUSD,
  });

  if (balancePayload.totalAssetsUSD < tier.thresholdUSD) {
    return {
      ok: false,
      code: 'INSUFFICIENT_ASSETS',
      thresholdUSD: tier.thresholdUSD,
      message: `Account balance does not satisfy the ${tier.name} threshold (>= $${tier.thresholdUSD.toLocaleString('en-US')}). No attestation was signed.`,
    };
  }

  const primusZKTLS = new PrimusCoreTLS();
  const appId =
    process.env.PRIMUS_APP_ID?.trim() ||
    '0x3333333333333333333333333333333333333333';
  const appSecret = process.env.PRIMUS_APP_SECRET?.trim();

  // Construct authentic PrimusCoreTLS request params using @primuslabs/zktls-core-sdk
  const requestDef = {
    url: balancePayload.endpointUrl,
    method: 'GET' as const,
    header: {
      Accept: 'application/json',
      Authorization: 'Bearer [REDACTED_SESSION_TOKEN]',
    },
    body: '',
  };

  const responseResolves = [
    {
      keyName: 'totalAssetsUSD',
      parseType: 'json' as const,
      parsePath: '$.totalAssetsUSD',
    },
  ];

  const attRequest = primusZKTLS.generateRequestParams(
    requestDef,
    responseResolves,
    { userAddress: recipient }
  );

  const conditionObject = [
    [
      {
        type: 'CONDITION_EXPANSION' as const,
        op: '>=' as const,
        field: '$.totalAssetsUSD',
        value: String(tier.thresholdUSD),
      },
    ],
  ];

  attRequest.setAttMode({ algorithmType: 'proxytls', resultType: 'plain' });
  attRequest.setAttConditions(conditionObject as never);

  // Commitment hides the exact balance while binding the attestation to the underlying value
  const salt = crypto.randomBytes(16).toString('hex');
  const balanceCommitment = ethers.utils.keccak256(
    ethers.utils.toUtf8Bytes(
      `${balancePayload.accountId}:${balancePayload.totalAssetsUSD}:${salt}`
    )
  );

  const issuedAt = Date.now();
  let mode: AttestationMode = 'primus-sdk-sandbox';
  let attestation: PrimusAttestation;
  let attestorAddress: string;

  const forceMock = process.env.MOCK_PRIMUS === 'true';

  // Attempt live Primus network attestation only when explicitly configured, requested, and MOCK_PRIMUS is not enabled
  if (
    !forceMock &&
    input.preferLiveNetwork &&
    appSecret &&
    process.env.PRIMUS_APP_ID?.trim()
  ) {
    try {
      await primusZKTLS.init(appId, appSecret, 'wasm');
      const signedParams = await primusZKTLS.sign(attRequest.toJsonString());
      const liveAttestation = (await primusZKTLS.startAttestation(
        signedParams,
        { timeout: 30000 }
      )) as unknown as PrimusAttestation;

      const liveValid = primusZKTLS.verifyAttestation(liveAttestation as never);
      if (liveValid) {
        mode = 'primus-live-network';
        attestation = liveAttestation;
        attestorAddress = PRIMUS_PRODUCTION_ATTESTOR;
        const proofHash = encodePrimusAttestation(attestation);

        return {
          ok: true,
          proof: buildProofPackage({
            proofHash,
            tier,
            balancePayload,
            balanceCommitment,
            issuedAt,
            mode,
            attestorAddress,
            attestation,
          }),
        };
      }
    } catch {
      // Fall back cleanly to deterministic Primus Sandbox Attestor for simulated exchange endpoints
    }
  }

  // Sandbox Attestor Mode: evaluates predicate server-side and signs exact Primus Attestation struct
  const publicAttestedData = JSON.stringify({
    assetTier: tier.name,
    tierId: tier.id,
    thresholdUSD: tier.thresholdUSD,
    predicateSatisfied: true,
    currency: 'USD',
    balanceCommitment,
  });

  const attConditionsSerialized = JSON.stringify(conditionObject);

  const rawAttestation: Omit<PrimusAttestation, 'signatures'> = {
    recipient,
    request: {
      url: requestDef.url,
      header: JSON.stringify({ Accept: 'application/json', Authorization: 'Bearer [REDACTED]' }),
      method: requestDef.method,
      body: '',
    },
    reponseResolve: [
      {
        keyName: 'totalAssetsUSD',
        parseType: 'json',
        parsePath: '$.totalAssetsUSD',
      },
    ],
    data: publicAttestedData,
    attConditions: attConditionsSerialized,
    timestamp: issuedAt,
    additionParams: JSON.stringify({
      appId,
      sdkVersion: '0.3.9',
      requestId: attRequest.requestid ?? crypto.randomUUID(),
      algorithmType: 'proxytls',
      exchange: balancePayload.exchange,
    }),
  };

  const sandboxWallet = getSandboxSignerWallet();
  const digest = encodePrimusAttestation({
    ...rawAttestation,
    signatures: [],
  });

  // PrimusCoreTLS.verifyAttestation recovers via ethers.utils.recoverAddress(encodeData, signature)
  const signature = ethers.utils.joinSignature(
    sandboxWallet._signingKey().signDigest(digest)
  );

  attestation = {
    ...rawAttestation,
    signatures: [signature],
  };
  attestorAddress = sandboxWallet.address;

  return {
    ok: true,
    proof: buildProofPackage({
      proofHash: digest,
      tier,
      balancePayload,
      balanceCommitment,
      issuedAt,
      mode,
      attestorAddress,
      attestation,
    }),
  };
}

function buildProofPackage(params: {
  proofHash: string;
  tier: (typeof TIER_MAP)[TierId];
  balancePayload: ExchangeBalancePayload;
  balanceCommitment: string;
  issuedAt: number;
  mode: AttestationMode;
  attestorAddress: string;
  attestation: PrimusAttestation;
}): PrimusProofPackage {
  return {
    version: '1.0',
    proofHash: params.proofHash,
    tierId: params.tier.id,
    tierName: params.tier.name,
    thresholdUSD: params.tier.thresholdUSD,
    exchangeName: params.balancePayload.exchange,
    mode: params.mode,
    attestorAddress: params.attestorAddress,
    issuedAt: params.issuedAt,
    publicClaim: {
      statement: `totalAssetsUSD >= $${params.tier.thresholdUSD.toLocaleString('en-US')}`,
      conditionOp: '>=',
      thresholdUSD: params.tier.thresholdUSD,
      parsePath: '$.totalAssetsUSD',
      exactBalanceDisclosed: false,
      balanceCommitment: params.balanceCommitment,
    },
    redactedFields: [
      'totalAssetsUSD (exact numeric value)',
      'holdings[] (asset composition)',
      'Authorization header (session bearer token)',
      'accountId (raw exchange identifier)',
    ],
    attestation: params.attestation,
  };
}

export function verifyProofInput(rawInput: unknown): VerificationResult {
  const meta = getAttestorMetadata();
  const expectedSigners = [
    meta.primusProductionAddress,
    meta.primusTestnetAddress,
    meta.sandboxAttestorAddress,
  ];

  const checks: VerificationCheck[] = [];

  if (!rawInput || typeof rawInput !== 'object') {
    return {
      valid: false,
      mode: 'unknown',
      proofHash: '',
      computedDigest: '',
      recoveredSigner: null,
      expectedSigners,
      tierId: null,
      tierName: null,
      thresholdUSD: null,
      recipient: null,
      timestamp: null,
      privacyPreserved: false,
      checks: [
        {
          id: 'structure',
          label: 'Proof Payload Structure',
          passed: false,
          detail: 'Input must be a valid JSON object containing an attestation.',
        },
      ],
      error: 'Invalid JSON structure.',
    };
  }

  const candidate = rawInput as Partial<PrimusProofPackage> & Partial<PrimusAttestation>;
  const attestation: PrimusAttestation | undefined =
    candidate.attestation && typeof candidate.attestation === 'object'
      ? (candidate.attestation as PrimusAttestation)
      : candidate.request && candidate.signatures
      ? (candidate as unknown as PrimusAttestation)
      : undefined;

  if (
    !attestation ||
    !attestation.request ||
    !Array.isArray(attestation.signatures) ||
    attestation.signatures.length === 0 ||
    typeof attestation.data !== 'string' ||
    typeof attestation.attConditions !== 'string' ||
    typeof attestation.timestamp !== 'number'
  ) {
    return {
      valid: false,
      mode: 'unknown',
      proofHash: candidate.proofHash ?? '',
      computedDigest: '',
      recoveredSigner: null,
      expectedSigners,
      tierId: null,
      tierName: null,
      thresholdUSD: null,
      recipient: null,
      timestamp: null,
      privacyPreserved: false,
      checks: [
        {
          id: 'structure',
          label: 'Primus Attestation Schema',
          passed: false,
          detail:
            'Missing required Primus Attestation fields (recipient, request, reponseResolve, data, attConditions, timestamp, signatures).',
        },
      ],
      error: 'Malformed Primus attestation payload.',
    };
  }

  // Normalize reponseResolve alias if caller provided responseResolve
  const normalizedAttestation: PrimusAttestation = {
    ...attestation,
    reponseResolve:
      attestation.reponseResolve ??
      ((attestation as unknown as { responseResolve?: PrimusAttestation['reponseResolve'] })
        .responseResolve ?? []),
  };

  checks.push({
    id: 'structure',
    label: 'Primus Attestation Schema',
    passed: true,
    detail: 'All required Solidity-packed Primus attestation fields are present.',
  });

  let computedDigest = '';
  try {
    computedDigest = encodePrimusAttestation(normalizedAttestation);
  } catch (err) {
    return {
      valid: false,
      mode: 'unknown',
      proofHash: candidate.proofHash ?? '',
      computedDigest: '',
      recoveredSigner: null,
      expectedSigners,
      tierId: null,
      tierName: null,
      thresholdUSD: null,
      recipient: normalizedAttestation.recipient ?? null,
      timestamp: normalizedAttestation.timestamp ?? null,
      privacyPreserved: false,
      checks: [
        ...checks,
        {
          id: 'digest',
          label: 'Keccak256 Digest Packing',
          passed: false,
          detail: err instanceof Error ? err.message : 'Failed to encode attestation.',
        },
      ],
      error: 'Failed to pack attestation digest.',
    };
  }

  const suppliedHash = typeof candidate.proofHash === 'string' ? candidate.proofHash : computedDigest;
  const hashMatches = suppliedHash.toLowerCase() === computedDigest.toLowerCase();
  checks.push({
    id: 'digest',
    label: 'Proof Hash Integrity',
    passed: hashMatches,
    detail: hashMatches
      ? `Computed Keccak256 digest matches proofHash (${computedDigest.slice(0, 14)}...).`
      : `Proof hash mismatch: expected ${computedDigest.slice(0, 14)}... but received ${suppliedHash.slice(0, 14)}...`,
  });

  let recoveredSigner: string | null = null;
  let signatureValid = false;
  let detectedMode: VerificationResult['mode'] = 'unknown';

  try {
    recoveredSigner = ethers.utils.recoverAddress(
      computedDigest,
      normalizedAttestation.signatures[0]
    );
    const lowerSigner = recoveredSigner.toLowerCase();
    if (lowerSigner === meta.primusProductionAddress.toLowerCase()) {
      signatureValid = true;
      detectedMode = 'primus-mainnet';
    } else if (lowerSigner === meta.primusTestnetAddress.toLowerCase()) {
      signatureValid = true;
      detectedMode = 'primus-live-network';
    } else if (lowerSigner === meta.sandboxAttestorAddress.toLowerCase()) {
      signatureValid = true;
      detectedMode = 'primus-sdk-sandbox';
    }
  } catch {
    signatureValid = false;
  }

  // Also cross-check against PrimusCoreTLS.verifyAttestation when signature is from Primus production node
  let sdkMainnetVerified = false;
  try {
    const sdk = new PrimusCoreTLS();
    sdkMainnetVerified = sdk.verifyAttestation(normalizedAttestation as never);
    if (sdkMainnetVerified) {
      signatureValid = true;
      detectedMode = 'primus-mainnet';
    }
  } catch {
    sdkMainnetVerified = false;
  }

  checks.push({
    id: 'signature',
    label: 'ECDSA Attestor Signature',
    passed: signatureValid,
    detail: signatureValid
      ? `Recovered authorized Primus ${detectedMode === 'primus-sdk-sandbox' ? 'Sandbox' : 'Network'} signer ${recoveredSigner}.`
      : recoveredSigner
      ? `Recovered unauthorized signer ${recoveredSigner}; does not match active Primus or Sandbox attestor.`
      : 'Unable to recover secp256k1 signer from signature.',
  });

  // Validate threshold condition inside attConditions
  let parsedThreshold: number | null = null;
  let conditionValid = false;
  try {
    const conds = JSON.parse(normalizedAttestation.attConditions);
    const flat = Array.isArray(conds) ? conds.flat() : [];
    const balanceCond = flat.find(
      (c: { field?: string; op?: string; value?: string }) =>
        c && c.field === '$.totalAssetsUSD' && c.op === '>=' && !Number.isNaN(Number(c.value))
    );
    if (balanceCond) {
      parsedThreshold = Number(balanceCond.value);
      conditionValid = parsedThreshold > 0;
    }
  } catch {
    conditionValid = false;
  }

  checks.push({
    id: 'condition',
    label: 'Zero-Knowledge Threshold Predicate',
    passed: conditionValid,
    detail: conditionValid
      ? `Verified predicate $.totalAssetsUSD >= $${parsedThreshold?.toLocaleString('en-US')}.`
      : 'Missing or invalid $.totalAssetsUSD >= threshold condition.',
  });

  // Privacy audit: confirm exact numeric balance is NOT exposed in public attestation data
  let privacyPreserved = false;
  let tierId: TierId | null = null;
  let tierName: string | null = null;

  try {
    const parsedData = JSON.parse(normalizedAttestation.data) as Record<string, unknown>;
    const hasExactBalance =
      'totalAssetsUSD' in parsedData && typeof parsedData.totalAssetsUSD === 'number';
    privacyPreserved = !hasExactBalance && parsedData.predicateSatisfied === true;

    if (typeof parsedData.tierId === 'string' && parsedData.tierId in TIER_MAP) {
      tierId = parsedData.tierId as TierId;
      tierName = TIER_MAP[tierId].name;
    } else if (parsedThreshold !== null) {
      if (parsedThreshold >= 100000) {
        tierId = 'gold';
        tierName = 'Gold';
      } else if (parsedThreshold >= 10000) {
        tierId = 'silver';
        tierName = 'Silver';
      } else if (parsedThreshold >= 1000) {
        tierId = 'bronze';
        tierName = 'Bronze';
      }
    }
  } catch {
    privacyPreserved = false;
  }

  checks.push({
    id: 'privacy',
    label: 'Zero-Disclosure Privacy Audit',
    passed: privacyPreserved,
    detail: privacyPreserved
      ? 'Exact account balance is absent from the signed public payload; only threshold satisfaction and salted commitment are present.'
      : 'Attestation payload failed privacy audit (exact balance exposed or predicate flag missing).',
  });

  const valid = hashMatches && signatureValid && conditionValid && privacyPreserved;

  return {
    valid,
    mode: detectedMode,
    proofHash: suppliedHash,
    computedDigest,
    recoveredSigner,
    expectedSigners,
    tierId,
    tierName,
    thresholdUSD: parsedThreshold,
    recipient: normalizedAttestation.recipient,
    timestamp: normalizedAttestation.timestamp,
    privacyPreserved,
    checks,
    error: valid ? undefined : 'One or more cryptographic or privacy verification checks failed.',
  };
}
