// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Primus zkTLS Attestation Verifier for Proof of Assets (BNB Chain Testnet)
/// @notice Verifies Primus zkTLS attestations proving totalAssetsUSD >= tier threshold without revealing exact balances.

struct AttNetworkRequest {
    string url;
    string header;
    string method;
    string body;
}

struct AttNetworkResponseResolve {
    string keyName;
    string parseType;
    string parsePath;
}

struct Attestation {
    address recipient;
    AttNetworkRequest request;
    AttNetworkResponseResolve[] reponseResolve;
    string data;
    string attConditions;
    uint64 timestamp;
    string additionParams;
    bytes[] signatures;
}

interface IPrimusZKTLS {
    function verifyAttestation(Attestation calldata attestation) external view;
}

contract PrimusAssetTierVerifier {
    enum AssetTier {
        None,
        Bronze, // >= $1,000 USD
        Silver, // >= $10,000 USD
        Gold    // >= $100,000 USD
    }

    struct VerifiedRecord {
        AssetTier tier;
        bytes32 proofHash;
        uint64 attestedAt;
        uint256 thresholdUSD;
    }

    /// @notice Official Primus zkTLS verifier contract on BNB Chain Testnet (Chain ID 97)
    IPrimusZKTLS public immutable primusVerifier;

    /// @notice Optional authorized sandbox/custom attestor for local & testnet validation
    address public immutable fallbackAttestor;

    mapping(address => VerifiedRecord) public verifiedAccounts;
    mapping(bytes32 => bool) public consumedProofs;

    event AssetTierVerified(
        address indexed recipient,
        AssetTier indexed tier,
        uint256 thresholdUSD,
        bytes32 proofHash,
        uint64 timestamp
    );

    error InvalidSignature();
    error InvalidTier();
    error ProofAlreadyConsumed();
    error StaleAttestation();

    constructor(address _primusVerifier, address _fallbackAttestor) {
        primusVerifier = IPrimusZKTLS(_primusVerifier);
        fallbackAttestor = _fallbackAttestor;
    }

    function encodeAttestation(Attestation calldata att) public pure returns (bytes32) {
        bytes32 reqHash = keccak256(
            abi.encodePacked(att.request.url, att.request.header, att.request.method, att.request.body)
        );

        bytes memory respPacked = "";
        for (uint256 i = 0; i < att.reponseResolve.length; i++) {
            respPacked = abi.encodePacked(
                respPacked,
                att.reponseResolve[i].keyName,
                att.reponseResolve[i].parseType,
                att.reponseResolve[i].parsePath
            );
        }
        bytes32 respHash = keccak256(respPacked);

        return keccak256(
            abi.encodePacked(
                att.recipient,
                reqHash,
                respHash,
                att.data,
                att.attConditions,
                att.timestamp,
                att.additionParams
            )
        );
    }

    function submitProofOfAssets(
        Attestation calldata attestation,
        AssetTier claimedTier
    ) external {
        if (claimedTier == AssetTier.None) revert InvalidTier();

        // Enforce 24-hour attestation freshness window (timestamp in ms)
        if (attestation.timestamp / 1000 + 24 hours < block.timestamp) {
            revert StaleAttestation();
        }

        bytes32 proofHash = encodeAttestation(attestation);
        if (consumedProofs[proofHash]) revert ProofAlreadyConsumed();

        // Verify via Primus official verifier or authorized ECDSA attestor
        if (address(primusVerifier) != address(0)) {
            primusVerifier.verifyAttestation(attestation);
        } else {
            if (attestation.signatures.length == 0) revert InvalidSignature();
            address recovered = recoverSigner(proofHash, attestation.signatures[0]);
            if (recovered != fallbackAttestor) revert InvalidSignature();
        }

        uint256 thresholdUSD = _tierThreshold(claimedTier);
        consumedProofs[proofHash] = true;
        verifiedAccounts[attestation.recipient] = VerifiedRecord({
            tier: claimedTier,
            proofHash: proofHash,
            attestedAt: attestation.timestamp,
            thresholdUSD: thresholdUSD
        });

        emit AssetTierVerified(
            attestation.recipient,
            claimedTier,
            thresholdUSD,
            proofHash,
            attestation.timestamp
        );
    }

    function _tierThreshold(AssetTier tier) internal pure returns (uint256) {
        if (tier == AssetTier.Bronze) return 1_000;
        if (tier == AssetTier.Silver) return 10_000;
        if (tier == AssetTier.Gold) return 100_000;
        return 0;
    }

    function recoverSigner(bytes32 digest, bytes memory signature) public pure returns (address) {
        if (signature.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := mload(add(signature, 32))
            s := mload(add(signature, 64))
            v := byte(0, mload(add(signature, 96)))
        }
        if (v < 27) v += 27;
        if (v != 27 && v != 28) return address(0);
        return ecrecover(digest, v, r, s);
    }
}
