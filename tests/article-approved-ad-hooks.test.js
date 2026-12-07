"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const root = path.join(__dirname, "..");
const configSource = fs.readFileSync(path.join(root, "config.js"), "utf8");

// 承認済み案件（保険マンモス・貯蓄ガーデン）を、診断以外の記事にも1枠ずつ置く広告フック。
// config.js の既存キーを読むだけで、ASP発行コードは複製しない。
const CASES = [
  {
    article: "hoken-minaoshi-mae",
    slotId: "ad-slot-insurance",
    slot: "insurance",
    marker: "affiliates.insurance",
    clear: (cfg) => { delete cfg.affiliates.insurance; },
    set: (cfg, code) => { cfg.affiliates.insurance = { code }; },
    live: (cfg) => cfg.affiliates.insurance.code,
  },
  {
    article: "kyoiku-hi-junbi",
    slotId: "ad-slot-savings",
    slot: "savings",
    marker: "savingsAdvisor",
    clear: (cfg) => { delete cfg.savingsAdvisor; },
    set: (cfg, code) => { cfg.savingsAdvisor = { code }; },
    live: (cfg) => cfg.savingsAdvisor.code,
  },
];

for (const c of CASES) {
  const html = fs.readFileSync(path.join(root, "articles", c.article, "index.html"), "utf8");
  const hook = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes(c.marker));

  const render = (mutate) => {
    const dom = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, ""), { runScripts: "outside-only" });
    const w = dom.window;
    w.eval(configSource);
    if (mutate) mutate(w.SITE_CONFIG);
    w.eval(hook);
    return w;
  };

  test(`${c.article}: ${c.marker} を読む広告フックがある`, () => {
    assert.ok(hook);
  });

  test(`${c.article}: コードが未設定なら広告は出ない`, () => {
    const w = render(c.clear);
    assert.equal(w.document.querySelectorAll(".ad-card").length, 0);
    assert.equal(w.document.getElementById(c.slotId).innerHTML, "");
    w.close();
  });

  test(`${c.article}: config.js のコードを1文字も変えずに1枠だけ出す`, () => {
    const code = '<a href="https://example.test/click?id=T1" rel="nofollow">テスト案件<img src="https://example.test/imp?id=T1" width="1" height="1" border="0" alt=""></a>';
    const w = render((cfg) => c.set(cfg, code));
    const cards = w.document.querySelectorAll(".ad-card");
    assert.equal(cards.length, 1);
    assert.equal(cards[0].getAttribute("data-ad-slot"), c.slot);
    assert.ok(cards[0].querySelector(".ad-tag"), "「広告」ラベルが付く");
    assert.equal(cards[0].querySelector(".ad-card__link").innerHTML, code);
    w.close();
  });

  test(`${c.article}: 本番の config.js のコードがそのまま入る`, () => {
    const w = render();
    assert.equal(w.document.querySelector(".ad-card__link").innerHTML, c.live(w.SITE_CONFIG));
    assert.ok(w.SITE_CONFIG.affiliateTracking[c.slot].merchant, "計測の merchant が登録済み");
    w.close();
  });

  test(`${c.article}: 記事HTMLに広告URLを直書きしない`, () => {
    assert.ok(!/a8mat=|accesstrade\.net/.test(html));
  });
}
