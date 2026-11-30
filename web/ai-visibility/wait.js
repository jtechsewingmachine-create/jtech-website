// Waits until the answer has stopped growing, then returns its length.
// Capped at about 40 seconds because the browser tool kills a script at 45.
// A length under ~1,200 usually means a slow answer or a one-line "quick" answer:
// look at the page before recording it.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await sleep(6000);
  let last = -1, steady = 0;
  for (let i = 0; i < 22; i++) {
    const t = (document.querySelector("main") || document.body).innerText;
    const busy = document.querySelector('[data-testid="stop-button"],[aria-label*="Stop" i]');
    if (!busy && t.length === last && t.length > 800) { if (++steady >= 2) break; } else steady = 0;
    last = t.length;
    await sleep(1500);
  }
  return last;
})()
