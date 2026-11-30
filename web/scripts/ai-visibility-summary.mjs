// Summarises one AI-visibility run (ai-visibility/README.md) per assistant:
// how much its three tries agree, how often the site's own brand is named,
// and how often shopping cards appear.
//   node scripts/ai-visibility-summary.mjs monitoring/ai-visibility/2026-11-29.csv --own "j\s?-?tech"
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some(Boolean));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

const jaccard = (a, b) => {
  const A = new Set(a), B = new Set(b);
  if (!A.size && !B.size) return 1;
  return [...A].filter((x) => B.has(x)).length / new Set([...A, ...B]).size;
};

export function summarise(rows, own) {
  const out = {};
  for (const app of [...new Set(rows.map((r) => r.App))]) {
    const mine = rows.filter((r) => r.App === app);
    const byQ = new Map();
    for (const r of mine) byQ.set(r["Q#"], [...(byQ.get(r["Q#"]) ?? []), r]);
    const brandsOf = (r) => r["Brands in order of first mention"].split(",").map((s) => s.trim())
      .filter((b) => b && !own.test(b));
    let pairs = [], sameFirst = 0, complete = 0;
    for (const tries of byQ.values()) {
      if (tries.length < 3) continue;
      complete++;
      const b = tries.slice(0, 3).map(brandsOf);
      pairs.push(jaccard(b[0], b[1]), jaccard(b[0], b[2]), jaccard(b[1], b[2]));
      if (new Set(b.map((x) => x[0] ?? "")).size === 1) sameFirst++;
    }
    const byName = mine.filter((r) => own.test(r.Question));
    const general = mine.filter((r) => !own.test(r.Question));
    const named = (rs) => rs.filter((r) => r["Own brand mentioned"] === "Y").length;
    out[app] = {
      answers: mine.length,
      questionsComplete: complete,
      agreement: pairs.length ? +(pairs.reduce((s, x) => s + x, 0) / pairs.length).toFixed(2) : null,
      sameFirstBrand: `${sameFirst}/${complete}`,
      ownGeneral: `${named(general)}/${general.length}`,
      ownByName: `${named(byName)}/${byName.length}`,
      shoppingCards: `${mine.filter((r) => /^Yes/.test(r["Shopping cards"])).length}/${mine.length}`,
      shortAnswers: mine.filter((r) => /short/i.test(r.Notes)).length,
    };
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  const i = process.argv.indexOf("--own");
  if (!file || i < 0) {
    console.error('usage: node scripts/ai-visibility-summary.mjs <run.csv> --own "<own brand regex>"');
    process.exit(2);
  }
  console.table(summarise(parseCsv(readFileSync(file, "utf8")), new RegExp(process.argv[i + 1], "i")));
}
