/**
 * Soroban DeFi template configuration.
 *
 * Example:
 * ```ts
 * import { config, ContractAddresses } from './config';
 *
 * const contracts: ContractAddresses = config.contracts;
 * contracts.liquidityPool; // string | undefined
 * contracts.yieldFarm;     // string | undefined
 * contracts.tokenSwap;     // string | undefined
 * ```
 */

/**
 * Addresses of the Soroban contracts used by the DeFi template.
 * All fields are optional so partially deployed environments remain valid,
 * and the index signature allows additional named contracts.
 */
export interface ContractAddresses {
  liquidityPool?: string;
  yieldFarm?: string;
  tokenSwap?: string;
  [contractName: string]: string | undefined;
}

/**
 * Canonical URL used for this template.
 *
 * Kept as a constant so it can be referenced from metadata, sitemaps, and
 * canonical link tags without recomputing or normalizing at each call site.
 */
export const CANONICAL_URL = 'https://soroban-defi.example.com';

/**
 * Normalize a contract address value.
 *
 * - Trims surrounding whitespace.
 * - Treats empty / whitespace-only values as `undefined`.
 * - Rejects values that are not valid Soroban contract addresses (C... base32,
 *   56 characters) or Stellar account addresses (G... base32, 56 characters),
 *   returning `undefined` instead of propagating malformed input.
 */
export function normalizeContractAddress(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }

  // Soroban contract addresses start with 'C'; Stellar account addresses with 'G'.
  // Both are 56-character base32 strings (A-Z, 2-7).
  if (!/^[CG][A-Z2-7]{55}$/.test(trimmed)) {
    return undefined;
  }

  return trimmed;
}

/**
 * Normalize a canonical URL value.
 *
 * - Trims surrounding whitespace.
 * - Treats empty / whitespace-only values as `undefined`.
 * - Only accepts absolute `https:` URLs; anything else (malformed, relative,
 *   `http:`, `javascript:`, credentials in URL, etc.) is rejected and returns
 *   `undefined` so callers can fall back to {@link CANONICAL_URL}.
 */
export function normalizeCanonicalUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return undefined;
  }

  if (parsed.protocol !== 'https:') {
    return undefined;
  }

  // Reject embedded credentials to avoid leaking secrets into canonical links.
  if (parsed.username !== '' || parsed.password !== '') {
    return undefined;
  }

  // Drop query/hash fragments: canonical URLs should be stable and free of
  // tracking parameters or transient state.
  parsed.search = '';
  parsed.hash = '';

  // Normalize trailing slash on the path for deterministic output.
  if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, '');
  }

  return parsed.toString();
}

/**
 * Resolve the canonical URL from an optional candidate value, falling back to
 * the template default when the candidate is empty or malformed.
 */
export function resolveCanonicalUrl(candidate?: unknown): string {
  return normalizeCanonicalUrl(candidate) ?? CANONICAL_URL;
}

/**
 * Normalize a map of contract addresses, dropping empty or malformed entries
 * deterministically.
 */
export function normalizeContractAddresses(
  addresses: Record<string, unknown> | undefined,
): ContractAddresses {
  const result: ContractAddresses = {};

  if (!addresses || typeof addresses !== 'object') {
    return result;
  }

  for (const [name, rawValue] of Object.entries(addresses)) {
    const normalized = normalizeContractAddress(rawValue);
    if (normalized !== undefined) {
      result[name] = normalized;
    }
  }

  return result;
}

export const config = {
  network: 'testnet',
  rpcUrl: 'https://soroban-testnet.stellar.org',
  networkPassphrase: 'Test SDF Network ; September 2015',
  canonicalUrl: CANONICAL_URL,
  contracts: {
    liquidityPool: '',
    yieldFarm: '',
    tokenSwap: '',
  } as ContractAddresses,
} as const;