export const BNB_TESTNET_CONFIG = {
  chainId: 97,
  chainName: 'BNB Smart Chain Testnet',
  rpcUrl: 'https://data-seed-prebsc-1-s1.bnbchain.org:8545',
  explorerUrl: 'https://testnet.bscscan.com',
  primusVerifierAddress: '0x1Ad7fD53206fDc3979C672C0466A1c48AF47B431',
};

export const PRIMUS_VERIFIER_SOLIDITY_SOURCE = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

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
    enum AssetTier { None, Bronze, Silver, Gold }

    struct VerifiedRecord {
        AssetTier tier;
        bytes32 proofHash;
        uint64 attestedAt;
        uint256 thresholdUSD;
    }

    IPrimusZKTLS public immutable primusVerifier;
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
        return keccak256(
            abi.encodePacked(
                att.recipient,
                reqHash,
                keccak256(respPacked),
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
        require(claimedTier != AssetTier.None, "Invalid tier");
        require(attestation.timestamp / 1000 + 24 hours >= block.timestamp, "Stale attestation");

        bytes32 proofHash = encodeAttestation(attestation);
        require(!consumedProofs[proofHash], "Proof already consumed");

        if (address(primusVerifier) != address(0)) {
            primusVerifier.verifyAttestation(attestation);
        } else {
            require(attestation.signatures.length > 0, "Missing signature");
            require(recoverSigner(proofHash, attestation.signatures[0]) == fallbackAttestor, "Invalid signer");
        }

        uint256 thresholdUSD = claimedTier == AssetTier.Gold
            ? 100_000
            : claimedTier == AssetTier.Silver
            ? 10_000
            : 1_000;

        consumedProofs[proofHash] = true;
        verifiedAccounts[attestation.recipient] = VerifiedRecord({
            tier: claimedTier,
            proofHash: proofHash,
            attestedAt: attestation.timestamp,
            thresholdUSD: thresholdUSD
        });

        emit AssetTierVerified(attestation.recipient, claimedTier, thresholdUSD, proofHash, attestation.timestamp);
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
}`;
