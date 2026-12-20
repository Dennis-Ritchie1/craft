/**
 * Soroban DeFi template configuration.
 *
 * Example:
 * ```ts
 * import { config, ContractAddresses, normalizeCanonicalUrl } from './templates/soroban-defi';
 *
 * const addresses: ContractAddresses = {
 *   liquidityPool: 'C...',
 *   yieldFarm: 'C...',
 *   tokenSwap: 'C...',
 * };
 *
 * const canonicalUrl = normalizeCanonicalUrl(config.canonicalUrl);
 * ```
 */

export interface ContractAddresses {
  liquidityPool?: string;
  yieldFarm?: string;
  tokenSwap?: string;
  [contract: string]: string | undefined;
}

/**
 * Canonical URL metadata for the Soroban DeFi template.
 */
export interface CanonicalUrlMetadata {
  /** Canonical, normalized URL for the template. */
  url: string;
  /** Optional alternate/legacy URLs that should redirect to the canonical URL. */
  aliases: readonly string[];
}

const CANONICAL_URL = 'https://templates.example.com/soroban-defi';
const CANONICAL_URL_ALIASES: readonly string[] = [
  'https://templates.example.com/soroban-defi/',
  'https://templates.example.com/templates/soroban-defi',
];

/**
 * Normalizes a template URL so that equivalent inputs map to the same
 * canonical form. Throws on malformed or non-http(s) input.
 *
 * - Lowercases scheme and host.
 * - Removes default ports (80 for http, 443 for https).
 * - Removes trailing slashes from the path (except for root "/").
 * - Drops query strings and fragments.
 */
export function normalizeCanonicalUrl(input: string): string {
  if (typeof input !== 'string' || input.trim() === '') {
    throw new Error('Canonical URL must be a non-empty string');
  }

  let parsed: URL;
  try {
    parsed = new URL(input.trim());
  } catch {
    throw new Error(`Invalid canonical URL: ${input}`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported canonical URL protocol: ${parsed.protocol}`);
  }

  const protocol = parsed.protocol.toLowerCase();
  const host = parsed.hostname.toLowerCase();
  const port =
    parsed.port &&
    !((protocol === 'http:' && parsed.port === '80') ||
      (protocol === 'https:' && parsed.port === '443'))
      ? `:${parsed.port}`
      : '';

  let pathname = parsed.pathname || '/';
  if (pathname.length > 1) {
    pathname = pathname.replace(/\/+$/, '');
  }

  return `${protocol}//${host}${port}${pathname}`;
}

/**
 * Validates whether a URL matches the template's canonical URL or one of its
 * known aliases (after normalization).
 */
export function isCanonicalTemplateUrl(input: string): boolean {
  let normalized: string;
  try {
    normalized = normalizeCanonicalUrl(input);
  } catch {
    return false;
  }

  if (normalized === normalizeCanonicalUrl(CANONICAL_URL)) {
    return true;
  }

  return CANONICAL_URL_ALIASES.some((alias) => {
    try {
      return normalizeCanonicalUrl(alias) === normalized;
    } catch {
      return false;
    }
  });
}

export const config = {
  name: 'soroban-defi',
  description: 'Soroban DeFi template with liquidity pool, yield farm and token swap contracts',
  contracts: {
    liquidityPool: 'liquidity_pool',
    yieldFarm: 'yield_farm',
    tokenSwap: 'token_swap',
  } as ContractAddresses,
  canonicalUrl: CANONICAL_URL,
  canonicalUrlAliases: CANONICAL_URL_ALIASES,
} as const;

export type SorobanDefiConfig = typeof config;

export const canonicalUrlMetadata: CanonicalUrlMetadata = {
  url: CANONICAL_URL,
  aliases: CANONICAL_URL_ALIASES,
};