# the mcp server directory

Every server of the official MCP registry that says what it does and was there when we looked: about 72,000 of 110,000 entries on 29 December 2026.
Family `mcp` of the catalog (`../catalog/README.md`). The hand-made guides live at `/mcp` and `/mcp/<name>`; everything here is one level
deeper, so the two can never want the same address.

| address | what it is |
| --- | --- |
| `/mcp/servers` | the search, with filters for topic, where it runs, sign-in and maker, and the town of topics |
| `/mcp/servers/<server>` | one server: lines to paste for six apps, what it asks for, the facts, warnings, what to try, servers like it |
| `/mcp/servers/topic/<topic>` | one of about 30 topics, only with 12 servers or more |
| `/mcp/servers/by/<maker>` | one maker, only with 5 servers or more, or with a long series |
| `/mcp/servers/<server>.json` | the same facts as data |
| `/mcp/servers/find/<query>.json` | what the search box asks. the query is base64url, because a family's files are not given a query string |

## one line the engine could still change

`catalog/config.js` gives this family all of `/mcp`. A written guide still shows, because the family says no to its address and the server goes on to the
files. But the seo loop leaves out every page `isCatalog` names, so it would not see how the guides do in search. This ends that, and gives room to grow (the
data takes about 80 MB of the thread's memory, the limit is 128):

```js
mcp: { module: '../mcpbook/index.js', prefixes: ['/mcp/servers', '/mcp/servers.md', '/mcp/servers/'], heapMb: 192 },
```

## who gets a page

- Its words are at least 28 letters of English and not for betting, adult things, coin launches or trading tips, tools to get round rules, or tests. Text that gives orders to an ai is out (`DROP` in `rules.js`).
- Something of it is there: its address answers, or its package can be fetched. Code alone, with no way to start it, is not enough.
- The same words, address or package a second time is a copy. The oldest entry keeps its page.
- A maker with 15 or more entries behind one address or repository gets one page for all of them, and so does one with 60 or more. There, only a server with 3 stars or 500 downloads a month of its own keeps its own page.
- Ten or so whose own text has `undefined`, `NaN`, "no results" or "coming soon" in it are left out, so the audit and the release can keep taking those words for a hole in a page.
- A server a written guide is about points search engines at the guide while the guide is there, and is not listed.

`score` is expected search visits a month. Pages about one MCP server on the best known list bring about 3 each, so 3 is the most ours may hope for.
Stars (shared out when one repository holds many servers, nothing when the repository is somebody else's), npm downloads and how well known the maker's domain is move a page between 0.02 and 3 (`worth` in `rules.js`). It is an order, not a promise.

## what we say and what we do not

- A server's own words are quotes. They are cut, cleaned of hidden characters and escaped. What we say ourselves comes from a field we can point at.
- "answers" means one MCP `ping` without a key got a reply that only a server or a sign-in gives. We open no session, start no server, call no tool and send no key. So we never say that a tool does its job well.
- "answers without a key" is about that question. A single tool may still ask for an account, and the page says so.
- The lines to paste use nothing a shell would act on: an entry with such a character gets no line at all (`setup.js`). The formats were read in each app's docs on 29 December 2026; the addresses are in `DOCS`.
- Stars, licence and last commit are from the day of the build. Only addresses and the registry's own changes are kept fresh on the server.

## on the server

One address is asked every 12 seconds: the best known 400 come round in about 5 hours, all of them in about two weeks. Silent means three failed tries in a row.
Every 6 hours the registry's changes are read (`updated_since`): a server taken down loses its page, new addresses and versions are taken over. New servers wait for the next build.
What was seen is in `changes.json`. `DUSK_CATALOG=still` asks nobody. Names are looked up before asking, and nothing inside a private network is ever asked (`probe.js`).

## what is out stays

A released topic, maker or server keeps its address and its place in the sitemap when it falls under the rules above, or when nobody keeps it up any more (the page says so). One that
the registry took down, or that a new build no longer has, leads to its topic or to the search with a 302.

`addresses.json` in the data folder holds every address ever given with the name of its server. It only grows. An address never goes to another server, or somebody could wait for a well known
name to fall free and stand there with lines of his own to paste. The build reads it from the folder it writes to and stops without it, so **copy it and the last data from the server first**, and send it back with them.

What the registry takes down leaves everything at the next look (four times a day): its file, topic, maker's page, the search, the lists beside others and the counts (`without` in `store.js`).

## before any wave

What must be true before the first address of this directory goes to Google. A line leaves this list when it is done and live.

- [x] An address is never given to another server (`addresses.json`). To check at the next build: the file on the server has every address of the data that is live.
- [x] What the registry took down is offered nowhere. Members of a long series on a maker's page only from the next build on: today's data does not have their names.
- [x] A topic with one server reads right.
- [ ] More of our own on a page, above all the list of tools, and somebody who reads the picks.
- [ ] The monthly build runs by itself, or somebody has it in the calendar (below).

## open

- **A monthly build by itself.** New servers wait until somebody runs the steps below: about an hour, never on the production server. What is missing: a machine with a GitHub
  sign-in, one script for all steps that stops when the audit fails, when the count jumps, or when a released page would vanish, all three files sent together, and a word when it fails.
- **26 February 2027.** 60 days after a build this family says that it is not well (`health` in `index.js`). While it is off in `pace.json` that holds up nobody else. Build before then.

## first data

Never on the production server. About an hour, most of it waiting; every step can be stopped and started again. `github.mjs` uses your `gh` sign-in and stays under half of its hourly limit.

```sh
W=<work folder>
node mcpbook/tools/registry.mjs $W                          # the whole registry, about 12 minutes
curl -sL https://tranco-list.eu/top-1m.csv.zip | bsdtar -xOf - > $W/top.csv   # how well known a domain is, only for the order
node mcpbook/tools/probe.mjs $W & node mcpbook/tools/github.mjs $W & node mcpbook/tools/packages.mjs $W & wait
node mcpbook/tools/probe.mjs $W --again                     # what did not answer, once more
node mcpbook/tools/downloads.mjs $W
node mcpbook/tools/build.mjs $W <data>/mcp                  # the folder holds the last data and addresses.json; --first only where there never was any
DUSK_CATALOG_DIR=<data> node catalog/audit.mjs mcp
```

Copy it up as in the catalog's runbook, all three files together: `rsync -rlpt <data>/mcp/ contabo:/var/lib/dusk-catalog/mcp/`.
A running site takes new files by itself and never uses two that do not belong together.

## where the data is from

The registry's entries are in the public domain (CC0, its terms of 2 September 2025). We say that the data comes from it and never that we are part of it.
Releases, licences and downloads: GitHub's API, npm, PyPI, NuGet, crates.io and the container registries. Nothing is taken from another directory.

Tests: `node --test mcpbook/test/*.test.mjs`. `node mcpbook/tools/bots.mjs` redraws `data/bots.json`; `data/guides.json` ties the written guides to their registry entries.
