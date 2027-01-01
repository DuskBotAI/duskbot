---
title: "Claude Code student discount and campus access"
description: "Anthropic has no standard student rate for Claude Pro. See how to find campus access, activate Copilot Student and avoid separate API charges."
url: https://dusk.bot/guides/claude-code-student-discount
---

# can students get a discount on claude code?

anthropic offers no standard student discount on claude pro, which includes claude code. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-student-discount#how-made)

before you pay, ask your university’s help desk if your student account includes claude code. [4] if you need your own subscription, pro costs $20 a month in the us. [1]

## which coding tools can i get as a student?

if your assignment requires the `claude` command, look for claude code by name. github’s student offer covers copilot. you still need a separate way to sign in to claude code. [8] [16]

offers and application dates as of 29 december 2026.

| route | who qualifies | what you get | the catch |
| --- | --- | --- | --- |
| claude for education [2] [4] | students at a participating university | a school account with the tools your university enables | ask specifically about claude code and course api credits |
| claude pro, monthly [1] [17] [19] | individuals 18 or older in supported regions | claude code and chat in one subscription | both count toward the same five-hour and weekly limits |
| claude pro, yearly [1] [2] | anyone eligible for monthly pro | a lower effective monthly rate | you pay for the year up front |
| claude campus ambassador [5] | students 18 or older who can work where they study | a stipend for leading campus activities | fall 2026 applications have closed |
| claude builder club [5] | members of a campus builder club | workshops and possible api credits | ask your club which projects qualify |
| claude team for scientists [7] | graduate students a verified lab lead invites | claude code and pooled api credits | the 12-month offer has reached capacity in several fields |
| github copilot student [8] [9] | students verified by github education | code completions, copilot cli and limited agent use | copilot picks the model and excludes third-party agents |
| camber student [8] [12] | github student developer pack members | a browser agent that can run data analysis | 40 cpu hours a month and no gpu access |
| codex cli [13] | chatgpt free users | a coding agent in the terminal | usage limits apply. codex cloud requires another plan |
| claude free [2] [19] | individuals 18 or older in supported regions | chat that can create files and run code | no claude code access on this plan |

see also: [free ai for coding](https://dusk.bot/guides/best-free-ai-for-coding)

## does claude for education include claude code?

**anthropic’s pricing page doesn’t list claude code under the education plan.** [2] your university decides which claude services and features you can use. [4]

1. sign in at `claude.ai` with your university email. choose the university account if you see both a personal and a school account. [3]
2. already in a personal chat? if your school added you to single sign-on, click your initials at the bottom left. select your university account. [24]

if the account is missing or sign-in fails, contact the campus help desk. [3] ask whether students can use claude code in the terminal. if your course provides api credits, ask which account holds them. anthropic lists education credits at the university level. [2]

anthropic’s education contact form puts schools in touch with sales. your university handles sign-in problems. [6] [3]

see also: [claude student discount](https://dusk.bot/guides/claude-student-discount)

## can i still apply for student builder api credits?

**anthropic’s student builder link now leads to the campus program, which has closed applications for fall 2026.** [6] [26]

**for project credits**, ask your campus claude builder club about its next workshop or hackathon. anthropic originally invited students to apply for project funding. [27] today it lists api credits among the resources club leaders can share. [5] these credits won’t lower your pro bill. anthropic bills api use separately. [1]

**for a campus role**, the deadline was 12 september for the school year ending in june 2027. [5] undergraduates lead builder clubs. master’s students host discussions. phd students and postdocs run research workshops. [5]

students worldwide could apply, though the graduate programs may draw from fewer schools. participants must be at least 18 and have permission to work where they study. [5]

## how do i activate github copilot student?

**verify your enrollment, then activate copilot separately.** [10] github offers copilot student at no charge to verified students. [10] you need a personal github account, a minimum age of 13 and enrollment in a degree or diploma program. [11]

1. go to `github.com/settings/education/benefits` → `GitHub Education` → `Start an application`. [10] [11]
2. attach a class schedule or transcript. if github requests a school email, verify it first. select `Submit application`. [11]
3. after approval, return to `Education benefits` → `Free GitHub developer resources for students and teachers` → `Learn more`. follow the activation prompts. [10]

**only see a trial or a paid plan?** leave without paying. look for the activation prompt in `Copilot settings`. if only paid options appear, wait a few days. contact github support if the student offer still hasn’t appeared. [10]

[github copilot student](https://dusk.bot/ai-plans/github-copilot) puts no cap on code completions. you get github ai credits for limited chat and agent use. [8] copilot picks the model. you can’t choose a specific claude model or assign work to github’s third-party claude agent. [9] [21]

## should i pay for claude pro monthly or yearly?

**choose monthly for one course. paying yearly saves money if you’ll use pro all year.** compare the full annual charge with what you’d spend for the months you need. both options renew automatically. [1] [14]

**starting from claude free.** on the web, click your initials → `Settings` → `Billing` → `Upgrade plan` → `Get Pro plan`. choose a billing period and review the total before selecting `Subscribe`. [14] the lower monthly rate in [claude pricing](https://dusk.bot/ai-plans/claude) assumes one payment up front. [2]

**already paying monthly.** the switch takes effect immediately. anthropic credits unused time to your first annual invoice. [15] open `Settings` → `Billing` → `Adjust plan` → `Get Pro annual plan`. review the charge before selecting `Confirm subscription`. [15]

studying abroad? you must be in a supported region. creating an account also requires a phone number from a supported region. [14] [25]

## how do i know which account claude code will bill?

**look at the active login before sending a coding request.** an api key you approved for a class project can take priority over pro. requests then incur separate api charges. [16] [17]

at the claude code prompt, type this to see which login or key the session uses. [16]

```
/status
```

seeing `ANTHROPIC_API_KEY` alone doesn’t mean you’re paying for api use. in v2.1.326, claude code began naming an unused key in the status display too. [18]

**if the key is active**, open settings from the claude code prompt. turn off `Use custom API key` for interactive sessions. the switch appears only while `ANTHROPIC_API_KEY` is set. [16]

```
/config
```

**if you chose claude console**, switch accounts at the claude code prompt. sign in with the account that holds your subscription. [17]

```
/login
```

run `/status` again before your next request. if you meant to use class credits, confirm the console account with your instructor. use the [claude code cost calculator](https://dusk.bot/ai-plans/claude-code) to estimate api charges.

scripts need a separate precaution. the `-p` flag uses the key whenever it’s present, even if you declined it interactively. [16] to remove the variable from your current bash or zsh session, run this in the shell before starting claude code. [16]

```
unset ANTHROPIC_API_KEY
```

## questions

### can a graduate student get claude code through a research lab?

yes, if the lab qualifies for the claude team plan for scientists. the principal investigator applies and can invite graduate students after verification. [7] every seat includes claude code. the lab shares its monthly api credits. [7]

as of 29 december 2026, the promotion is full for computer science, ai and machine learning, data science and informatics, and software, computer and electrical engineering. other eligible labs should confirm the offer at signup. after 12 months, seats renew at the rate then in effect. [7]

### can i use a claude pro coupon or buy a discounted account?

skip coupon sites and resold accounts. anthropic announces occasional promotions through its own channels. support can’t issue a personal coupon. [1] its consumer terms prohibit sharing a login or reselling access. [19]

if an offer says `This promotion is not available for your account`, a past or current subscription can explain it. subscribers who pay through the ios or android app store can’t use these promotions. [20]

### what can i use for coding without buying pro?

for terminal work, use codex cli with a chatgpt free account or try copilot free with limited agent use. [13] [9] for data analysis, the student pack also offers camber. its browser agent runs code in the cloud. open `Account settings` → `Billing & Usage` to see your allowance. [8] [12]

for a single error, paste the relevant lines into claude chat. claude free can run code in chat. [2] see [ways to try claude code](https://dusk.bot/guides/use-claude-code-free) if you need the terminal tool itself.

### can my university read my personal claude chats?

your school can access material you move into its account. if you can keep both accounts, leave personal chats where they are. if your school claims your account, you can’t keep both. [3]

for education accounts, the university’s primary owner can request data exports. anthropic disables those exports by default. [4] anthropic stores commercial data in the us and doesn’t train models on it by default. [22] [23]

## sources

1. [claude pro discounts and usage limits](https://support.claude.com/en/articles/8325606-what-is-the-pro-plan), checked 29 december 2026
2. [claude plans and the features each includes](https://claude.com/pricing), checked 29 december 2026
3. [using claude through your university](https://support.claude.com/en/articles/11139144-use-claude-for-education-at-your-university), checked 29 december 2026
4. [who controls a claude for education account](https://support.claude.com/en/articles/11732894-who-owns-and-manages-the-data-of-my-claude-for-education-account), checked 29 december 2026
5. [claude campus programs and application dates](https://claude.com/programs/campus), checked 29 december 2026
6. [anthropic’s education contact form and student links](https://claude.com/contact-sales/education-plan), checked 29 december 2026
7. [claude team plan for scientists and fields at capacity](https://support.claude.com/en/articles/16634237-claude-team-plan-for-scientists), checked 29 december 2026
8. [github student developer pack offers](https://education.github.com/pack), checked 29 december 2026
9. [copilot plans, agents and model selection](https://docs.github.com/en/copilot/get-started/plans), checked 29 december 2026
10. [activating copilot student after verification](https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/enable-copilot/set-up-for-students), checked 29 december 2026
11. [student eligibility and proof of enrollment](https://docs.github.com/en/education/about-github-education/github-education-for-students/apply-to-github-education-as-a-student), checked 29 december 2026
12. [camber student compute limits](https://docs.cambercloud.com/docs/plans-pricing), checked 29 december 2026
13. [codex access with a chatgpt account](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 29 december 2026
14. [signing up for pro and choosing a billing period](https://support.claude.com/en/articles/8325609-how-do-i-sign-up-for-the-pro-plan), checked 29 december 2026
15. [switching from monthly to annual pro billing](https://support.claude.com/en/articles/10185996-how-to-change-your-pro-plan-from-monthly-to-annual-billing), checked 29 december 2026
16. [claude code sign-in and api key settings](https://code.claude.com/docs/en/authentication), checked 29 december 2026
17. [using claude code on an individual subscription](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 29 december 2026
18. [claude code v2.1.326 sign-in messages](https://code.claude.com/docs/en/changelog), checked 29 december 2026
19. [anthropic’s rules for personal accounts](https://www.anthropic.com/legal/consumer-terms), checked 29 december 2026
20. [who can redeem a claude promotion](https://support.claude.com/en/articles/11107691-why-is-a-coupon-or-promotion-not-available-for-my-account), checked 29 december 2026
21. [third-party coding agents on github](https://docs.github.com/en/copilot/concepts/agent-capabilities/about-agents/about-third-party-coding-agents), checked 29 december 2026
22. [where anthropic stores commercial data](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 29 december 2026
23. [model training on commercial accounts](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training), checked 29 december 2026
24. [switching accounts with university single sign-on](https://support.claude.com/en/articles/11139094-get-started-with-claude-for-education-at-your-university-for-owners-admins), checked 29 december 2026
25. [countries where anthropic offers claude](https://www.anthropic.com/legal/supported-regions), checked 29 december 2026
26. [where the student builder link leads](https://www.anthropic.com/contact-sales/for-student-builders), checked 29 december 2026
27. [anthropic’s original student project credit offer](https://www.anthropic.com/news/introducing-claude-for-education), checked 29 december 2026

## read next

- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
