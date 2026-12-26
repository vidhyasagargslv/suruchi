import assert from "node:assert/strict";
import test from "node:test";
import { allowsReportOrigin, exceedsPageLimit, isReportKind, parseInvoice, parseInvoicePage, parseOutstanding, parsePeriod } from "./filters.ts";

test("period and dates are normalized and bounds are checked", () => {
  assert.deepEqual(parsePeriod({period:"90",bucket:"2026-12-15",page:"2",rankBy:"item"}), {period:90,bucket:"2026-12-15",page:2,rankBy:"item"});
  assert.deepEqual(parsePeriod({period:365,bucket:"2026-02-30",page:10001,rankBy:"x"}), {period:30,bucket:null,page:1,rankBy:"party"});
});
test("only defined reports and safe filter values are accepted", () => {
  assert.equal(isReportKind("invoice"), true);
  assert.equal(isReportKind("purchase-orders"), false);
  assert.deepEqual(parseOutstanding({search:" a ",sort:"missing",age:"unknown",party:"customer name",order:"up"}), {search:"a",sort:"outstanding",age:"unknown",party:null,order:"desc",page:1,billPage:1});
  assert.equal(parseInvoice({entity:"purchase_invoice",id:"abc"}).id, "abc");
  assert.equal(parseInvoice({entity:"purchase_invoice",id:"abc\n"}), null);
});

test("same-host browser reports work when Next normalizes the local origin", () => {
  assert.equal(allowsReportOrigin("http://127.0.0.1:3051", "same-origin", "127.0.0.1:3051", "localhost:3051"), true);
  assert.equal(allowsReportOrigin("https://other.example.test", "same-site", "app.example.test", "app.example.test"), false);
  assert.equal(allowsReportOrigin("https://app.example.test", "cross-site", "app.example.test", "app.example.test"), false);
  assert.equal(allowsReportOrigin("null", null, "app.example.test", "app.example.test"), false);
});

test("invoice pagination accepts only complete ranking keys", () => {
  const rankingKey = "af".repeat(32);
  assert.equal(parseInvoicePage({ rankingKey, page: 2 }).rankingKey, rankingKey);
  assert.deepEqual(parseInvoicePage({}), parsePeriod({}));
  for (const key of [null, [], 45, "g".repeat(64), rankingKey.slice(1), rankingKey + "a"]) {
    assert.equal(parseInvoicePage({ rankingKey: key }), null);
  }
});

test("the HTTP boundary distinguishes oversized pages from missing page inputs", () => {
  assert.equal(exceedsPageLimit(10000), false);
  assert.equal(exceedsPageLimit("10001"), true);
  assert.equal(exceedsPageLimit(10001), true);
  assert.equal(exceedsPageLimit(undefined), false);
});
