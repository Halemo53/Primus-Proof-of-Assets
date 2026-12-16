'use client';

import React, { createContext, useContext, useCallback, useSyncExternalStore } from 'react';
import type { PrimusProofPackage } from '@/lib/types';

const STORAGE_KEY = 'primus_proof_of_assets_history_v1';
const STORAGE_EVENT = 'primus_proof_history_change';
const EMPTY_PROOFS: PrimusProofPackage[] = [];

let cachedRaw: string | null = null;
let cachedParsed: PrimusProofPackage[] = EMPTY_PROOFS;

function getSnapshot(): PrimusProofPackage[] {
  if (typeof window === 'undefined') return EMPTY_PROOFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedParsed;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = EMPTY_PROOFS;
      return cachedParsed;
    }
    const parsed = JSON.parse(raw);
    cachedParsed = Array.isArray(parsed) ? parsed : EMPTY_PROOFS;
    return cachedParsed;
  } catch {
    return EMPTY_PROOFS;
  }
}

function getServerSnapshot(): PrimusProofPackage[] {
  return EMPTY_PROOFS;
}

function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener('storage', handler);
  window.addEventListener(STORAGE_EVENT, handler);
  return () => {
    window.removeEventListener('storage', handler);
    window.removeEventListener(STORAGE_EVENT, handler);
  };
}

function writeStorage(next: PrimusProofPackage[]) {
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedParsed = next;
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

interface ProofContextValue {
  proofs: PrimusProofPackage[];
  latestProof: PrimusProofPackage | null;
  addProof: (proof: PrimusProofPackage) => void;
  removeProof: (proofHash: string) => void;
  clearProofs: () => void;
}

const ProofContext = createContext<ProofContextValue | null>(null);

export function ProofProvider({ children }: { children: React.ReactNode }) {
  const proofs = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const addProof = useCallback((proof: PrimusProofPackage) => {
    const current = getSnapshot();
    const filtered = current.filter((item) => item.proofHash !== proof.proofHash);
    writeStorage([proof, ...filtered].slice(0, 20));
  }, []);

  const removeProof = useCallback((proofHash: string) => {
    const current = getSnapshot();
    writeStorage(current.filter((item) => item.proofHash !== proofHash));
  }, []);

  const clearProofs = useCallback(() => {
    writeStorage([]);
  }, []);

  return (
    <ProofContext.Provider
      value={{
        proofs,
        latestProof: proofs[0] ?? null,
        addProof,
        removeProof,
        clearProofs,
      }}
    >
      {children}
    </ProofContext.Provider>
  );
}

export function useProofHistory() {
  const ctx = useContext(ProofContext);
  if (!ctx) {
    throw new Error('useProofHistory must be used within ProofProvider');
  }
  return ctx;
}
