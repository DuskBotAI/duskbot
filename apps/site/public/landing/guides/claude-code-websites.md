---
title: "Claude Code websites from first prompt to public link"
description: "Copy a first prompt for Claude Code, preview your website on your computer and publish it with Cloudflare Pages or GitHub Pages."
url: https://dusk.bot/guides/claude-code-websites
---

# how to build a website with claude code

open an empty folder in claude desktop’s `Code` tab and ask for a plain html website. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-websites#how-made)

click the `index.html` link to preview it, then upload the finished folder to cloudflare pages for a public address. [1] [2] choose github pages if you’d like to publish updates from a repository. [3]

## should i use plain html, a site builder or next.js?

start with plain html if visitors need to read your work and contact you. the choice changes when someone else needs to edit the site or your code needs to handle incoming requests. if you want a builder, [compare lovable and claude code](https://dusk.bot/vs/lovable-vs-claude-code) before you start.

| what you want to do | what to pick | what that involves |
| --- | --- | --- |
| publish a portfolio or photo gallery [2] [4] | plain html | keep the pages, styles and images together in a folder you can upload |
| let visitors email you [5] | plain html | a `mailto:` link opens a new outgoing message in the visitor’s email app |
| rearrange photos and text without editing files [6] | a site builder like wordpress.com | move blocks in the page editor. changing the whole site’s layout needs a theme that supports the site editor |
| add dated posts to a journal [6] | wordpress.com | write a post for each entry. wordpress lists the newest first |
| collect suggestions in a dashboard [7] | wordpress.com | add a `Form` block and read submissions in `Jetpack` → `Forms`. you can also set up email notifications |
| give every item in a catalogue its own page [8] | next.js | build the pages from your data and share a layout across them |
| process a form with your own server code [9] [10] | next.js with a server | server actions can handle submissions. a static export leaves that feature out |

see also: [claude code artifacts](https://dusk.bot/guides/claude-code-artifacts)

## how do i start a website in an empty folder?

**make an empty folder called `signs` on your computer.** the example below uses it for a photo archive of hand-painted shop signs.

for the [route without a terminal](https://dusk.bot/guides/claude-code-for-non-developers), install claude desktop and sign in. anthropic’s desktop walkthrough uses a pro, max, ultra, team or enterprise subscription. [11]

1. open `Code`. under the prompt, pick the first entry under `Local`. [11]
2. click the folder control beside it, choose `Open folder…` and select `signs`. [11]
3. choose `Manual` in the mode selector to review edits and commands before they run. [1]

if the prompt sits in the middle of the window, use the folder menu > `Open a folder`, then `Runs on` > `Local`. [1]

already [installed claude code](https://dusk.bot/guides/install-claude-code) in your terminal? new interactive sessions normally start in auto mode, which can run commands without asking you. [12] open a terminal in `signs` and start in manual mode instead. [12]

```
claude --permission-mode default
```

## what prompt should i give claude code for my website?

**tell claude what visitors should do and give it the words you want them to read.** a photo of your work gives it something specific to design around. [13]

put a photo called `shop.jpg` in `signs`. in a file called `copy.txt`, write your title, introduction, photo caption and an email address you’re happy to make public.

paste this into claude code. the `@` before the filename brings your text into the conversation. [1]

```
build a website about hand-painted shop signs.
help neighbors suggest a sign for me to photograph.
use my exact words from @copy.txt and the photo shop.jpg.
ask me about missing details. invent no quotes or numbers.

put only files ready for visitors in a folder called site.
make index.html the gallery and about.html the invitation.
link the pages both ways. use plain html and css.
use relative paths. show my email as a mailto: link.

let the first photo fill the width on a cream background.
keep every letter of the sign visible on phones.
put a small black caption below it. use red for links.

give me a link to site/index.html. do not publish anything.
```

for a different site, change the opening lines first. a restaurant might want visitors to read tonight’s menu and call for a table. that gives you a different home page before you pick a color.

see also: [ai for web design](https://dusk.bot/guides/best-ai-for-web-design)

## how do i preview the site and change one thing at a time?

**click the link to `site/index.html` in claude’s reply.** in a local desktop session, it opens in the `Browser` pane. [1] you can also right-click the file on your computer and choose `Open With` > your browser. [4]

narrow the window until it looks like a phone screen. follow the link to the about page and back. click the email address and read the recipient in the new message. [5]

if the photo crops the lettering, paste this at the claude code prompt.

```
on narrow screens, show the entire shop sign in the first photo.
keep the desktop layout, caption and colors unchanged.
show me the revised page and tell me which file changed.
```

open `Changes` in desktop to review the edits file by file. [1] approve the result before asking for another change.

if the design still looks generic, attach a screenshot you like with the `+` button. name the detail to borrow, such as the space between a photograph and its caption. [1] [13] the [frontend design skill guide](https://dusk.bot/guides/claude-code-frontend-design-skill) covers another way to give claude design direction.

## what should i fix before the website goes live?

**read every claim and follow every link in the folder you plan to publish.** a prompt can guide claude, but it can’t guarantee what ends up in the files. [13]

- **invented testimonials or numbers.** compare the finished text with `copy.txt`. leave out any review, customer count or date you can’t trace to your own material.
- **a form that goes nowhere.** ask where the form sends its data. an ordinary html form with no `action` sends it back to the current address. [14] send a test message and find it in the intended inbox or dashboard. keep the email link until that works.
- **a secret key in the page.** keep `.env` files and secret api keys out of `site/`. anyone can read a key in browser code. if a resend email key leaks, someone else can send mail through your account. [15]

removing a leaked key from the file leaves other copies usable. revoke it through its provider and replace it wherever your site needs it. revocation stops services still using the old key. [15] [16]

## how do i publish the website and get a public link?

**use cloudflare pages to upload a folder or github pages to publish from a repository.** both routes below make the site public. [2] [17] you can’t take back copies other people have saved. [16]

open `site/` first. you should see `index.html` alongside the about page, styles and photo. leave the original `copy.txt` outside the upload.

**cloudflare pages**

cloudflare recommends workers static assets for new static sites. its pages dashboard also offers a folder upload. [2] choosing `Direct Upload` means you’ll need a new project if you want automatic git deployments later. [2]

1. sign in to cloudflare and open `Workers & Pages` > `Create application` > `Get started` > `Drag and drop your files`. [2]
2. name the project and drop the `site` folder into the upload area. the dashboard accepts up to 1,000 files, each up to 25 mib. [2]
3. select `Deploy site`. if the upload screen asks for the finished folder again, add it and choose `Save and Deploy`. open the resulting `pages.dev` address. [2]

**github pages**

github free requires a public repository. [17] even a private repository on github pro, team, enterprise cloud or enterprise server can publish a public site. [17] github rules out using pages as free hosting for an online business or store. [18]

github actions builds and deploys the site. standard runners are free for public repositories. for private and internal repositories, github charges for actions usage once you use up your plan’s included compute. [17]

1. choose `New repository`, name it `signs`, choose the visibility, turn on `Add README` and click `Create repository`. [17]
2. from the default branch, choose `Add file` > `Upload files`. drag in the **contents** of `site/`. add a commit message, choose to create a new branch and click `Propose changes`. [19]
3. open a pull request to merge the new branch into the default branch. click `Merge pull request`, then `Confirm merge`. [19] [25]
4. open `Settings` > `Pages` > `Build and deployment` > `Source` > `Deploy from a branch`. choose the default branch and `/(root)`, then `Save`. [3]
5. return to `Settings` > `Pages` and click `Visit site`. changes can take up to 10 minutes to appear. [17]

## who controls the hosting and the domain name?

**keep the hosting account and domain registration in your name or your organization’s name.** in this example, claude code edits your local files. cloudflare or github serves the public copy. [1] [17]

start with the address the host gives you. if you want a name like `signs.example.com`, the person or organization listed as the registrant holds the rights to the registered domain. your agreement with the registrar sets the fees and renewal terms. [20]

on cloudflare pages, open `Workers & Pages` > your project > `Custom domains` > `Set up a custom domain`. enter the name and select `Continue`. [21]

if another company manages your domain records, add a `CNAME` for the subdomain there pointing to your `pages.dev` address. add the name in cloudflare first. doing only the record can leave visitors with a `522` error. [21]

## questions

### why does my published website show a 404?

look for `index.html` at the top of the folder your host publishes. [17] [22] if github publishes the repository root and your home page sits at `site/index.html`, move the contents up a level. spell the filename in lowercase. github treats `Index.html` as a different name. [23]

### why do my photos work on my computer but disappear online?

compare the filename in the page with the one you uploaded. a server can treat `Shop.jpg` and `shop.jpg` as different files. [4] if the photo sits beside `index.html`, ask claude to use `shop.jpg` as the path. a leading slash starts the search at the site’s root. [5]

### can i publish a next.js website by dragging in the folder?

yes, if the site supports a static export. set `output: 'export'` in `next.config.js`. next.js removed the old `next export` command in v14.0.0. [9]

open a terminal in the next.js project folder. if `package.json` lists `"build": "next build"` under `scripts`, run this command. [24]

```
npm run build
```

upload the resulting `out` folder. if your site relies on server actions or reads cookies on the server, choose hosting that can run those features. [9]

### how do i update the website after publishing?

open the original project folder in claude code and ask for the change. preview the revised files locally. [1]

on cloudflare pages, choose `Create a new deployment` and pick preview or production. production changes the public site. [2]

on github pages, if you uploaded the files to a new branch, open a pull request and merge it into the publishing branch. [19] [25] github pages publishes changes in the selected folder when you push to the publishing branch. [3]

## sources

1. [claude desktop folders, previews and change review](https://code.claude.com/docs/en/desktop), checked 29 december 2026
2. [cloudflare pages direct upload and file limits](https://developers.cloudflare.com/pages/get-started/direct-upload/), checked 29 december 2026
3. [choosing the publishing branch and folder on github pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), checked 29 december 2026
4. [mozilla’s guide to website files and local previews](https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Environment_setup/Dealing_with_files), checked 29 december 2026
5. [mozilla’s guide to relative paths and email links](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/Creating_links), checked 29 december 2026
6. [editing pages, posts and layouts on wordpress.com](https://wordpress.com/support/wordpress-editor/), checked 29 december 2026
7. [wordpress.com forms and submission notifications](https://wordpress.com/support/wordpress-editor/blocks/form-block/), checked 29 december 2026
8. [next.js layouts and pages built from data](https://nextjs.org/docs/app/getting-started/layouts-and-pages), checked 29 december 2026
9. [next.js static exports and unsupported server features](https://nextjs.org/docs/app/guides/static-exports), checked 29 december 2026
10. [handling form submissions with next.js server actions](https://nextjs.org/docs/app/guides/forms), checked 29 december 2026
11. [starting a local claude code session in desktop](https://code.claude.com/docs/en/desktop-quickstart), checked 29 december 2026
12. [claude code starting permission modes and overrides](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
13. [giving claude code a specific prompt and a way to verify changes](https://code.claude.com/docs/en/best-practices), checked 29 december 2026
14. [mozilla’s guide to where html forms send data](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Sending_and_retrieving_form_data), checked 29 december 2026
15. [resend’s instructions for exposed email api keys](https://resend.com/docs/knowledge-base/how-to-handle-a-leaked-api-key), checked 29 december 2026
16. [github on leaked credentials and copies of sensitive files](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository), checked 29 december 2026
17. [creating and viewing a github pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site), checked 29 december 2026
18. [github pages limits on commercial hosting](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), checked 29 december 2026
19. [uploading website files through github’s browser interface](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository), checked 29 december 2026
20. [icann on domain holders, registrars and renewals](https://www.icann.org/resources/pages/domain-name-registration-process-2023-11-02-en), checked 29 december 2026
21. [connecting a custom domain to cloudflare pages](https://developers.cloudflare.com/pages/configuration/custom-domains/), checked 29 december 2026
22. [cloudflare pages home files and 404 errors](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/), checked 29 december 2026
23. [github pages 404 errors and filename capitalization](https://docs.github.com/en/pages/getting-started-with-github-pages/troubleshooting-404-errors-for-github-pages-sites), checked 29 december 2026
24. [running the next.js build script with npm](https://nextjs.org/docs/app/getting-started/deploying), checked 29 december 2026
25. [merging a pull request into a branch on github](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/merging-a-pull-request), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
