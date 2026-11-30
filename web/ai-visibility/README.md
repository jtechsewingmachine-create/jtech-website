# Quarterly AI-visibility check

What ChatGPT, Gemini and Perplexity tell real customers about your market and
your business. It asks the **real apps**, not their APIs: API answers share only
about 12–15% of their sources with the apps, so they measure something else.

Decided and first run on 29–30 November 2026 (Jtech): 209 answers. Claude drove
the apps through the browser extension and nobody typed anything by hand. Paid
trackers were not needed. See the playbook's monitoring section.

## What you need, once

- **A separate Chrome profile** signed in to a spare Google account, so a
  flagged account never matters.
- In that profile: **ChatGPT, Perplexity and Gemini** signed in with spare
  free accounts. Perplexity allows one question while logged out, so it needs
  the login. Never use your main ChatGPT: its history and memory change the
  answers.
- **The Claude in Chrome extension** in that profile, signed in with your paid
  Claude account. Free Claude plans do not include it.
- **30 questions** in `questions.txt`, one per line. Use the shape below; `questions.example.txt` is the Jtech set.

## The 30 questions

| Group | How many | Example (Jtech) |
| --- | --- | --- |
| Buying, general | 12 | Best sewing machine under 15000 rupees |
| Local and service | 6 | Sewing machine repair near me in Bengaluru |
| Comparison and trust | 3 | Usha vs Singer vs Brother sewing machine, which is best |
| Your brand by name | 2 | Jtech sewing machines review |
| Customers' other languages | 7 | 15000 के अंदर अच्छी सिलाई मशीन बताओ |

Write them the way a customer types, not the way you describe yourself. Have
someone who speaks the language check the non-English ones. Keep the same 30
every quarter, so the quarters can be compared.

## Running it (tell Claude in Chrome this file's steps)

Each question is asked **3 times per app**, each time in a **fresh chat**:
30 × 3 × 3 = 270 answers, about 2½–3 hours of unattended browser time.

1. Set `OWN` and `BRANDS` at the top of `extract.js` for this market.
2. On each of the three sites, store the two scripts once in the page's
   localStorage (`localStorage.__x` = extract.js, `localStorage.__w` = wait.js).
   Then each answer is read with `await eval(localStorage.__w)` followed by a
   separate `eval(localStorage.__x)`. Never call `eval` inside another `eval`:
   ChatGPT's security policy blocks it.
3. How to ask each app:
   - **ChatGPT:** open `https://chatgpt.com/?temporary-chat=true&q=<question>`.
     A temporary chat keeps nothing between tries. The question arrives typed but
     not sent: focus `[contenteditable=true]` by script and press Enter.
     Clicking by screen position breaks whenever the window is resized.
   - **Perplexity:** open `https://www.perplexity.ai/search?q=<question>`. It
     sends by itself.
   - **Gemini:** open `https://gemini.google.com/app`, focus
     `[contenteditable=true]`, type the question, press Enter.
4. **At most 3–4 answers per browser batch.** Longer batches hit the tool's
   time limit and lose their results.
5. Record each answer as one CSV row in `monitoring/ai-visibility/<date>.csv`
   with these columns:
   `Q#,Question,App,Try,Date,Own brand mentioned,Brands in order of first mention,Shops/names in bold,Sources cited (sites),Shopping cards,Answer length (chars),Notes`
6. Check before recording:
   - **Under ~1,200 characters:** look at the page. Perplexity's free plan
     often gives a genuine one-line "quick" answer; record it with
     `short-real` in Notes.
   - **Under ~300:** the question did not send. Ask it again.
7. Summarise:
   `node scripts/ai-visibility-summary.mjs monitoring/ai-visibility/<date>.csv --own "<own brand regex>"`

## Limits seen on free accounts (Nov 2026)

- **Gemini:** pauses after about 20–30 answers ("Limit reached · Resets …"),
  and resets a few hours later. Spread Gemini over two days.
- **Perplexity:** about 1 in 7 answers is a one-line quick answer.
- **ChatGPT:** about 1 in 30 questions fails to send. Ask again.
- **Location:** ChatGPT uses the computer's location for local questions.
  Run from the business's own region.

## Reading the result

- **Agreement** is how much the brand lists overlap across one app's three
  tries. The first baseline was 0.75 on ChatGPT and 0.72 on Perplexity. Treat
  smaller moves between quarters as noise.
- **Own brand, general questions** is the number that should grow over time.
  A small business usually starts at 0.
- **Gemini answers local questions with Google Maps place cards.** These are
  recorded as `MAP:` names. They come from Google Business Profiles, so a
  business without one cannot appear there.
- **Own brand, by name** shows whether the assistants know the business, and
  what they say about it. Read those answers in full.
- A paid tracker (Peec AI, Otterly and the like) earns its place only if you
  need daily numbers or competitor share. It has to match this run's agreement
  to be trusted.
