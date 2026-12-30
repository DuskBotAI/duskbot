---
title: "Can Claude generate images? Photos, SVGs and PNGs"
description: "Find out why Claude gave you code, how to save an SVG or design as a PNG, and what to ask for when you need a photo or illustration."
url: https://dusk.bot/guides/can-claude-generate-images
---

# can claude generate images?

**claude can’t generate photos or illustrations on its own.** [1] on the web and desktop, it can draw diagrams, plot charts and build interactive visuals in chat. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/can-claude-generate-images#how-made)

ask for an svg artifact for an icon, or use claude design for a page layout. [3] [4] for a photo, ask claude to write a prompt for an image generator.

## what kinds of pictures can claude make?

claude can build a pottery class poster around a photo you already have. [4] keep the date in an editable text layer so you can reuse the poster next month. [4]

| what you want | can claude make it? | what to ask for or use |
| --- | --- | --- |
| a photo of hands shaping clay [1] | no, on its own. [1] | an image generator that takes a text prompt |
| a watercolour of the studio [1] | no, on its own. [1] | an illustration generator, with a description of the scene and painting style |
| a bowl icon [3] | yes, as an svg artifact. [3] | a curved outline with a flat base and a transparent background |
| a booking flowchart [2] | yes. [2] | a diagram with a branch that sends people to the waiting list when a class fills up |
| a chart of bookings by date [3] | yes, including a png file. [3] | a bar for each class date, excluding cancelled bookings |
| a chart you can explore [2] | yes. [2] | an interactive chart from your csv with a filter for each instructor |
| a poster or clickable booking demo [4] | yes, in claude design. [4] | a one-page poster with the class details, or a prototype that takes you from choosing a date to confirming a place |

see also: [claude motion](https://dusk.bot/guides/claude-motion)

## why did claude give me code instead of a picture?

**the code may already contain your drawing.** claude builds its visuals with html and svg, the same formats a browser can display. [1]

if you asked for an icon and got a block of code, try this follow-up.

```
turn the drawing above into a standalone svg artifact and show me the preview. keep the background transparent. leave a little space around the edges so the outline doesn’t touch the frame.
```

you can ask for a wider rim or a thinner outline in the same chat. [1]

if you already have a complete svg, copy everything from the opening `svg` tag through the closing `svg` tag. paste it into a plain text file, save it as `bowl.svg` and open it in a browser. [5] leave out the backticks around the code.

## how do i get claude to show a chart or diagram in chat?

**ask for the diagram by name and tell claude what you want to see change.** claude chooses when to draw a visual automatically, so a question about a process can still get a text answer. [2]

```
draw the booking process as a flowchart. start when someone picks a date. show what happens if there’s a place left, if the class is full, and if someone cancels. put the decision on each branch.
```

as of 29 december 2026, custom visuals are in beta for everyone using chat or cowork on the web and desktop. [2] there’s nothing to switch on. [2]

if a complicated diagram comes out poorly, anthropic recommends opus for visualisation tasks. [2]

to keep a diagram you’ll revise later, choose **save as artifact**. claude doesn’t save an inline visual as a separate file automatically. [2] the [guide to claude artifacts](https://dusk.bot/guides/claude-artifacts) covers working on it after the first draft.

## how do i save a claude image as a png?

**for a finished claude design, open it and choose share → export → png.** [4] to start a new layout, select **output** → **design** in the message box. [4]

**for an svg**, use inkscape to turn the drawing into a png.

1. for the bowl artifact, ask claude for the complete svg code and save it as `bowl.svg` as above. [5] for an inline visual, choose **download**. the listed formats are `.svg` and `.html`. use the svg file for these steps. [2]
2. open the svg in inkscape. choose **file** → **export** and select **png**. older versions call it **file** → **export png image**. [16] [7] the shortcut is `ctrl` + `shift` + `e` on windows and linux, or `cmd` + `shift` + `e` on a mac. [6]
3. choose **page** to keep the space around the icon, or **drawing** for a tight crop. [7] newer versions may label the export areas differently. use the preview to see how much space surrounds the icon. [16]
4. set the image width in pixels, give the png a filename and click **export**. [7]

keep the original svg. if you need a larger picture later, export it again at the new size.

**for a chart**, you can skip the conversion. with file creation on, ask claude for a downloadable png. [3]

```
make a bar chart from the booking totals above. label each bar with its value. give me the finished chart as a downloadable png with a white background.
```

if you’re pasting into slides, **copy as image** takes a still snapshot. [2]

see also: [claude design skills](https://dusk.bot/guides/claude-design-skill)

## what should i ask claude if i need a photo or illustration?

**ask claude to write the prompt for an image generator.** tell it where the picture will go, who will see it and which parts of the layout need to stay empty.

```
write one prompt i can paste into an image generator.

i need a portrait photo for a poster advertising a beginner pottery class. show a pair of hands shaping a bowl on a wheel. keep the hands and bowl in the lower half. leave a quiet stretch of pale studio wall above them for a headline i’ll add later.

describe the camera angle, lighting, colours, textures and aspect ratio. keep the scene believable for a working studio. exclude lettering, logos and watermarks. return only the finished prompt.
```

paste the result into your image generator. for an illustration, replace the photography instructions with the medium you want, such as watercolour on rough paper.

add the headline and date in claude design afterwards. that way, changing saturday to sunday takes a text edit. [4]

## can i generate a photo without leaving claude?

**yes. higgsfield makes a [custom connector](https://dusk.bot/guides/claude-connectors) that lets you request images inside a claude conversation.** higgsfield generates the picture. [8]

your prompt and any reference pictures go to another company. higgsfield processes personal data in the us and may send it to other countries. its privacy policy doesn’t say where it stores your prompts or pictures. [17]

under its standard terms, higgsfield may use your inputs and results to train its models. you can stop future training on your content by deleting that content or your account. separate enterprise agreements have different terms. [9]

higgsfield requires you to be at least 18, or older if your local age of majority is higher. it excludes us-embargoed countries. [9] claude also requires you to be at least 18, or older where the local minimum is higher, and in a supported region. [11]

as of 29 december 2026, higgsfield offers a trial to eligible accounts and requires a paid higgsfield plan afterwards. ask for the credit cost before generating. [8]

on claude’s free plan, you can add one custom connector. on team and enterprise, someone with the appropriate organisation permissions has to add it first. [10]

anthropic hasn’t verified custom connectors like this one. [10] review the permissions before granting access. a custom connector can change or delete data if its tools and permissions allow it. [10]

watch for look-alike servers. use the exact address from higgsfield’s setup guide.

1. on a personal account, open the **connectors** page at `claude.ai/customize/connectors` and choose **+ add** → **add custom connector**. [10] higgsfield’s guide says **settings** → **plugins**, so the label may differ. [8] on team and enterprise, an owner chooses **organization settings** → **connectors** → **add** → **custom** → **web**. [10]
2. enter `https://mcp.higgsfield.ai/mcp` as the server address. [8] if claude shows **continue**, select it and confirm the name is **higgsfield**. [10] [8]
3. on a personal account, choose **add** → **connect**. [8] on team and enterprise, the owner clicks **add**, then each member chooses **connect** next to **higgsfield** on the **connectors** page. [10] sign in with your higgsfield account. you don’t need an api key. [8]
4. in the chat where you want to make the picture, click **+** at the bottom left → **connectors** and turn **higgsfield** on. [10]

see also: [perplexity image generation](https://dusk.bot/guides/can-perplexity-generate-images)

## can claude read a photo or screenshot i upload?

**yes. claude can examine an uploaded picture and answer questions about it.** [1] for a screenshot of a poster, ask which words are hard to read and where the eye goes first.

crop out private messages and account details before uploading. anthropic transfers personal data to its servers in the us or to other countries outside the eea and the uk. [12] model training is opt-out on free, pro, max and ultra. team and enterprise have no training by default. [13]

on a personal account, go to **settings** → **privacy** → **help improve our ai models** to turn training off. [14] anthropic makes exceptions for safety reviews and material you choose to report. [12]

click **+** at the bottom left of the chat box, choose **add files or photos**, select your picture and click **open**. [15]

- **formats** include jpeg, png, gif and webp. [15]
- **dimensions** can reach 8,000 × 8,000 pixels. [15] anthropic recommends at least 1,000 × 1,000 for analysis. [15]
- **ordinary chat uploads** allow 20 files per chat and 500 mb per file. enterprise upload checks can lower that to 30 mb or less. [15]
- **file creation** limits uploads and downloads to 30 mb per file when claude works on files in its computing environment. [3]

if the detail you care about is a tiny label, crop a second copy around that label. send the whole picture alongside it so claude can see where it belongs.

## questions

### why can’t i see claude’s diagram on my phone?

custom chat visuals don’t render in the ios or android apps. open the conversation on the web or desktop. [2] claude design works differently. you can request a design on your phone, then open it in **artifacts** to view or edit it. [4]

### do i need claude pro to make a design?

no. as of 29 december 2026, claude design is on by default on free, pro, max, ultra, team and enterprise. [4] it draws from your [regular claude usage allowance](https://dusk.bot/ai-plans/claude-limits), including the usage you spend in claude code. [4] design systems aren’t part of the free plan, though you can still download any you own. [4]

### can claude see pictures inside a pdf or word document?

claude reads pictures in pdfs of up to 100 pages. for pdfs of 101 to 1,000 pages, it reads the text only. [15] if the picture is inside a word document, upload it separately. claude extracts text from non-pdf documents and skips the embedded pictures. [15]

### will someone else see the interactive chart if i share the chat?

a recipient needs to sign in and open the shared chat on the web or desktop. visuals from cowork sessions won’t appear through a share link. [2] if the recipient needs the numbers without the controls, send a static copy of the chart. [2]

## sources

1. [anthropic on what images claude can produce](https://support.claude.com/en/articles/9002504-can-claude-produce-images), checked 29 december 2026
2. [anthropic on custom visuals in chat and cowork](https://support.claude.com/en/articles/13979539-custom-visuals-in-chat-and-cowork), checked 29 december 2026
3. [anthropic on file creation, svg artifacts and png charts](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude), checked 29 december 2026
4. [anthropic on creating, editing and exporting claude designs](https://support.claude.com/en/articles/14604416-get-started-with-claude-design), checked 29 december 2026
5. [mdn on saving svg code and viewing it in a browser](https://developer.mozilla.org/en-US/docs/Web/SVG/Tutorials/SVG_from_scratch/Getting_started), checked 29 december 2026
6. [tutorial tactic on inkscape export shortcuts for mac, windows and linux](https://tutorialtactic.com/blog/inkscape-shortcuts/), checked 29 december 2026
7. [inkscape beginners’ guide to exporting a png](https://inkscape-manuals.readthedocs.io/en/latest/export-png.html), checked 29 december 2026
8. [higgsfield on generating images inside claude and trial eligibility](https://higgsfield.ai/claude-ai-image-generator), checked 29 december 2026
9. [higgsfield terms on age, regional restrictions and model training](https://higgsfield.ai/terms-of-use-agreement), checked 29 december 2026
10. [anthropic on custom connector access and permissions](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
11. [anthropic consumer terms on age and supported regions](https://www.anthropic.com/legal/consumer-terms), checked 29 december 2026
12. [anthropic privacy policy on data transfers and training exceptions](https://www.anthropic.com/legal/privacy), checked 29 december 2026
13. [anthropic’s comparison of model training defaults by plan](https://claude.com/pricing), checked 29 december 2026
14. [anthropic on changing model improvement settings](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
15. [anthropic on image uploads and pictures embedded in documents](https://support.claude.com/en/articles/8241126-upload-files-to-claude), checked 29 december 2026
16. [inkscape release notes on the redesigned export menu, formats and preview](https://wiki.inkscape.org/wiki/Release_notes/1.2), checked 29 december 2026
17. [higgsfield privacy policy on us processing, international transfers and data retention](https://higgsfield.ai/privacy-policy), checked 29 december 2026

## read next

- [**claude vs chatgpt: which should you use?** five projects or five files per project.](https://dusk.bot/vs/claude-vs-chatgpt)
- [**how do i make a flyer with chatgpt?** make the flyer. proof it on paper.](https://dusk.bot/guides/chatgpt-flyer)
- [**how many images can i generate with chatgpt free?** your reset time is in the limit notice.](https://dusk.bot/guides/chatgpt-image-limit)
- [**how do i install and use claude for excel?** follow a total back to its source cells.](https://dusk.bot/guides/claude-for-excel)
- [**can lawyers use claude for legal work?** ask for the clause and the page.](https://dusk.bot/guides/claude-for-legal-work)
- [**how do i use claude for outlook without letting it send mail?** claude drafts the reply. you click send.](https://dusk.bot/guides/claude-for-outlook)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
