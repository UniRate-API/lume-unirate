export declare const VERSION: string;

export interface Options {
  /** Base currency of the rates table. Default "USD". */
  base?: string;
  /** Keep only these currencies (the base is always kept). Default: all. */
  currencies?: string[];
  /** UniRate API key. Default: the UNIRATE_API_KEY environment variable. */
  apiKey?: string;
  /** Fixed rates (relative to `base`). When set, nothing is fetched. */
  rates?: Record<string, number | string>;
  /** Name of the global data entry. Default "unirate". */
  name?: string;
  /** API origin. Default "https://api.unirateapi.com". */
  endpoint?: string;
  /** Request timeout in ms. Default 30000. */
  timeout?: number;
  /** Default locale of the `money` filter. Default "en-US". */
  locale?: string;
  /** Custom fetch (tests, proxies). Default: globalThis.fetch. */
  fetch?: typeof globalThis.fetch;
}

export interface UniRateData {
  base: string;
  date: string | null;
  rates: Record<string, number>;
}

export declare function fetchRates(options?: Options): Promise<Record<string, number>>;
export declare function convert(
  rates: Record<string, number>,
  amount: number | string,
  to: string,
  from: string,
): number;

// deno-lint-ignore no-explicit-any
export default function unirate(options?: Options): (site: any) => void;
