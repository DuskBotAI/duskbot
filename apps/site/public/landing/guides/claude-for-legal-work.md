---
title: "Claude for legal work | Client privacy and contract review"
description: "Compare Claude’s privacy and retention rules by plan, set up legal plugins and Word redlining, and copy four contract review prompts."
url: https://dusk.bot/guides/claude-for-legal-work
---

# can lawyers use claude for legal work?

**claude can review contracts against your playbook and suggest redlines in word.** [1] ask your bar and your firm before sharing client files.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-for-legal-work#how-made)

anthropic excludes team and enterprise content from training by default. [2] the word add-in ignores your firm’s custom retention settings. [16] open every case claude cites.

## does claude keep client files or train on them?

as of 29 december 2026, anthropic believes lawyers can configure its commercial products to preserve privilege and confidentiality. [2] its june 2026 guidance gives no guarantee for your matter and offers no legal advice. [2]

anthropic says warner, morgan, tate and assini recognized ai-assisted litigation prep by self-represented litigants and lawyers as protected work product. it doesn’t identify the account types. none were appellate decisions. [2]

in morgan, the court approved language allowing uploads where the provider’s contract barred it from training on, retaining or disclosing confidential data beyond what the service required. [2]

these are the rules for ordinary chats. word has separate rules below.

| plan | privilege and confidentiality | model training | chat retention |
| --- | --- | --- | --- |
| consumer (free, pro, max, ultra) [2] [3] [4] | anthropic says the court in united states v. heppner denied privilege for a defendant’s chats. it points to the consumer privacy terms and the lack of direction from his lawyers. [2] | opt-out. [3] anthropic can use chats you allow for improvement. flagged chats can still help train safety models. [22] | anthropic’s retention article names free, pro and max. it doesn’t mention ultra. [4] no fixed expiry stated. normally deleted from servers within 30 days after you delete a chat. with training enabled, de-identified training data can stay up to 5 years. [4] |
| team [2] [5] [6] | commercial terms include confidentiality commitments. anthropic’s view on privilege depends on configuration and practice. [2] | customer content excluded by default. [2] | saved until you delete the conversation. anthropic normally removes the server copy within 30 days of deletion. [5] [6] |
| enterprise [2] [7] | the same commercial confidentiality commitments apply. [2] your firm can also control retention. [2] | customer content excluded by default. [2] | kept indefinitely by default. owners can set a retention period of at least 30 days. chats inside projects follow the project’s period. [7] |

## where does my client’s data go?

**anthropic says it stores commercial customer data in the us.** unless your firm arranges otherwise, processing can also take place in europe, asia and australia. [9] safety review, support and incident response can also happen in other countries where anthropic or its affiliates operate. [9]

its consumer privacy policy describes transfers to the us and other countries outside the uk and european economic area. [8]

anthropic links to separate routing options for enterprise customers on usage-based billing. [9] if your matter has a location restriction, ask your firm to confirm the storage and processing arrangements in its current agreement.

on its most capable models, anthropic keeps prompts and replies for 30 days where safety monitoring requires it. [2] human reviewers can access that material only after an automated flag. [2]

there are longer exceptions. anthropic can retain inputs and outputs flagged for a usage policy violation for up to 2 years. legal requirements can also extend retention. [4] [6]

## what settings should i change before uploading a file?

**start in the account your firm has cleared for the matter.** until you have that clearance, try the examples in anthropic’s legal artifact gallery without adding client data. [17]

1. on a personal account, select your name → **settings** → **privacy**. turn off **help improve our ai models**. [10] avoid the thumbs buttons on sensitive chats on any plan. personal account feedback can keep the whole conversation for up to 5 years. [22] on team and enterprise, anthropic keeps data tied to feedback for 5 years. [6]
2. on enterprise, ask your owner to inspect **organization settings** → **data and privacy**. shortening a period schedules older material for permanent deletion when saved. review the project period separately. a chat inside a project can otherwise stay indefinitely. [7]
3. on team and enterprise, unified claude is available when **chat and cowork unified** is on. [11] **auto** can be the default on pro, max, ultra and team. enterprise defaults to **manual** except in chrome’s cowork side panel. [11]

**auto** can run connector tools marked **needs approval** without asking unless a safety check flags the action. [11] if your message box shows **manual** or **auto**, choose **manual** and review any **always allow** permissions that still apply. [11] on mobile, tap **+** → **permission** → **manually approve**. look under **more** if **permission** is missing. [11]

1. for tools that send email or change records, open the connector → **permissions** → **tool permissions**. choose **always ask** where available. anthropic is rolling this option out, and your organization’s settings take priority. [12] choosing **always allow** for the tool or its group overrides **always ask**. claude may get the same information through another tool without asking. [12]

if you’re comparing [team and enterprise](https://dusk.bot/ai-plans/claude-team-and-enterprise), ask who will manage retention and who can authorize connections to matter folders.

see also: [claude memory](https://dusk.bot/guides/claude-memory)

## which claude legal plugin do i need?

**for contract review or an initial pass over a non-disclosure agreement, look for legal in claude’s plugin directory.** [13] claude supports plugins on every plan. [14]

anthropic’s 12 practice-area plugins run in cowork, which requires pro, max, ultra, team or enterprise. [23] [12] these include tools for commercial and litigation work. [15] enterprise admins enable the legal plugins and connectors in workspace settings. [23]

inspect the services bundled with a plugin before installing it. the **legal** marketplace plugin is for in-house teams and includes 7 connectors for atlassian, box, docusign, egnyte, gmail, google calendar and slack. [13] cowork reaches external services through anthropic’s cloud. [14]

more than 20 legal [connectors](https://dusk.bot/guides/claude-connectors) cover research, document management, contracts and discovery. [23]

- imanage can retrieve document versions. ironclad can retrieve renewal dates and clauses. each requires your own subscription, account and api key. [15]
- courtlistener offers public federal opinions and dockets. [15]
- anthropic lists cocounsel legal as a third-party plugin built and maintained by thomson reuters. [15] your requests and any attached files go to thomson reuters’ cocounsel service. [21] the plugin requires a separate subscription with its connector enabled. [15]

open **customize** → **plugins** → **discover**, select the plugin and choose **add**. [14] the practice-area setup interview asks about your firm’s playbook, escalation chain, risk thresholds and house style. [23]

see also: [claude for small business](https://dusk.bot/guides/claude-for-small-business)

## can claude redline a contract in word?

**yes. anthropic lists pro, max, team and enterprise for word redlining.** [24] the word guide lists the same four plans. [16] neither names ultra, though anthropic’s pricing table includes claude for microsoft 365 on ultra and excludes the free plan. [3]

first, confirm that your firm permits the add-in. a direct connection sends anthropic your conversation, the document content claude reads and any attachments. [16] the add-in ignores custom retention settings. [16] anthropic normally deletes backend inputs and outputs within 30 days, with exceptions and a further cache lasting several hours. [16]

on enterprise, ask your admin to block restricted microsoft purview labels before opening client documents. this can prevent claude from reading protected files or uploading them as attachments. [16]

use trusted documents only. hidden instructions in a counterparty’s comments or markup can expose data or trigger unwanted edits. [16] if you let claude act unsupervised, those instructions can also trigger destructive actions without confirmation. [16] read each confirmation request carefully and decline anything outside the review. [16]

1. to install it yourself, find **claude for microsoft 365** in microsoft appsource and select **get it now**. open word, activate the add-in and sign in with your claude account. [16] if your admin deployed it, activate [claude for word](https://dusk.bot/guides/claude-for-word) under **home** → **add-ins** on windows or **tools** → **add-ins** on mac and sign in. [16]
2. claude can summarize the other side’s tracked changes. [16] if you trust the returned copy, ask claude only to read and summarize it. otherwise, review it without the add-in.
3. in your own trusted draft, turn on tracked changes mode. [16]
4. select the passage you want to change and ask claude to make your edits. [16]
5. review each insertion and deletion in word’s review pane and accept or reject it yourself. [16]

have a lawyer review the final document before it goes out. [16]

## what should i ask claude to do in a contract review?

**give claude a narrow question and require the wording behind every answer.** use a copy with visible page numbers. if the pagination differs between drafts, keep both versions available.

**find the liability caps.** word can link its answers to relevant sections. [16]

```
list each party’s liability cap separately. find every exception and any definition the cap depends on. quote each supporting clause verbatim with its section and printed page. mark anything you cannot locate as unverified. do not infer a missing cap.
```

**compare the contract with your playbook.** the playbook review tool can put each clause beside your firm’s position. [1]

```
compare the agreement with the attached playbook. for each difference, quote the contract clause and the matching playbook rule. give the file, section and page for each quote. distinguish an approved fallback from a deviation. list missing clauses separately. never guess a page.
```

**review the other side’s markup.** use this prompt only with trusted copies. counterparty files can contain hidden instructions. [16] in word, claude can summarize tracked revisions and group them by severity. [16] to compare two separate drafts, attach both to the same chat. [20] keep the comparison separate from any editing request.

```
read and summarize only. use the tracked changes in the open document or compare the two attached drafts. group revisions by severity using our playbook. quote the old and new clause side by side. give each quote’s file, section and page. label insertions and deletions. flag unreadable text and unverified pages. do not edit, accept or reject changes.
```

**build a renewal register.** tabular review links each agreement’s answers to the underlying passages. [1]

```
make one row per agreement. extract the renewal date, notice period, notice method and termination terms. for every entry, quote the exact clause with its file name, section and page. flag conflicting amendments. leave dates unverified if the triggering event is missing.
```

before putting a date in the calendar, read the quoted clause and any amendment it points to. a notice period alone won't tell you the deadline if the agreement starts on an event you haven’t confirmed.

## can i trust claude’s case citations?

**open every case in a primary source.** claude can produce convincing invented quotations. [25] generative ai can invent entire cases. [18]

match the case name, court and date. go to the cited page or paragraph and compare the quotation word for word. read enough of the opinion to confirm the point comes from the court’s reasoning. a passage can quote an argument the court went on to reject. [18]

if you cannot find the opinion or the passage, leave the citation out until you can verify it. asking claude to confirm its own answer gives you another generated answer. [18]

## questions

### does an incognito chat keep client information out of claude’s servers?

no. anthropic excludes incognito chats from model improvement. [22] it normally retains them for 30 days, and enterprise retention rules can extend that period. team and enterprise owners can access them through organizational exports. [19]

### does clearing claude’s history in word delete the uploaded files?

no. clearing history in the add-in’s **settings** removes the browser copy. it leaves messages and attachments held by anthropic in place. reinstalling the add-in also leaves the local history intact. [16]

### can my firm audit claude’s work in word?

word sessions appear in the enterprise compliance api if your organization has enabled it. they do not appear in enterprise audit logs. [16]

### can i use claude to review an old word document?

save a legacy `.doc` file as `.docx` first. the add-in supports word on the web. windows requires microsoft 365 version 2205 build 15202.10000 or later. mac requires word 16.61 build 22040100 or later and macos 13.3 or later. word on ipad and android and perpetual or volume-license editions of word 2016 and 2019 are unsupported. [16]

## sources

1. [anthropic on contract review and tools for legal teams](https://claude.com/solutions/legal), checked 29 december 2026
2. [anthropic’s position on privilege, confidentiality and configuration](https://support.claude.com/en/articles/15707726-using-claude-for-legal-work-privilege-confidentiality-and-how-to-think-about-configuration), checked 29 december 2026
3. [anthropic’s plan comparison and model training defaults](https://claude.com/pricing), checked 29 december 2026
4. [anthropic on consumer chat deletion and training data retention](https://privacy.claude.com/en/articles/10023548-how-long-do-you-store-my-data), checked 29 december 2026
5. [anthropic on conversation retention for team organizations](https://support.claude.com/en/articles/18342806-set-up-and-manage-the-new-unified-claude-experience-for-your-team-organization), checked 29 december 2026
6. [anthropic on commercial data deletion and retention exceptions](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data), checked 29 december 2026
7. [anthropic on enterprise retention settings for chats and projects](https://support.claude.com/en/articles/10440198-configure-custom-data-retention-controls-for-enterprise-plans), checked 29 december 2026
8. [anthropic’s privacy policy on international data transfers](https://www.anthropic.com/legal/privacy), checked 29 december 2026
9. [anthropic on commercial data storage and processing locations](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 29 december 2026
10. [anthropic on switching off model improvement](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
11. [anthropic on manual and automatic permissions in unified claude](https://claude.com/docs/cowork/overview), checked 29 december 2026
12. [anthropic on cowork plans and connector approval settings](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 29 december 2026
13. [claude marketplace listing for the legal plugin](https://claude.com/marketplace/plugins/legal), checked 29 december 2026
14. [anthropic on plugin availability, installation and connections](https://support.claude.com/en/articles/13837440-use-plugins-in-claude), checked 29 december 2026
15. [anthropic’s legal plugin repository and connector subscription requirements](https://github.com/anthropics/claude-for-legal), checked 29 december 2026
16. [anthropic’s word add-in guide, data handling and supported versions](https://claude.com/docs/office-agents/word), checked 29 december 2026
17. [anthropic’s gallery of legal artifacts with example data](https://claude.com/changelog/artifacts-for-legal), checked 29 december 2026
18. [us bankruptcy court for new mexico on invented cases, verifying quotations and pinpoint citations](https://www.nmb.uscourts.gov/sites/default/files/NM%20Bankruptcy%20Court%20AI%20Guidance.pdf), checked 29 december 2026
19. [anthropic on incognito chat retention and organization exports](https://support.claude.com/en/articles/12260368-use-incognito-chats), checked 29 december 2026
20. [anthropic on attaching multiple documents to a claude chat](https://support.claude.com/en/articles/8241126-upload-files-to-claude), checked 29 december 2026
21. [thomson reuters on how the cocounsel legal connector receives requests from claude](https://www.thomsonreuters.com/en-us/help/cocounsel/legal/integrations/connectors/cocounsel-legal-mcp-connector), checked 29 december 2026
22. [claude privacy: consumer model training](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training), checked 29 december 2026
23. [claude changelog: legal connectors and plugins](https://claude.com/changelog/legal-connectors-and-plugins), checked 29 december 2026
24. [claude changelog: word redlining](https://claude.com/changelog/claude-for-word-redlining), checked 29 december 2026
25. [claude help: misleading responses](https://support.claude.com/en/articles/8525154-claude-is-providing-incorrect-or-misleading-responses-what-s-going-on), checked 29 december 2026

## read next

- [**does anthropic offer free access to claude for teachers?** a school login isn’t permission to share records.](https://dusk.bot/guides/claude-for-teachers)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)
- [**can claude generate images?** from svg code to a png you can use.](https://dusk.bot/guides/can-claude-generate-images)
- [**how do i use chatgpt translate?** tell it who will read the translation.](https://dusk.bot/guides/chatgpt-translate)
- [**how do i get chatgpt wrapped for 2026?** your highlights and your real chat counts.](https://dusk.bot/guides/chatgpt-wrapped)
- [**what are claude artifacts and how do i share them?** share the work without a public chat link.](https://dusk.bot/guides/claude-artifacts)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
