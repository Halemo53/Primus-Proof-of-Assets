export interface Eip1193RequestArguments {
  method: string;
  params?: unknown[] | Record<string, unknown>;
}

export interface Eip1193RpcError extends Error {
  code: number;
  data?: unknown;
}

export interface Eip1193Provider {
  isMetaMask?: boolean;
  request: <T = unknown>(args: Eip1193RequestArguments) => Promise<T>;
  on: (eventName: string, listener: (...args: unknown[]) => void) => void;
  removeListener: (eventName: string, listener: (...args: unknown[]) => void) => void;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}
