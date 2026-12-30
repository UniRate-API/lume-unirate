// Builds a real Lume 4 site with the packed plugin.
// Run in an empty directory where "@lumeland/lume" and the plugin tarball
// are installed:  node /path/to/test-site.mjs   (UNIRATE_LIVE=1 for a live build)
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import lume from "@lumeland/lume";
import unirate from "@unirate/lume";

const live = process.env.UNIRATE_LIVE === "1";
mkdirSync("src", { recursive: true });
writeFileSync(
  "src/index.vto",
  [
    "<p id=a>{{ 100 |> fx(\"EUR\") |> money(\"EUR\") }}</p>",
    "<p id=b>{{ 10 |> fx(\"USD\", \"EUR\") |> money(\"USD\") }}</p>",
    "<p id=c>{{ unirate.base }} {{ Object.keys(unirate.rates).sort().join(\",\") }}</p>",
  ].join("\n"),
);

const site = lume({ src: "./src", dest: "./_site", quiet: true });
site.use(
  unirate(
    live
      ? { currencies: ["EUR", "GBP"] }
      : { rates: { EUR: "0.5", GBP: "0.25" } },
  ),
);
await site.build();

const html = readFileSync("_site/index.html", "utf8");
console.log(html);
if (live) {
  assert.match(html, /<p id=a>€\d+\.\d\d<\/p>/);
  assert.match(html, /<p id=c>USD EUR,GBP,USD<\/p>/);
} else {
  assert.match(html, /<p id=a>€50\.00<\/p>/);
  assert.match(html, /<p id=b>\$20\.00<\/p>/);
  assert.match(html, /<p id=c>USD EUR,GBP,USD<\/p>/);
}
console.log(live ? "LIVE build OK" : "fixed-rates build OK");
