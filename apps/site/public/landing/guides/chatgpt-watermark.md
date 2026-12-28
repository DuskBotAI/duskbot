---
title: "ChatGPT watermark guide for text, images and audio"
description: "Find out when ChatGPT watermarks text in the EU, how to verify images and audio, and what to show if someone questions your writing."
url: https://dusk.bot/guides/chatgpt-watermark
---

# does chatgpt have a watermark?

**eligible chatgpt and codex text has carried an invisible watermark in the european union since 2 december 2026.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/chatgpt-watermark#how-made)

chatgpt doesn’t add it outside the eu, and openai’s text detector isn’t public. [1] anyone can check images and audio at [openai.com/verify](https://openai.com/verify). [4] chatgpt images carry c2pa data and a synthid watermark. [2]

## which chatgpt watermarks can i check myself?

**you can verify images and audio yourself on the web.** [4] openai lists the file types its public tool accepts. it gives no country, device or plan restrictions for that tool. [4]

| content | where it applies | visible? | who can check it? |
| --- | --- | --- | --- |
| text [1] [2] | eligible chatgpt and codex replies in the eu across all plans. api customers can opt in worldwide | no. textgrain creates a pattern in word choices | openai and the researchers and institutions it approves |
| image [3] [4] | supported images from chatgpt, codex and the openai api | no. c2pa data in the file and synthid in the pixels | anyone at openai.com/verify |
| audio [2] [4] | supported audio from chatgpt and the openai api | inaudible. synthid sits in the audio itself | anyone at openai.com/verify |

## does chatgpt watermark text in the us?

**no. chatgpt adds the text watermark in the eu only.** [1] the eu rollout covers eligible replies on every chatgpt plan, including free. [1]

two dates matter here. openai announced text watermarking on 5 october 2026 and opened it to api customers that day. [1] its 2 december update confirmed that eligible chatgpt and codex replies in the eu now carry the mark. [1]

if you use another app built on the openai api, ask the app’s maker whether it opted in. the api leaves text watermarking off by default worldwide. [1] customers can turn it on for eligible models through their project or organisation settings. [2]

## are odd spaces in copied text a chatgpt watermark?

**odd spaces and stray symbols in pasted text are no proof of a watermark.** [2] openai’s system, called textgrain, adds no hidden characters, invisible spaces or unusual punctuation. [2]

here’s our example. a train can `arrive late` or `get in late`. either choice sounds ordinary.

as the model writes, textgrain slightly changes the odds of choosing each possible word or word part. [2] these pieces are called tokens. [2] across a passage, the choices form a statistical pattern that openai’s detector can look for. [2]

a third-party ai writing detector typically looks at the finished text and estimates whether ai wrote it. [2] a score from that kind of detector doesn’t show that it found openai’s watermark. [2]

## how accurate is openai’s text watermark detector?

**in tests on psychology answers, openai found about 80% of watermarks at 200 tokens and 95% at 400 tokens.** [1] 200 tokens is roughly 150 words in english. [2]

openai set a **1% target false alarm rate** for those tests. [1] a false alarm means the detector reports a watermark in a passage that has none. [1]

the 95% figure answers a narrow question. given passages that already carry a watermark, how often does the detector find it? [1] it doesn’t mean there’s a 95% chance chatgpt wrote a particular essay that someone flagged.

the results were much lower for maths answers, where the model has fewer ways to say the same thing. [1] detection also varies by language. [2]

even a correct result says nothing about whether the claims are true. [1] if that’s the concern, [look up the evidence behind the answer](https://dusk.bot/guides/how-accurate-is-chatgpt).

## can a chatgpt watermark remover prove it worked?

**a site selling text watermark removal can’t show you that it worked through openai’s public tools.** [2] openai doesn’t offer a public text detector. [1]

openai published the textgrain code on 8 december 2026. [1] access to its detector still requires approval, and the current programme covers qualifying research and academic work. [2]

a count of unusual characters tells you nothing about the statistical pattern in the wording. [2] we don’t help remove or defeat watermarks.

## how do i check a chatgpt image watermark?

**start with the original image file if you have it.** [2]

1. open [openai.com/verify](https://openai.com/verify) and select **Upload a file**. [4]
2. choose one png, jpg, webp or gif file. [4]
3. read the result for c2pa data and a synthid watermark. [4]

**c2pa data** can tell you which tool processed a file and when. [2] **synthid** is an invisible signal in the image pixels. [3]

- **openai signal found.** an openai tool likely processed the image. [2] if someone [edited a photo in chatgpt](https://dusk.bot/guides/can-chatgpt-edit-photos), the result alone can’t tell you how much of the original changed. [2]
- **no signal found.** the image could still have come from openai. [2] older files and unsupported models are among the reasons a result can come back empty. [2] ask for the original export and where it came from.

the same tool accepts audio files, including mp3 and wav. [4] openai says clips between 10 and 60 seconds generally give the best results. [2]

## what if someone accuses me of using chatgpt?

**ask for the exact passage and the report behind the accusation.** openai’s detector is open only to approved groups, so the report most likely comes from another company’s tool. [2] even a genuine watermark can’t identify your account, reveal your prompt or measure how much you wrote. [1]

1. keep a copy of the work you submitted. open your document’s version history and find the earliest draft of the disputed passage.
2. put that draft beside the final version. point out a change you made and the source or feedback that led to it.
3. if you used chatgpt, explain what it did. for a [grammar review](https://dusk.bot/guides/chatgpt-grammar-check), show your original wording and which suggestions you accepted.

if you need your chat records, open **Settings** → **Data Controls** → **Export** to [download your chatgpt data](https://dusk.bot/guides/export-chatgpt). [5] share only the relevant parts.

here’s a reply you can adapt.

```
could you send me the passage you’re concerned about and the full report, including the name of the tool? i’d like to understand what it measured. i can walk you through my drafts, sources and version history and explain how i reached the final wording.
```

see also: [chatgpt translate](https://dusk.bot/guides/chatgpt-translate), [chatgpt cover letter](https://dusk.bot/guides/chatgpt-cover-letter)

## questions

### can i upload a pdf to see if chatgpt wrote my essay?

no. openai’s public verifier looks for c2pa data in supported pdf exports. [2] that can tell you about the file’s history. it doesn’t run the text watermark detector on the words inside. [2]

### does every image with c2pa data come from ai?

no. camera makers and news organisations also use c2pa to record where images came from. [2] look for a signal that the verifier links to openai. [4]

### does openai keep files i upload for verification?

openai says it processes those uploads only to look for supported signals. [2] it doesn’t use them to train its models and keeps them only if the law requires it. [2]

### can openai’s verifier detect images made with other ai tools?

openai designed its verifier to recognise signals from its own tools. [2] an empty result leaves open the possibility that another ai tool made the image. [2]

## sources

1. [openai on the eu text watermark rollout and detection results](https://openai.com/index/eu-text-provenance), checked 29 december 2026
2. [openai help on textgrain, synthid and content credentials](https://help.openai.com/en/articles/8912793-provenance-signals-in-content-processed-by-openai-tools), checked 29 december 2026
3. [openai on image and audio watermarks](https://openai.com/index/advancing-content-provenance/), checked 29 december 2026
4. [openai’s public verifier for images, audio and pdfs](https://openai.com/verify), checked 29 december 2026
5. [openai help on exporting chatgpt data](https://help.openai.com/en/articles/12677804-what-is-chatgpt-faq), checked 29 december 2026

## read next

- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**claude vs chatgpt: which should you use?** five projects or five files per project.](https://dusk.bot/vs/claude-vs-chatgpt)
- [**deepseek vs chatgpt: which should you use?** where your chats go and what one job costs.](https://dusk.bot/vs/deepseek-vs-chatgpt)
- [**can chatgpt make videos?** gifs in chat, realistic video by plugin.](https://dusk.bot/guides/can-chatgpt-make-videos)
- [**how do i find archived chats in chatgpt?** your archived chats still show up in search.](https://dusk.bot/guides/chatgpt-archived-chats)
- [**where did chatgpt canvas go and what replaced it?** the editor moved into the reply.](https://dusk.bot/guides/chatgpt-canvas)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
