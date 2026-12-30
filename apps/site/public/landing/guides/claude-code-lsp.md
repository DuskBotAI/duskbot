---
title: "Claude Code LSP setup, install commands and fixes"
description: "Match your language to its Claude Code plugin and server command. Use one TypeScript edit to verify LSP and find out why diagnostics are missing."
url: https://dusk.bot/guides/claude-code-lsp
---

# how do i enable lsp in claude code?

claude code uses lsp to jump to definitions, find references and catch type errors after edits. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-lsp#how-made)

install your language server first, then add its plugin in a claude code terminal session. [1] you can skip the `ENABLE_LSP_TOOL` setting in older guides. [1] [6] cloud sessions leave the `LSP` tool inactive. [2]

## which language server and plugin do i need?

pick your language and run its install command in your shell. if the shell already finds the program in the last column, go straight to the plugin. [1]

for c and c++ on macos, the second command adds llvm’s `bin` directory to `PATH`. use the path shown if homebrew installed llvm under `/opt/homebrew/opt/llvm`. start `claude` from that same shell. [14] [1]

claude code starts language servers outside its sandbox. compare the package name with the linked instructions before installing. [8] the npm commands below install packages globally. [10] [11]

anthropic maintains these plugins except `liquid-lsp`, which shopify maintains. [1] shopify’s command line tool collects usage data by default. set `SHOPIFY_CLI_NO_ANALYTICS=1` in your environment to opt out. [23]

| language | claude code plugin | server install command | program on `PATH` |
| --- | --- | --- | --- |
| typescript and javascript [1] [10] | `typescript-lsp` | `npm install -g typescript-language-server typescript` | `typescript-language-server` |
| python [1] [11] | `pyright-lsp` | `npm install -g pyright` | `pyright-langserver` |
| go [1] [12] | `gopls-lsp` | `go install golang.org/x/tools/gopls@latest`, then add `$HOME/go/bin` or `$GOPATH/bin` to your `PATH` | `gopls` |
| rust [1] [13] | `rust-analyzer-lsp` | `rustup component add rust-analyzer` | `rust-analyzer` |
| c and c++ on macos [1] [14] | `clangd-lsp` | `brew install llvm` then `export PATH="/opt/homebrew/opt/llvm/bin:$PATH"` | `clangd` |
| c# [1] [15] | `csharp-lsp` | `dotnet tool install --global csharp-ls` | `csharp-ls` |
| java on macos [1] [16] | `jdtls-lsp` | `brew install jdtls` | `jdtls` |
| kotlin with homebrew [1] [17] | `kotlin-lsp` | `brew install JetBrains/utils/kotlin-lsp` | `kotlin-lsp` |
| lua on macos [1] [18] | `lua-lsp` | `brew install lua-language-server` | `lua-language-server` |
| php [1] [19] | `php-lsp` | `npm install -g intelephense` | `intelephense` |
| ruby [1] [20] | `ruby-lsp` | `gem install ruby-lsp` | `ruby-lsp` |
| swift on macos [1] [21] | `swift-lsp` | `brew install swift` | `sourcekit-lsp` |
| liquid [1] [22] | `liquid-lsp` | `npm install -g @shopify/cli` | `shopify` |

## how do i set up typescript lsp in claude code?

**install the server in your shell and the plugin at the claude code prompt.** the plugin tells claude which program to start for files such as `.ts` and `.js`. [1] [10]

claude code added the language server protocol (lsp) tool in v2.0.74. [3] to see your version, run this in your shell. [9]

```
claude --version
```

if you need the server, install both typescript packages in that shell. [1]

```
npm install -g typescript-language-server typescript
```

confirm the shell can find the server. in bash or zsh, run this. [1]

```
which typescript-language-server
```

in powershell, use this instead. [1]

```
Get-Command typescript-language-server
```

once you get a path, start claude code from the same shell in your project. [1]

```
claude
```

**from v2.1.339, the next command installs the plugin for your account without asking first.** that makes it available across projects on this machine. [3] [4]

if you want to review it first, open `/plugin` → **discover**, search for `typescript-lsp` and press Enter. read **will install**. choose **install for you, in this repo only** to limit it to this repository. [4] the [claude code plugins guide](https://dusk.bot/guides/claude-code-plugins) covers the other scopes.

for the account-wide install, enter this at the claude code prompt. [1]

```
/plugin install typescript-lsp@claude-plugins-official
```

for another language, replace `typescript-lsp` with the plugin name in the table. keep `@claude-plugins-official`. [1]

see also: [codex in claude code](https://dusk.bot/guides/codex-plugin-for-claude-code)

## how can i tell if the language server started?

**look for a diagnostics line under an edit that introduces an error.** claude code starts the server the first time claude edits a file the plugin handles. [1]

in a typescript project, give claude this prompt. it creates a small file with a string where typescript expects a number. [24]

```
if lsp-demo.ts already exists, stop. otherwise create it with exactly these two lines:
export const total: number = "12"
export const receipt = { label: "total", amount: total }
leave the error in place and stop. don't edit any other files.
```

look under the edit for `Found N new diagnostic issues in M files`. press Ctrl+O to read the errors. that summary means the language server started. [1]

now ask claude to fix the file at the same prompt.

```
in lsp-demo.ts, change "12" to 12. keep the number type and leave the receipt label alone.
```

claude receives the server’s warnings and errors after each edit. you don’t have to run a build to send those messages back to claude. [2]

## when is lsp better than a text search?

**use text search for words and lsp for the code a name refers to.** the `LSP` tool reads definitions and references without editing your files. [1] [2]

look at the receipt in `lsp-demo.ts`. the word `total` appears twice on the same line. one occurrence labels the receipt. the other sets its amount.

- **change the wording on the receipt.** search for the text `"total"`.
- **change how the amount works.** ask for references to the variable `total`.
- **find out what the amount can hold.** ask claude for the type at that position. [2]

at the claude code prompt, point to the occurrence you care about.

```
use the LSP tool on total after amount: in lsp-demo.ts. show me its definition and references. don't edit anything.
```

claude can also look up implementations of an interface and trace which functions call each other. [2]

## why is claude code lsp not working?

**open the plugin manager and look at both installed and errors.** the first tab tells you whether the plugin is on. the second tells you why a server failed to load. [5]

at the claude code prompt, type this.

```
/plugin
```

- **the plugin is off.** press Tab to reach **installed**, select your plugin and press Space to enable it. [4]
- **`Executable not found in $PATH`.** install the program named in the error if it’s missing. for python, the package is `pyright` and the program claude needs is `pyright-langserver`. [1] [11]
- **the program exists in another terminal.** start a new session from the shell that can find it. if the existing session already has the right `PATH`, claude tries again on the next matching edit. [1]
- **two servers claim the same extension.** claude uses the first one it registered. open **errors** to see which one it skipped. disable the competing plugin if you want the other server. [7]
- **imports work but the server flags them.** in a monorepo, review the language server’s workspace configuration for your internal packages. these warnings don’t prevent claude from editing. [5]

if installation stopped at `Marketplace "claude-plugins-official" not found`, add anthropic’s marketplace at the claude code prompt. then repeat the plugin install. [5]

```
/plugin marketplace add anthropics/claude-plugins-official
```

if a plugin reload briefly reports no server for a file, claude code v2.1.334 fixed that error. [3]

see also: [hermes plugins](https://dusk.bot/guides/hermes-agent-plugins)

## why does lsp use so much memory?

**pyright and rust-analyzer index the whole project.** that work can raise memory use even when you’re editing one file. [5] [1]

if you mainly search for messages or filenames, turn off the plugin and use claude’s search tools. for python, enter this at the claude code prompt. [5]

```
/plugin disable pyright-lsp
```

if memory keeps growing while the session sits idle, [update claude code](https://dusk.bot/guides/update-claude-code). v2.1.333 fixed a memory problem that occurred when a language server kept sending diagnostics during idle periods or long commands. [3]

if you’re trying to [reduce token usage](https://dusk.bot/guides/reduce-claude-code-token-usage), open the official plugin from the **marketplaces** tab in `/plugin` and look at **context cost**. those estimates describe what the plugin adds to messages. they don’t measure the server’s memory use. [4]

## questions

### do i need to set `ENABLE_LSP_TOOL=1`?

no. anthropic’s current instructions take you from installing the server to installing the plugin. the environment variable reference has no entry for `ENABLE_LSP_TOOL`. [1] [6] if a script starts claude with `--bare`, remove that flag when you need lsp. claude code introduced it in v2.1.81 for scripted calls that skip lsp and other startup work. [3]

### how do i install an lsp plugin in vs code?

open the [claude code panel in vs code](https://dusk.bot/guides/claude-code-vs-code). type the following in its prompt box. [4]

```
/plugins
```

under **plugins**, search for the plugin name, click **install** and choose a scope. if the list is empty, open **marketplaces** and add `anthropics/claude-plugins-official`. [4] you still need the language server program on your machine. [1]

### why did claude code stop recommending lsp plugins?

claude code offers a matching plugin at most once per session. it needs to find the server program on `PATH` first. [1] after five ignored dialogs, it stops making recommendations across sessions. [1]

to bring them back, remove `lspRecommendationDisabled` and `lspRecommendationIgnoredCount` from `~/.claude.json`. if you chose **never for this plugin**, remove that plugin’s entry from `lspRecommendationNeverPlugins` instead. [1]

### can i use a language server that has no official plugin?

yes. create a plugin with an `.lsp.json` file at its root. put the server executable in `command` and map file extensions to languages in `extensionToLanguage`. [7] load the plugin for one session with `--plugin-dir`. [1]

only load a plugin you trust. its servers run outside the sandbox. [8] from your shell, give claude the path to your plugin folder. [5]

```
claude --plugin-dir ./my-language-plugin
```

open `/plugin` → **errors** to catch an invalid `.lsp.json` file. the plugin validation command can pass even when that file has an error. [7]

## sources

1. [claude code language servers and official plugins](https://code.claude.com/docs/en/plugins/code-intelligence), checked 29 december 2026
2. [claude code lsp and text search tools](https://code.claude.com/docs/en/tools-reference), checked 29 december 2026
3. [claude code lsp releases and fixes](https://code.claude.com/docs/en/changelog), checked 29 december 2026
4. [installing and managing claude code plugins](https://code.claude.com/docs/en/plugins/install), checked 29 december 2026
5. [fixing plugin errors and language server problems](https://code.claude.com/docs/en/plugins/troubleshooting), checked 29 december 2026
6. [claude code environment variable reference](https://code.claude.com/docs/en/env-vars), checked 29 december 2026
7. [language server configuration and extension conflicts](https://code.claude.com/docs/en/plugins/components), checked 29 december 2026
8. [claude code plugin permissions and trust](https://code.claude.com/docs/en/plugins/security), checked 29 december 2026
9. [claude code command line flags](https://code.claude.com/docs/en/cli-reference), checked 29 december 2026
10. [typescript and javascript server installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/typescript-lsp), checked 29 december 2026
11. [python and pyright installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/pyright-lsp), checked 29 december 2026
12. [go language server installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/gopls-lsp), checked 29 december 2026
13. [rust analyzer installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/rust-analyzer-lsp), checked 29 december 2026
14. [clangd installation for c and c++](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/clangd-lsp), checked 29 december 2026
15. [c# language server installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/csharp-lsp), checked 29 december 2026
16. [java language server installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/jdtls-lsp), checked 29 december 2026
17. [kotlin language server installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/kotlin-lsp), checked 29 december 2026
18. [lua language server installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/lua-lsp), checked 29 december 2026
19. [php and intelephense installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/php-lsp), checked 29 december 2026
20. [ruby language server installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/ruby-lsp), checked 29 december 2026
21. [swift toolchain and sourcekit installation](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/swift-lsp), checked 29 december 2026
22. [shopify liquid language server installation](https://github.com/Shopify/liquid-skills/tree/main/plugins/liquid-lsp), checked 29 december 2026
23. [shopify command line usage data and opt-out](https://shopify.dev/docs/api/shopify-cli), checked 29 december 2026
24. [typescript handbook on variable types](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html), checked 29 december 2026

## read next

- [**how do i use the frontend design skill in claude code?** give claude a reason to pick that layout.](https://dusk.bot/guides/claude-code-frontend-design-skill)
- [**should i use superpowers in claude code?** what happens after you approve the plan.](https://dusk.bot/guides/claude-code-superpowers)
- [**what is oh my claude code, and do i need it?** keep your own project instructions.](https://dusk.bot/guides/oh-my-claude-code)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
