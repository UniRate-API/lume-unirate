import assert from "node:assert/strict";
import { test } from "node:test";
import unirate, { convert, fetchRates } from "./mod.js";

function mockFetch(status, body, seen = []) {
  return async (url, init) => {
    seen.push({ url: new URL(url), init });
    return { ok: status < 400, status, json: async () => body };
  };
}

test("fetchRates sends key, base, Accept and User-Agent", async () => {
  const seen = [];
  const rates = await fetchRates({
    apiKey: "k",
    base: "eur",
    fetch: mockFetch(200, { rates: { USD: "1.1", GBP: "0.85", BAD: "x" } }, seen),
  });
  assert.deepEqual(rates, { EUR: 1, USD: 1.1, GBP: 0.85 });
  assert.equal(seen[0].url.origin + seen[0].url.pathname, "https://api.unirateapi.com/api/rates");
  assert.equal(seen[0].url.searchParams.get("api_key"), "k");
  assert.equal(seen[0].url.searchParams.get("from"), "EUR");
  assert.equal(seen[0].init.headers.Accept, "application/json");
  assert.match(seen[0].init.headers["User-Agent"], /^unirate-lume\//);
});

test("fetchRates maps API errors", async () => {
  for (const [status, msg] of [[401, /invalid API key/], [429, /Rate limit/], [500, /HTTP 500/]]) {
    await assert.rejects(fetchRates({ apiKey: "k", fetch: mockFetch(status, {}) }), msg);
  }
  await assert.rejects(fetchRates({ apiKey: "k", fetch: mockFetch(200, {}) }), /no rates/);
});

test("fetchRates without a key fails with a hint", async () => {
  const saved = process.env.UNIRATE_API_KEY;
  delete process.env.UNIRATE_API_KEY;
  try {
    await assert.rejects(fetchRates({ fetch: mockFetch(200, {}) }), /UNIRATE_API_KEY/);
  } finally {
    if (saved) process.env.UNIRATE_API_KEY = saved;
  }
});

test("convert crosses through the base", () => {
  const r = { USD: 1, EUR: 0.5, GBP: 0.25 };
  assert.equal(convert(r, 10, "EUR", "USD"), 5);
  assert.equal(convert(r, 10, "GBP", "EUR"), 5);
  assert.throws(() => convert(r, 1, "JPY", "USD"), /no rate for JPY/);
  assert.throws(() => convert(r, "abc", "EUR", "USD"), /not a number/);
  assert.throws(() => convert(r, 1, "<x>", "USD"), /currency code/);
});

function fakeSite() {
  const site = { data: {}, filters: {}, listeners: {} };
  return {
    site,
    api: {
      data: (n, v) => (site.data[n] = v),
      filter: (n, f) => (site.filters[n] = f),
      addEventListener: (t, l) => (site.listeners[t] = l),
    },
  };
}

test("plugin fills data on beforeBuild and fetches only once", async () => {
  const seen = [];
  const { site, api } = fakeSite();
  unirate({ apiKey: "k", currencies: ["eur"], fetch: mockFetch(200, { rates: { EUR: "0.5", GBP: "0.25" } }, seen) })(api);
  assert.throws(() => site.filters.fx(1, "EUR"), /not loaded/);
  await site.listeners.beforeBuild();
  await site.listeners.beforeBuild();
  assert.equal(seen.length, 1);
  assert.deepEqual(site.data.unirate.rates, { USD: 1, EUR: 0.5 });
  assert.equal(site.filters.fx(10, "EUR"), 5);
  assert.equal(site.filters.money(5, "EUR"), "€5.00");
});

test("plugin with fixed rates makes no request", async () => {
  const { site, api } = fakeSite();
  unirate({ rates: { EUR: 2 }, fetch: () => assert.fail("fetched") })(api);
  await site.listeners.beforeBuild();
  assert.equal(site.filters.fx(3, "EUR"), 6);
});

test("plugin rejects a currency the API lacks", async () => {
  const { site, api } = fakeSite();
  unirate({ rates: { EUR: 2 }, currencies: ["XYZ"] })(api);
  await assert.rejects(site.listeners.beforeBuild(), /no rate for XYZ/);
});
