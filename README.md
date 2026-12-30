# UniRate for Lume

A [Lume](https://lume.land) 4 plugin that loads exchange rates from the
[UniRate API](https://unirateapi.com) once per build. It adds:

- an `fx` filter that converts amounts between currencies,
- a `money` filter that formats an amount with `Intl.NumberFormat`,
- global data `unirate` (`{ base, date, rates }`) for your own templates.

No dependencies. Works on Node 20+ and Deno 2. You need a free API key from
[unirateapi.com](https://unirateapi.com).

## Install

```sh
npm install https://github.com/UniRate-API/lume-unirate/releases/download/v0.1.0/unirate-lume-0.1.0.tgz
```

```ts
// _config.ts
import lume from "@lumeland/lume";
import unirate from "@unirate/lume";

const site = lume();
site.use(unirate({ base: "USD", currencies: ["EUR", "GBP", "JPY"] }));
export default site;
```

Set the key in the build environment:

```sh
UNIRATE_API_KEY=your-key npx lume
```

## Use

```vto
<p>{{ 49 |> fx("EUR") |> money("EUR") }}</p>
<p>{{ 10 |> fx("JPY", "GBP") |> money("JPY", "ja-JP") }}</p>
<p>Rates from {{ unirate.date }}, base {{ unirate.base }}</p>
```

`fx(to, from = base)` converts through the base rate. `money(currency, locale)`
uses the `locale` option (default `en-US`) when none is given.

## Options

| Option | Default | |
|---|---|---|
| `base` | `"USD"` | Base currency of the rates table |
| `currencies` | all | Keep only these codes. A code the API does not return fails the build |
| `apiKey` | `UNIRATE_API_KEY` env | API key |
| `rates` | — | Fixed rates relative to `base`. Nothing is fetched (offline builds, tests) |
| `name` | `"unirate"` | Name of the global data entry |
| `locale` | `"en-US"` | Default locale of `money` |
| `timeout` | `30000` | Request timeout in ms |

The rates are fetched once per process, before the first build. In
`lume --serve` they are not refetched on every change. A missing key, a bad
key, a network error or an unknown currency fails the build with a
`[unirate]` message instead of printing wrong prices.

## Test

```sh
node --test mod_test.js
```

`test-site.mjs` builds a real Lume 4 site with the packed plugin
(`UNIRATE_LIVE=1` for a build against the live API).

## License

MIT
