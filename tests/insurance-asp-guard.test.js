"use strict";
// Issue #60：A8の保険マンモス（メンズスキンケアLAB名義の2プログラム）は 2026-11-30 18:00 に掲載終了。
// 家計の保健室の保険マンモスはアクセストレードの別契約で、終了の対象外。
// 「保険マンモスが終了した」と誤解して AT のコードを外す／A8 のコードに差し替える事故を検知する。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const root = path.join(__dirname, "..");
const dom = new JSDOM("<body></body>", { runScripts: "outside-only", url: "https://example.test/" });
dom.window.eval(fs.readFileSync(path.join(root, "config.js"), "utf8"));
const cfg = JSON.parse(JSON.stringify(dom.window.SITE_CONFIG));
dom.window.close();

const AT_MAMMOTH = "h.accesstrade.net/sp/cc?rk=010039sr00owy6";
// A8 の終了対象プログラムID（素材のURLには出ないことが多いが、念のため文字列でも検知する）。
const ENDED_A8_PROGRAMS = ["s00000027024001", "s00000027024002"];

test("診断結果の保険枠（insurance）は保険マンモスのアクセストレードのコードを維持している", () => {
  const code = cfg.affiliates.insurance.code;
  assert.ok(code.includes(AT_MAMMOTH), "insurance の AT コードが外れている。A8 の終了対象は AT 契約ではない");
  assert.ok(!/a8\.net/.test(code), "insurance に A8 のコードが入っている。A8 の保険マンモスは 2026-11-30 で終了");
  assert.deepEqual(cfg.affiliateTracking.insurance, { merchant: "保険マンモス", affiliate_program: "accesstrade" });
});

test("比較記事の保険マンモス枠（hoken-mammoth）もアクセストレードのコードを参照している", () => {
  const item = (cfg.insuranceComparison || []).find((x) => x.slot === "hoken-mammoth");
  assert.ok(item, "insuranceComparison に hoken-mammoth がない");
  assert.ok(item.code.includes(AT_MAMMOTH), "hoken-mammoth の AT コードが外れている");
  assert.ok(!/a8\.net/.test(item.code), "hoken-mammoth に A8 のコードが入っている");
  assert.deepEqual(cfg.affiliateTracking["hoken-mammoth"], { merchant: "保険マンモス", affiliate_program: "accesstrade" });
});

test("終了したA8の保険マンモスのプログラムIDがサイト内に残っていない", () => {
  const files = [path.join(root, "config.js"), path.join(root, "index.html")];
  const articlesDir = path.join(root, "articles");
  for (const d of fs.readdirSync(articlesDir, { withFileTypes: true })) {
    const f = path.join(articlesDir, d.name, "index.html");
    if (d.isDirectory() && fs.existsSync(f)) files.push(f);
  }
  for (const f of files.filter((x) => fs.existsSync(x))) {
    const s = fs.readFileSync(f, "utf8");
    for (const id of ENDED_A8_PROGRAMS) assert.ok(!s.includes(id), `${path.relative(root, f)} に終了した A8 プログラム ${id} が残っている`);
  }
});
