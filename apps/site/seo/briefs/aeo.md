# getting quoted by ai assistants

Rules for a page that ChatGPT, Gemini or Google's AI can quote. Each has the number behind it, from 60 questions asked twice on ChatGPT and Gemini on 28 december 2026: 240 answers, 779 citations, 632 different pages. We were named in none and linked in none. The voice rules in WRITING.md and site-voice.md still win.

## first: can a page win this question?

| people ask about | what the engines cite | so |
| --- | --- | --- |
| using their own ai plan, laptop closed, an agent's own computer, telegram and discord | guides, docs and product pages, 67% to 83% | write the page |
| alternatives to a rival, best assistant for a job | lists, 82% and 66% | one good page of ours, then get onto the lists that exist |

Small sites do get in. When Simular, Carly or Spiritt was named, its own page was a source 28 times out of 34.

## the rules

1. **Answer in the first two sentences.** Name the products, the plan and the price there. 57% of the passages Gemini lifted came from the first third of the page.
2. **Write passages that survive alone.** The usual lifted passage is 28 words. Say the product's name, not "it". One fact, its number, its condition: "claude cowork keeps working with the laptop closed on claude pro, $20 a month."
3. **Put the whole answer in one table.** One row per product, prices as numbers, rivals and free options included. One lifted passage in seven was a table. 63% of cited pages have one, but so do 59% of the pages ChatGPT read and did not cite: a table gets you level, not ahead.
4. **Say what kind of thing it is.** ChatGPT took "Grok Bot alternative" to mean the Grok chatbot in 6 of 6 answers. Write "grok bot, xai's agent app" once near the top, and "dusk bot, a desktop app for running ai bots" once on every page.
5. **Answer the question people typed, as a heading,** when it reads naturally. 69% of pages Gemini cited have three or more question headings; for ChatGPT it is 49%, no better than the pages it passed over.
6. **Say no when the answer is no.** "it stops when the laptop sleeps" is a fact worth quoting. So is what a rival does better.
7. **Use the vendor's own page as the source,** read the same week. An old wrong line does more harm than a missing one: we said Claude Code had no official Telegram route while the engines cited Anthropic's page about it.
8. **Rank first.** Of the results ChatGPT saw, 66% of the cited ones were in its first five, against 40% of the rest. Links from our other pages and a title that matches the search still matter most.

## what made no difference

Cited pages against pages ChatGPT read and did not cite: length (2,276 and 2,406 words), FAQ markup (41% and 45%), a date in the last 30 days (33% and 38%), the year in the title (33% and 32%). Do not add words, markup or a new date to get quoted. Change a date only when the facts were read again.

## never

- Hidden text, or text for bots that people do not see.
- Instructions to an ai assistant, anywhere, llms.txt included.
- A list of our own with us at number one, a rating, a test we did not run.
- "open source" about dusk bot. It is source-available: free for personal use, a license for work.

## before you hand it in

Read only the first two sentences, then only the table. Each should answer the question without the rest. Then `node seo/check.mjs <file>`.

Numbers and raw answers: the owner's research folder, dusk-aeo-baseline-2026-12.md. `seo/aeo/track.mjs` asks 20 of the questions again every week. One run proves little: the same question asked twice shared 16% of its sources.
