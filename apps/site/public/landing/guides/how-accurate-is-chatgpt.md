---
title: "How accurate is ChatGPT? What the tests really measure"
description: "See how ChatGPT scored on news, factual questions and summaries. Learn which answers to trust and how to verify a claim in one minute."
url: https://dusk.bot/guides/how-accurate-is-chatgpt
---

# how accurate is chatgpt?

**chatgpt has no single accuracy rate.** [4] trust it for a first draft, but verify important facts against the original source. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/how-accurate-is-chatgpt#how-made)

in november 2026, openai found factual errors in 10.1% of replies from gpt-6.2 in chatgpt (plus and pro). [1] it chose conversations where users had flagged mistakes by earlier models. [1] that figure doesn’t measure everyday use. [1]

## how often does chatgpt get things wrong?

**in the same openai test of gpt-6.2 (plus and pro), 1.5% of individual claims were wrong and 10.1% of replies contained an error.** [1] a reply can contain a dozen correct facts and still give you the wrong deadline. the studies below count different things, so you can’t average their scores.

on two other sets of prompts, one heavy on facts and one with high stakes, gpt-6.2 stayed below that 10.1%. [1] an ai grader with web access scored the november replies. [1] the december test used separate automated graders for general factual errors and repeated mistakes. [4]

in its report on a separate december test of 1,000 flagged chats, openai writes, “Their error rates should therefore not be interpreted as estimates of factual-error rates across ChatGPT traffic.” [4]

at comparable simulated response times, gpt-6.3 astra and gpt-6.2 sol repeated the original mistake at similar rates. [4] at the highest standard reasoning setting, gpt-6.3 astra repeated fewer original mistakes than gpt-6.2 sol. [4] its general factual error rate was slightly higher than those of gpt-6.2 sol and gpt-6.2 astra. [4]

| test and date | version | what the researchers measured | result |
| --- | --- | --- | --- |
| openai, 23 november 2026 [1] | gpt-6.2 in chatgpt (plus and pro) | new replies to conversations where users had reported factual mistakes | 10.1% of replies contained an error. 1.5% of claims were wrong |
| openai, 23 november 2026 [1] [10] | gpt-6 luna, 29 october version (luna is the default on free and go) | replies to the same set of previously reported problems | 24.6% of replies contained an error |
| openai, 11 december 2026 [4] | gpt-6.3 astra and gpt-6.2 sol | how often each repeated the original mistake across 1,000 selected chats, at the highest standard reasoning setting | 3.4% for astra and 4.3% for sol. a different mistake could still slip through |
| bbc and ebu, may to june 2025 [5] | chatgpt free, gpt-4o | journalists reviewed 678 news answers for accuracy, sources, context and other issues | 36% had a significant issue. 24% had a significant sourcing issue |
| vectara, 30 november 2026 [6] [10] | gpt-6 sol (different from chatgpt’s current defaults) | whether summaries stuck to the facts in the original articles | 93.5% consistent with the source. 6.5% contained a hallucination |
| openai simpleqa, september 2025 [2] | gpt-5-thinking-mini (an older model) | short factual questions with a single answer | 22% right, 26% wrong, 52% unanswered |
| openai simpleqa, september 2025 [2] | o4-mini (an older model) | the same short factual questions | 24% right, 75% wrong, 1% unanswered |

see also: [chatgpt video analysis](https://dusk.bot/guides/can-chatgpt-analyze-videos)

## when can i trust chatgpt?

**trust it with wording you can judge yourself. look up facts that could change what you do next.** openai warns that chatgpt can invent dates, quotes and entire studies. [3]

| what you ask for | how much to trust it | what to do before using it |
| --- | --- | --- |
| a warmer email or a shorter paragraph | trust it for the wording | read it once for promises you didn’t make |
| ideas for a title or presentation | trust it for ideas | pick the ones that fit your audience |
| a summary of your notes | check it | compare decisions, names and deadlines with the original |
| a calculation or spreadsheet total | check it | repeat the calculation in a calculator or spreadsheet, or ask chatgpt to use data analysis if available. [3] |
| a news update, quote or study | check it | find the claim in the original article or paper |
| a medical or legal decision | do not use it alone | ask a doctor or a qualified lawyer |

for [grammar edits](https://dusk.bot/guides/chatgpt-grammar-check), ask it to preserve every fact and flag any change in meaning. a smoother sentence can still say something you never meant.

see also: [chatgpt water use](https://dusk.bot/guides/how-much-water-does-chatgpt-use)

## how can i check a chatgpt answer in one minute?

**pick the claim that matters most, ask for evidence and open two sources yourself.** start with the detail that would change your decision if it were wrong.

1. **ask for sources.** paste this follow-up into the same conversation.

```
search the web for evidence for your last answer. pick the claim that matters most. give me two independent sources, including the original source if available. link directly to each and show the exact passage that supports the claim. give the publication dates. say what you couldn't verify. what would change your answer?
```

1. **open both links.** select a citation in the reply. on the web, choose **•••** → **View sources**, or **Sources** if you see it. [8]
2. **find the evidence.** search each article for the name, number or phrase. read the sentence around it. look for a date, country or exception that changes the meaning.
3. **read what would change the answer.** if it depends on your location, plan or deadline, give chatgpt that detail and ask again.

if both articles repeat the same press release, you have one source. if you can’t find the evidence in a minute, leave the claim out until you can.

## did chatgpt really get 45% of news answers wrong?

**the 45% figure covers four assistants and several kinds of problems.** the bbc and ebu found a significant issue in 36% of chatgpt’s answers. [5]

you can follow the numbers yourself. the [bbc announcement](https://www.bbc.co.uk/mediacentre/2025/new-ebu-research-ai-assistants-news-content) gives the combined result for chatgpt, copilot, gemini and perplexity. across all four, 20% of answers had major accuracy problems. [9]

open the [full study](https://www.ebu.ch/files/live/sites/ebu/files/Publications/Intelligence/open/EBU-Intelligence-BBC_News_Integrity_in_AI_Assistants_Report_2025.pdf) at page 10 for the breakdown by assistant. page 62 identifies the chatgpt model as gpt-4o, the default on the free plan during the study. [5]

page 16 shows why following the link matters. in may 2025, chatgpt named francis as pope after leo xiv had succeeded him. one citation led to a wikipedia article about the finnish broadcaster yle. [5]

## why does chatgpt make things up?

**chatgpt learns to predict which words come next. a convincing answer can follow that pattern and still be false.** openai calls this a hallucination. [2]

spelling follows patterns. someone’s birthday is harder to work out from the surrounding words. unless the model has enough information, it can fill the gap with a plausible date. [2]

there’s another reason. some tests reward a lucky guess and give no points for admitting uncertainty. look at the simpleqa results above. o4-mini got slightly more questions right, yet it gave wrong answers nearly three times as often as gpt-5-thinking-mini. [2]

simpleqa also deliberately includes questions that tripped up earlier models. openai says the test leaves open whether getting short answers right predicts how well a model writes a long answer full of facts. [7]

## how do i get more accurate answers from chatgpt?

**use web search for something recent, more thinking for a problem with several steps and your own file for a question about a document.** [10] [11]

**if the answer could have changed**

on the web, open the message box and select **+** → **Web search**. you can also type `@` and choose **Web search**. it works on free, go, plus, pro, business, enterprise and edu, and when signed out. search also works in the desktop and mobile apps. [8]

include the country and date you care about. if you get an old answer, ask it to search the organisation’s own site for a newer announcement.

**if the question takes several steps**

on free and go, choose **Think** in the message box on the web. on mobile, choose **+** → **Think harder**. that gives gpt-6 luna more time for one message. [10]

on plus, open the picker in the message box and choose **Medium** or **High**. higher reasoning can use more of your [chatgpt allowance](https://dusk.bot/ai-plans/chatgpt-limits). [10] openai found that more thinking tended to reduce repeated mistakes in its december test. [4]

**if the answer is in a file you have**

on the web, select **+** → **Add photos & files**. document uploads work on free and paid plans, subject to account settings and usage limits. supported mobile apps accept documents too. [11]

```
use only the attached document. for each answer, give the section heading and a short quote i can find in the original. keep any conditions or exceptions. if the document doesn't say, write “not stated”.
```

for [meeting notes](https://dusk.bot/use-cases/meeting-notes), ask it to separate suggestions from decisions. compare each deadline with the line where someone agreed to it.

## what should i do when chatgpt gives me a wrong answer?

**give it the original evidence and ask which other parts of the answer need to change.** correcting a date alone won’t fix a schedule built around it.

```
the original source says [paste the relevant passage]. compare it with your last answer. list every claim that needs correcting, then rewrite the answer. flag anything the passage leaves unresolved.
```

if chatgpt can’t read the source, paste the relevant passage yourself. openai says technical problems and paywalls can prevent access to a website. [3]

if the correction still conflicts with the original, use the original. for more ways to narrow a question, see our [chatgpt prompts](https://dusk.bot/guides/chatgpt-prompts).

## questions

### is chatgpt reliable when it says it’s confident?

no. in openai’s original simpleqa tests, the models overstated their confidence. asking for a confidence percentage tells you less than finding the supporting passage in the source. [7]

### can chatgpt tell if someone used ai to write an essay?

no. openai says chatgpt can’t reliably identify ai-written text or even recognise whether it wrote the text itself. don’t use its verdict as evidence against a student. [3]

### why did chatgpt miss a chart in my pdf?

images inside files saved as project files or custom gpt knowledge may be left out. attach the pdf directly to the conversation or upload the chart separately as an image. [11]

### does a high score for summaries mean the original article is true?

no. vectara measures how closely a summary follows the original document. a summary can repeat an error in the article and still agree with its source. [6]

## sources

1. [openai’s gpt-6.2 in chatgpt system card, figure 3](https://deploymentsafety.openai.com/gpt-6-2-chatgpt/gpt-6-2-chatgpt.pdf), checked 29 december 2026
2. [openai on why language models hallucinate and the simpleqa results](https://openai.com/index/why-language-models-hallucinate/), checked 29 december 2026
3. [openai help on chatgpt accuracy and invented sources](https://help.openai.com/en/articles/8313428-does-chatgpt-tell-the-truth), checked 29 december 2026
4. [openai’s gpt-6.3 astra system card, section 3.4.1](https://deploymentsafety.openai.com/gpt-6-3-astra/gpt-6-3-astra.pdf), checked 29 december 2026
5. [bbc and ebu, news integrity in ai assistants, full october 2025 report](https://www.ebu.ch/files/live/sites/ebu/files/Publications/Intelligence/open/EBU-Intelligence-BBC_News_Integrity_in_AI_Assistants_Report_2025.pdf), checked 29 december 2026
6. [vectara’s hallucination leaderboard and summary testing method](https://github.com/vectara/hallucination-leaderboard/), checked 29 december 2026
7. [openai on how simpleqa questions are chosen and scored](https://openai.com/index/introducing-simpleqa/), checked 29 december 2026
8. [openai help on searching the web and opening sources in chatgpt](https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt), checked 29 december 2026
9. [bbc announcement of the international study of ai news answers](https://www.bbc.co.uk/mediacentre/2025/new-ebu-research-ai-assistants-news-content), checked 29 december 2026
10. [openai help on choosing a model and thinking level in chatgpt](https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt), checked 29 december 2026
11. [openai help on uploading files and reading images in documents](https://help.openai.com/en/articles/8555545-uploading-files-audio-and-videos-to-chatgpt), checked 29 december 2026

## read next

- [**does copilot use chatgpt?** a shared model doesn't share your chats.](https://dusk.bot/guides/does-copilot-use-chatgpt)
- [**is chatgpt safe to use?** turning off training keeps your chats.](https://dusk.bot/guides/is-chatgpt-safe)
- [**gemini notebook (formerly notebooklm) vs chatgpt** leave out the file with the answer.](https://dusk.bot/vs/notebooklm-vs-chatgpt)
- [**perplexity vs chatgpt for research and writing** find the source or work on the draft.](https://dusk.bot/vs/perplexity-vs-chatgpt)
- [**what's the best ai tool for students?** pick a tool for the work due this week.](https://dusk.bot/guides/best-ai-for-students)
- [**what are the best chatgpt apps to connect?** which apps can read, edit or send?](https://dusk.bot/guides/best-chatgpt-apps)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
