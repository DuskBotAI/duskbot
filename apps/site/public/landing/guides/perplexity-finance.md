---
title: "Perplexity Finance guide with prompts and API pricing"
description: "See what's free in Perplexity Finance, trace revenue to a filing and prepare for an earnings call with copyable prompts. Get the API price too."
url: https://dusk.bot/guides/perplexity-finance
---

# what is perplexity finance and is it free?

perplexity finance is a research tool that combines company filings, earnings calls and price charts with cited answers. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/perplexity-finance#how-made)

find my moat says you can browse [market and company pages](https://www.perplexity.ai/finance) without signing in. [1] paid plans raise search limits. [2] the agent api charges separately for finance searches and model tokens. [2] [3]

## is perplexity finance free or do i need pro?

**start on free for an occasional filing.** perplexity publishes [search limits](https://dusk.bot/guides/is-perplexity-free) across its plans, with no separate finance allowance in its comparison. [2] here's when a [paid plan](https://dusk.bot/ai-plans/perplexity) makes sense.

| what you need | plan, billed monthly | search allowance |
| --- | --- | --- |
| an occasional report [2] | free | practically unlimited basic searches, 3 pro searches a day, 1 research query a month |
| frequent filing comparisons [2] | pro, $20 [14] | weekly pro search and monthly research limits |
| more research than pro allows [2] | max, $200 [15] | higher weekly and monthly limits |

see also: [perplexity review](https://dusk.bot/guides/perplexity-review), [perplexity vs claude](https://dusk.bot/vs/perplexity-vs-claude)

## where do the numbers in perplexity finance come from?

**follow the citation beside the figure you want to use.** perplexity links to original sources so you can read them yourself. [4]

open [perplexity finance](https://www.perplexity.ai/finance) and search for a company name or ticker. [8] for example, here's [nvidia's company page](https://www.perplexity.ai/finance/NVDA). [1] [3] the earnings section brings together calendars, releases, slides, call transcripts and audio. [1]

on the company page, paste one of the prompts below and ask your question in plain language. [1] [8] the api section is for developers.

find my moat lists financial modeling prep, quartr and morningstar among the data providers for finance. [1] perplexity also searches the web for answers. [5]

for reported revenue, go to the company's filing. for management's explanation, read the call transcript. [3] a citation can point to the right report while you copy the wrong period. check the figure in the filing before you use it.

perplexity's developer docs say finance search is for information only and doesn't provide investment advice. [3] neither do we.

## how do i read a quarterly filing?

**ask for enough detail to find the same number yourself.** a row label and a column heading give you somewhere to start when you open the report.

for a us quarterly report, ask for the company's 10-q filing with the sec. [6] perplexity can summarize financial reports and link to its sources. [5] swap nvidia for the company you're researching.

```
find nvidia's latest 10-q filing and link directly to it. give the fiscal quarter and end date. find total revenue on the income statement. copy the row label, column heading, units and amount. which note explains how the company counts revenue?
```

on a us company's **Financials** tab, follow the line item's link to the exact page in the sec filing. [9] read up to the column heading. look above the table for the units before you put the amount in a spreadsheet.

if perplexity computer cites a number from a financial statement, select the citation. on the web, the filing opens at that line. [10]

if the answer links to a news story, ask for the original sec filing. leave the figure out until you can find it there.

## how do i compare revenue without mixing up periods?

**a quarter and the year to date can end on the same day.** matching the dates alone won't catch that mistake.

perplexity's finance search covers revenue by business segment and geography. its prompt instructions recommend naming the time window you want. [3]

```
compare nvidia's revenue by business segment for the latest quarter in its most recent 10-q and the same quarter a year earlier. link the filing. use the full period headings and original units. flag any segment you can't match. leave missing amounts blank.
```

hide the amounts for a moment. can you still tell how much time each column covers? if one heading says year to date, send this follow-up.

```
return to the filing. show only the columns covering a single fiscal quarter. copy both headings exactly and link the table. if the filing gives only year-to-date figures for a line, say so.
```

keep the company's own segment names beside the amounts. if the names differ across periods, look for an explanation in the notes before comparing them.

## how do i prepare for an earnings call?

**bring a question the last call left open.** start with a change in the accounts, then look for management's explanation in the transcript.

perplexity's finance search can retrieve the last earnings call transcript and company filings. [3] ask it to pair documents from the same reporting period.

```
help me prepare for nvidia's next earnings call. find the latest quarterly filing and the call transcript for that period. give the quarter end date and link both documents. pick a change in revenue. what did management explain? draft one question about what remains unclear.
```

read the exchange around the passage it picks. who offered the explanation? if an analyst suggested a reason and management never confirmed it, keep it on your list of questions.

for your call notes, put the filing link beside the amount. put the transcript link beside the speaker's name.

## why is a quote late or missing?

**look for the time and trading session beside the price.** perplexity finance covers the overnight session for us stocks. [13] that session runs from 9 pm to 4 am eastern, sunday through thursday nights. it skips the night before a us market holiday. [11] the api also offers pre-market and after-hours data. [3]

- **you only want regular trading hours.** on the web, open a stock's **1D** or **5D** chart. open **Advanced** and set **Extended Hours** to **Off**. it starts on. [11]
- **there's a gap in the evening.** after-hours trading ends at 8 pm eastern and the overnight session starts at 9 pm. [11]
- **the price looks old.** ask for the quote time, time zone and session. if you need the closing price for a particular date, name that date in your question. [3]
- **the quote is missing.** give the company name, ticker and exchange. api coverage depends on the symbol, market and available source data. [3]
- **there's still no timestamp.** leave the time unknown in your notes. perplexity warns that market data can arrive late or be incomplete or unavailable for some symbols. [3]

## how much does the perplexity finance api cost?

**`finance_search` costs $5 per 1,000 invocations, plus model tokens.** [3] a single question about several companies can trigger more than one paid call. [3]

add `{"type":"finance_search"}` to the `tools` array in an agent api request. [3] the model uses your question to choose which financial fields to retrieve. [3]

if you choose a model without an effort level, set `max_steps` to at least 3. [3] the default of 1 step leaves too little room to start and run the tool. [3]

when the response includes tool usage, look at `usage.tool_calls_details.finance_search.invocation` for the call count. [3] `usage.cost.total_cost` is an estimate. [7] for the actual charge, open **Billing** in the **API Console**. [7]

## questions

### does perplexity pro include factset and crunchbase?

not the data itself. pro, max and enterprise users can connect either one if they already hold an eligible license with that provider. [10] a standard factset workstation plan doesn't include the access you need by default. [10] to connect, open **Plugins** in the sidebar, find the provider and select **Connect**. [10]

### how do i keep internal files out of a finance search?

don't attach them, and start the search outside any project that holds them. perplexity picks sources by itself, and on enterprise it can search connected file services when they seem relevant. [12] the old **Choose sources** picker is gone from the home search bar. [12] ask your admin before you rely on a prompt to keep a connected drive out.

### which assets does the finance api cover?

perplexity lists public equities and etfs. [3] the tool needs to recognize the symbol. the exchange and region can also affect which fields you get back. [3]

### does the api always return a link to the original filing?

no. `finance_results` includes source urls when available. [3] perplexity's example points to a company overview for a quote. [3] if you need a filing, ask for its direct link and confirm the document opens before saving it.

## sources

1. [find my moat on perplexity finance access, features and data providers](https://www.findmymoat.com/tools/perplexity-finance), checked 29 december 2026
2. [perplexity help on individual plans, search limits and api billing](https://www.perplexity.ai/help-center/en/articles/11187416-which-perplexity-subscription-plan-is-right-for-you), checked 29 december 2026
3. [perplexity finance search capabilities, coverage and api limits](https://docs.perplexity.ai/docs/agent-api/tools/finance-search), checked 29 december 2026
4. [perplexity financial research workshop on citations and data integrations](https://www.perplexity.ai/hub/workshops/financial-research-and-analysis), checked 29 december 2026
5. [perplexity help on summarizing reports and writing prompts](https://www.perplexity.ai/help-center/en/articles/10352971-practical-tips-for-using-perplexity), checked 29 december 2026
6. [perplexity developer changelog on sec filings and quarterly reports](https://docs.perplexity.ai/docs/resources/changelog), checked 29 december 2026
7. [perplexity api pricing and billing](https://docs.perplexity.ai/docs/getting-started/pricing), checked 29 december 2026
8. [seo stuff walkthrough of company and ticker searches in perplexity finance](https://www.seo-stuff.com/blog/perplexity-ai-finance-2026-guide), checked 29 december 2026
9. [f9 finance on links from financial statements to sec filings](https://www.f9finance.com/perplexity-ai-for-finance/), checked 29 december 2026
10. [perplexity help on premium data sources, licensed connectors and filing citations](https://www.perplexity.ai/help-center/en/articles/12870803-premium-data-sources), checked 29 december 2026
11. [perplexity help on overnight stock prices and extended hours](https://www.perplexity.ai/help-center/en/articles/2026122801-overnight-stock-prices-on-perplexity-finance), checked 29 december 2026
12. [perplexity help on internal knowledge search and choosing sources](https://www.perplexity.ai/help-center/en/articles/10352914-what-is-internal-knowledge-search), checked 29 december 2026
13. [perplexity changelog on overnight stock coverage](https://www.perplexity.ai/changelog), checked 29 december 2026
14. [perplexity faq: how much does it cost](https://www.perplexity.ai/hub), checked 28 december 2026
15. [perplexity help: perplexity max](https://www.perplexity.ai/help-center/en/articles/11680686-perplexity-max), checked 28 december 2026

## read next

- [**perplexity vs chatgpt for research and writing** find the source or work on the draft.](https://dusk.bot/vs/perplexity-vs-chatgpt)
- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**how much does the deepseek api cost?** sunday evening can cost double in new york.](https://dusk.bot/ai-plans/deepseek)
- [**how much does kimi cost?** even on a yearly plan, credits reset monthly.](https://dusk.bot/ai-plans/kimi)
- [**how much does openrouter cost?** each standard card top-up has a minimum fee.](https://dusk.bot/ai-plans/openrouter)
- [**what are the best notebooklm alternatives?** keep your files local and still get citations.](https://dusk.bot/alternatives/notebooklm)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
