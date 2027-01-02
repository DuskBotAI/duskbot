---
title: "Claude for educators | Who qualifies for free access?"
description: "Find out which US teachers qualify, how to verify your school email, what happens to existing chats and which student details to leave out."
url: https://dusk.bot/guides/claude-for-teachers
---

# does anthropic offer free access to claude for teachers?

**anthropic says verified us k-12 educators get free access to claude for teachers through 30 july 2028.** [1] you must be 18 or older. [11]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-for-teachers#how-made)

verify with your school email. [1] if your district has signed up, use its single sign-on. [1] leave out anything that could identify a student unless your school or district authorizes it. [1]

## who qualifies for claude for teachers?

as of 29 december 2026, the offer covers educators working in us schools and districts from kindergarten through grade 12. you don’t have to run a classroom to qualify. [1]

| your role | does the offer cover you? |
| --- | --- |
| us k-12 classroom teacher [1] | yes. you can apply individually even if your district hasn’t signed up. [1] |
| other us k-12 staff [1] | yes for librarians, counselors, instructional coaches, specialists, interventionists and other certificated staff. [1] |
| substitute teacher or classroom aide [1] | anthropic doesn’t name either role separately. ask your school whether your position counts as certificated staff. |
| student [1] [2] | no, even if you’re 18 or older. [1] college students can look into [campus access](https://dusk.bot/guides/claude-student-discount). |
| teacher at a school outside the us [1] | no. teaching the equivalent grades abroad doesn’t qualify you. [1] |
| university lecturer or staff member [1] [2] | a university job alone doesn’t qualify. claude for education is a separate university-sponsored plan. [2] |

## how do i sign up and what proof do i need?

**start with your school email.** [1] if your district already runs claude for teachers, use its single sign-on instead of applying individually. [1]

for an individual account, follow these steps.

1. open `claude.com/solutions/teachers` and choose **verify now** under **for us k-12 teachers**. [3]
2. use your school email for verification. anthropic’s current help article doesn’t list any further documents that every individual applicant must provide. [1]
3. if the verification form asks for proof, read what it needs before uploading anything. peggy reimers wrote for tcea that her first application was rejected. only then was she asked for a current document showing her full name and school. a school id or teaching certificate were among the examples. [4]
4. review and accept the k-12 terms for your account. [1]

if the form offers a choice, use the document that reveals the least about you. a school id can spare you sharing the financial details on a pay stub.

## what happens if i already have a claude account?

individual verification moves your account onto the teacher plan. anthropic’s current teacher guide doesn’t say how it handles unused time on an existing pro subscription. ask support about that before verifying if you’ve prepaid. [1]

**a district taking over accounts on its email domain is a separate event.** it starts a 30-day window for existing accounts, including individual teacher accounts. ignore the deadline and your account closes, with its data due for deletion. [6]

before choosing what to move, consider who can read it. the district can access transferred material. a separate account on your personal email stays outside the claim. [5]

you can transfer eligible work or start fresh. **neither choice can be undone.** starting fresh closes your existing account without moving its data. [5]

- on a teacher account, export and download your data from **organization settings → data and privacy** before choosing either option and before the deadline. [6] [5]
- save original uploads and copies of artifacts separately. the export leaves them out, and teacher accounts don’t get a download link after closure. [5]
- open **see options** in the notification. choose **bring what you can** to transfer eligible work or **start fresh** to leave it behind. [5]

## do teachers get the same features and limits as claude pro?

**you get pro-level features, including claude code and cowork.** [1] anthropic doesn’t promise the same usage allowance as a paying pro subscriber. [1]

personal pro costs $20 when billed monthly. [7] the individual teacher account runs on a version of the team plan with higher limits than standard free. [1]

individual and district teachers get the same rolling five-hour and weekly limits. anthropic gives no fixed message count for teachers. [1]

the built-in teaching skills help plan lessons and adapt a reading for different levels. [3] the learning commons connector covers standards across all 50 states, including the skills students need before tackling each standard. [1]

## can i put student names, grades or schoolwork into claude?

**without school or district authorization, keep identifiable student information out of an individual teacher account.** the ferpa configuration alone doesn’t give you permission. [1] district and state policies determine what classroom data you can use. [3]

leave out class lists, student id numbers, named grade reports, individual education plans and emails from parents. look for names in filenames, comments and screenshots too.

removing a name may still leave enough clues. a description of the only student who transferred into your class last week could identify them. for a reading exercise, ask for shorter sentences and a glossary. leave out who needs them and why.

anthropic processes teacher account content to provide the service. [1] it doesn’t train its models on your prompts or claude’s replies. [1] it says it doesn’t sell or share student data or use it for advertising, marketing or building student profiles. [1]

anthropic says it stores commercial account data in the us. processing can also take place in europe, asia and australia. [8] in a district workspace, the primary owner can enable the compliance api to read or delete members’ chats, files and projects. [1]

## how does a school or district set it up?

an authorized administrator can set up a claude enterprise organization for teachers at no cost. [6] coordinate first, since only one application can be open per email domain. [6]

1. gather a school email address, proof of your role such as an employee id, and access to your domain’s dns records and identity provider. [6]
2. apply at `claude.ai/k12districts` and confirm your authority to accept the k-12 terms and data processing agreement. public schools, districts and charter schools also accept the public sector addendum. [6] [1]
3. after goodstack verifies your affiliation, follow the approval email. [6] add the email domain, publish the dns txt record and select **verify** to activate the plan. [6]
4. automatic account creation turns off email invitations. connect your district’s identity provider and turn on **require sso**. [6] enable jit or scim provisioning for automatic account creation. turn on **restrict organization creation** to block new personal accounts with district email addresses. [6]
5. confirm you have enough seats before starting migration. the initial allowance is 500. request more under **organization settings → members**. [6]

warn staff about the export deadline before selecting **migrate accounts**. that button starts the 30-day clock. [6]

## what can i use outside the us or at a university?

outside the us, [claude’s standard free plan](https://dusk.bot/guides/claude-free-plan) is an option in supported countries. keep student records out of personal accounts. anthropic lists model training as opt-out on personal free and pro plans. [9] [7]

for school-wide access, anthropic lists public and private k-12 schools among the organizations eligible for [nonprofit pricing](https://dusk.bot/guides/claude-for-nonprofits). that’s a discount on a paid plan. [10] ask your school to confirm availability locally.

at a university, ask campus it whether it sponsors claude for education. if you have access, sign in at `claude.ai` with your university email. [2] an existing account on that address can usually stay separate unless the university claims it. [2]

see also: [claude pricing](https://dusk.bot/ai-plans/claude)

## what can i ask claude without sharing student names?

give claude the learning goal and the difficulty you want to address. these three prompts, adapted from anthropic’s examples, work without a class list, grades or samples of student work.

**a math lesson that makes a common error visible** [3]

```
plan a 45-minute grade 7 lesson on two-step equations. assume the class can solve one-step equations. start with a warm-up. show a correct solution beside one with a believable error. ask the class to find the first line where the two sides stop being equal. finish with an exit ticket and a separate answer key.
```

**a history worksheet that separates evidence from guesses** [3]

```
make a printable bronze age worksheet about an axe and a sickle. leave room to sketch and label each tool. give students two columns headed what i can see and what i can infer. add a teacher note on what the shape alone cannot tell us.
```

**a family email with an activity to try at home** [3]

```
draft a short note to families about next week’s lesson on two-step equations. use a shopping example with a fixed delivery fee. include a question families can ask at home and a hint that leaves the answer open. show me the draft here. don’t send it.
```

solve the math problems yourself before printing the answer key. for the history worksheet, compare the descriptions with the objects or pictures you’ll show in class.

see also: [claude prompts](https://dusk.bot/guides/claude-prompts)

## questions

### why do some announcements say anthropic gives teachers only one year of free access?

anthropic extended the offer on 13 november 2026. the published end date is now 30 july 2028 for both individual and district access. [11] [1]

### will my paid subscription stop when my district claims my account?

for a subscription bought directly from anthropic, cancellation happens when you choose an option or the deadline passes. unused time gets a prorated refund. [5]

anthropic requests cancellation and a refund from google play. check google play and cancel there if your plan is still active. [5]

apple subscribers must [cancel the subscription](https://dusk.bot/guides/cancel-claude-subscription) themselves or apple will keep charging them. anthropic can’t refund app store subscriptions. [5]

### why can’t i find learning commons in my district account?

district connectors start switched off. ask your administrator to enable learning commons for your role. administrators also choose which models and features staff can use. [6]

### what happens to our data if the district stops using claude?

the district can request its data back. anthropic says it deletes its copies within 30 days unless the law requires it to retain them. [1]

## sources

1. [anthropic on teacher eligibility, individual accounts and student data](https://support.claude.com/en/articles/15926041-claude-for-teachers-your-data-and-our-terms), checked 29 december 2026
2. [anthropic on university-sponsored claude for education accounts](https://support.claude.com/en/articles/11139144-use-claude-for-education-at-your-university), checked 29 december 2026
3. [anthropic’s individual teacher verification and district sign-up options](https://claude.com/solutions/teachers), checked 29 december 2026
4. [peggy reimers at tcea on the proof requested during her teacher application](https://blog.tcea.org/claude-for-teachers-is-free-for-a-year-but-i-have-questions/), checked 29 december 2026
5. [anthropic on district account claims, exports and subscription refunds](https://support.claude.com/en/articles/14625626-respond-to-an-enterprise-domain-claim-on-your-claude-account), checked 29 december 2026
6. [anthropic’s setup instructions for schools and districts](https://support.claude.com/en/articles/16559896-set-up-claude-for-teachers-for-your-school-or-district), checked 29 december 2026
7. [anthropic’s personal plan features and model training defaults](https://claude.com/pricing), checked 29 december 2026
8. [anthropic on commercial data storage and processing locations](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 29 december 2026
9. [anthropic’s supported countries and regions](https://www.anthropic.com/legal/supported-regions), checked 29 december 2026
10. [anthropic on nonprofit pricing eligibility for public and private schools](https://claude.com/solutions/nonprofits), checked 29 december 2026
11. [anthropic’s november update extending claude for teachers](https://www.anthropic.com/news/claude-for-teachers), checked 29 december 2026

## read next

- [**can lawyers use claude for legal work?** ask for the clause and the page.](https://dusk.bot/guides/claude-for-legal-work)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)
- [**can claude generate images?** from svg code to a png you can use.](https://dusk.bot/guides/can-claude-generate-images)
- [**how do i use chatgpt translate?** tell it who will read the translation.](https://dusk.bot/guides/chatgpt-translate)
- [**how do i get chatgpt wrapped for 2026?** your highlights and your real chat counts.](https://dusk.bot/guides/chatgpt-wrapped)
- [**what are claude artifacts and how do i share them?** share the work without a public chat link.](https://dusk.bot/guides/claude-artifacts)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
