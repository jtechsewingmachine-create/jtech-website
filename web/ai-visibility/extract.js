// Reads one AI answer off the page and returns a single pipe-separated line:
//   brands | ownBrand Y/N | cited sites | link count | shopping cards | length | state | bold names
// Works on chatgpt.com, perplexity.ai and gemini.google.com (checked 29–30 Nov 2026).
// Edit BRANDS and OWN for each site before a run. Brands outside BRANDS are not counted,
// which is why the bold names column exists: shop and model names land there.
(() => {
  const OWN = /j\s?-?tech/i; // the site's own brand, every spelling
  const BRANDS = {
    Usha: /usha|उषा|ಉಷಾ/i, Janome: /janome/i, Singer: /singer|सिंगर|ಸಿಂಗರ್/i,
    Brother: /brother|ब्रदर|ಬ್ರದರ್/i, Juki: /juki/i, Jack: /\bjack\b/i, Merritt: /merritt/i,
    Bernette: /bernette/i, Bernina: /bernina/i, Akiara: /akiara/i, Pfaff: /pfaff/i,
    Siruba: /siruba/i, Zeta: /\bzeta\b/i, Own: OWN,
  };
  const root = document.querySelector("main") || document.body;
  const t = root.innerText;
  const brands = Object.entries(BRANDS)
    .map(([k, r]) => [k, t.search(r)]).filter((x) => x[1] >= 0)
    .sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  const hosts = [...root.querySelectorAll('a[href^="http"]')]
    .map((a) => { try { return new URL(a.href).hostname.replace(/^www\./, ""); } catch { return ""; } })
    .filter((h) => h && !/perplexity|google\.|gemini|openai|chatgpt|g\.co/.test(h));
  const shop = (t.match(/\+ ?\d* ?others?\b/gi) || []).length; // ChatGPT shopping cards: "Amazon.in + 2 others"
  // Gemini answers local questions with Google Maps place cards ("Shop name\n4.7 stars rating").
  const places = [...new Set([...t.matchAll(/\n([^\n]{3,60})\n[\d.]+ stars rating/g)].map((m) => "MAP:" + m[1].trim()))];
  const bold = [...new Set([...root.querySelectorAll("strong,b,h3,h4")]
    .map((e) => e.innerText.trim().replace(/[|;~]/g, " "))
    .filter((x) => x.length > 2 && x.length < 45 && !/said:/.test(x)))].slice(0, 10);
  const names = (places.length ? places : bold).join("~");
  const busy = document.querySelector('[data-testid="stop-button"],[aria-label*="Stop" i]') ? "GEN" : "OK";
  const limit = /sign in to continue|reached.*limit|limit reached|try again later/i.test(t) ? "LIMIT" : "";
  return [brands.join(";"), OWN.test(t) ? "Y" : "N", [...new Set(hosts)].slice(0, 8).join(";"),
    hosts.length, shop, t.length, busy + limit, names].join("|");
})()
