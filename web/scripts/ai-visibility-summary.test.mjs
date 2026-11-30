import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, summarise } from "./ai-visibility-summary.mjs";

const csv = `Q#,Question,App,Try,Own brand mentioned,Brands in order of first mention,Shopping cards,Notes
1,Best machine,ChatGPT,1,N,"Usha, Singer",Yes (2),OK
1,Best machine,ChatGPT,2,N,"Usha, Singer",No,OK
1,Best machine,ChatGPT,3,N,"Singer, Brother",No,OK-short-real
2,Acme review,ChatGPT,1,Y,"Acme, Usha",No,OK
`;

test("parses quoted cells with commas", () => {
  const rows = parseCsv(csv);
  assert.equal(rows.length, 4);
  assert.equal(rows[0]["Brands in order of first mention"], "Usha, Singer");
});

test("agreement, own-brand rates and shopping cards", () => {
  const s = summarise(parseCsv(csv), /acme/i).ChatGPT;
  // pairs: {U,S}-{U,S}=1, {U,S}-{S,B}=1/3, {U,S}-{S,B}=1/3 -> mean 0.56
  assert.equal(s.agreement, 0.56);
  assert.equal(s.sameFirstBrand, "0/1");
  assert.equal(s.ownGeneral, "0/3");
  assert.equal(s.ownByName, "1/1");
  assert.equal(s.shoppingCards, "1/4");
  assert.equal(s.shortAnswers, 1);
});
