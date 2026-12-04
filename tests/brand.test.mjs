// The brand mark: one drawing everywhere (header, favicon, press kit, maintenance).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BRAND, MARK_BLOB, MARK_WAVE, logoSvg, markSvg } from "../lib/brand.ts";
import { maintenanceHtml } from "../lib/launch/maintenance.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("the maintenance page draws the same mark as lib/brand.ts", () => {
  const html = maintenanceHtml("YouTube");
  assert.ok(html.includes(MARK_BLOB), "badge path in step");
  assert.ok(html.includes(MARK_WAVE), "play triangle path in step");
  assert.ok(html.includes(BRAND.mark), "brand red in step");
});

test("the press kit SVGs are the ones lib/brand.ts draws", () => {
  assert.equal(read("public/press/sloptube-logo.svg").trim(), logoSvg());
  assert.equal(read("public/press/sloptube-mark.svg").trim(), markSvg(240));
});

test("globals.css uses the brand colors for the mark and the word", () => {
  const css = read("app/globals.css");
  assert.ok(css.includes(`--mark: ${BRAND.mark};`));
  assert.ok(css.includes(`--logo-word: ${BRAND.word};`));
});
