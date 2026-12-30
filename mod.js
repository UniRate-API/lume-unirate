/**
 * UniRate for Lume: exchange rates at build time.
 * https://unirateapi.com
 *
 * Zero dependencies. Uses the global fetch of Node 20+ or Deno 2.
 */

export const VERSION = "0.1.0";

const defaults = {
  base: "USD",
  currencies: undefined,
  apiKey: undefined,
  rates: undefined,
  name: "unirate",
  endpoint: "https://api.unirateapi.com",
  timeout: 30000,
  locale: "en-US",
  fetch: undefined,
};

const ERRORS = {
  400: "Invalid request parameters",
  401: "Missing or invalid API key",
  403: "Endpoint requires a Pro subscription",
  404: "Currency not found or no data available",
  429: "Rate limit exceeded",
  503: "Service unavailable",
};

function envKey() {
  const env = globalThis.process?.env;
  if (env?.UNIRATE_API_KEY) return env.UNIRATE_API_KEY;
  try {
    return globalThis.Deno?.env.get("UNIRATE_API_KEY");
  } catch {
    return undefined; // Deno without --allow-env
  }
}

function code(value, what) {
  const c = String(value ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{2,10}$/.test(c)) {
    throw new Error(`[unirate] ${what} must be a currency code, got "${value}"`);
  }
  return c;
}

function toNumbers(rates, base) {
  const out = { [base]: 1 };
  for (const [k, v] of Object.entries(rates ?? {})) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) out[k.toUpperCase()] = n;
  }
  return out;
}

/** Fetch the latest rates for `base` from the UniRate API. */
export async function fetchRates(options = {}) {
  const o = { ...defaults, ...options };
  const base = code(o.base, "base");
  const apiKey = o.apiKey ?? envKey();
  if (!apiKey) {
    throw new Error(
      "[unirate] no API key: set UNIRATE_API_KEY or pass { apiKey }. Get a free key at https://unirateapi.com",
    );
  }
  const url = new URL("/api/rates", o.endpoint);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("from", base);
  const doFetch = o.fetch ?? globalThis.fetch;
  const res = await doFetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": `unirate-lume/${VERSION}`,
    },
    signal: AbortSignal.timeout(o.timeout),
  });
  if (!res.ok) {
    const msg = ERRORS[res.status] ?? `HTTP ${res.status}`;
    throw new Error(`[unirate] ${msg} (status ${res.status})`);
  }
  const body = await res.json();
  if (!body || typeof body.rates !== "object") {
    throw new Error("[unirate] unexpected response: no rates object");
  }
  return toNumbers(body.rates, base);
}

/** Convert `amount` between two currencies using a rates table keyed by base. */
export function convert(rates, amount, to, from) {
  const n = Number(amount);
  if (!Number.isFinite(n)) throw new Error(`[unirate] not a number: "${amount}"`);
  const t = code(to, "target currency");
  const f = code(from, "source currency");
  if (!(t in rates)) throw new Error(`[unirate] no rate for ${t}`);
  if (!(f in rates)) throw new Error(`[unirate] no rate for ${f}`);
  return (n / rates[f]) * rates[t];
}

/**
 * Lume plugin. Registers:
 * - global data `unirate` ({ base, date, rates })
 * - filter `fx`: {{ 100 |> fx("EUR") }} or {{ 100 |> fx("EUR", "GBP") }}
 * - filter `money`: {{ 100 |> fx("EUR") |> money("EUR") }}
 */
export default function unirate(userOptions = {}) {
  const options = { ...defaults, ...userOptions };
  const base = code(options.base, "base");
  const only = options.currencies?.map((c) => code(c, "currencies[]"));

  return (site) => {
    const state = { base, date: null, rates: {} };
    let loaded = false;

    site.data(options.name, state);

    site.addEventListener("beforeBuild", async () => {
      if (loaded) return;
      const all = options.rates
        ? toNumbers(options.rates, base)
        : await fetchRates({ ...options, base });
      const rates = only
        ? Object.fromEntries(
          [base, ...only].map((c) => {
            if (!(c in all)) throw new Error(`[unirate] no rate for ${c}`);
            return [c, all[c]];
          }),
        )
        : all;
      state.rates = rates;
      state.date = new Date().toISOString().slice(0, 10);
      loaded = true;
    });

    site.filter("fx", (amount, to, from = base) => {
      if (!loaded) throw new Error("[unirate] rates are not loaded yet");
      return convert(state.rates, amount, to, from);
    });

    site.filter("money", (amount, currency, locale = options.locale) =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: code(currency, "currency"),
      }).format(Number(amount)));
  };
}
