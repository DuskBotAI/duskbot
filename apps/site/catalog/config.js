// the page families the server may show, and the limits each one lives in. a family is a folder with an index.js that exports
// createFamily (see README.md). the server only looks at a family's addresses once its folder is there
export const FAMILIES = {
  // asked: the pages that read something from the address after the ?, and what. everything else after a ? is thrown away, so it
  // can never make a page twice. fronts: a family's main pages, which are always tried again
  status: { module: '../statusbook/index.js', prefixes: ['/status/'], heapMb: 192, asked: { '/status/compare': ['a', 'b'] }, fronts: ['/status/all'] },
  models: { module: '../models/index.js', prefixes: ['/models', '/models/'], heapMb: 192, asked: { '/models/compare': ['m'] }, fronts: ['/models'] },
  // /mcp and /mcp/<name> are guides somebody wrote; only what is under /mcp/servers is made from data
  mcp: { module: '../mcpbook/index.js', prefixes: ['/mcp/servers', '/mcp/servers/'], heapMb: 192, asked: { '/mcp/servers': ['q', 'topic', 'key', 'runs', 'by', 'code', 'sort', 'from'] }, fronts: ['/mcp/servers'] },
  // made-up pages for the tests and for load numbers; only there when DUSK_CATALOG_FAMILIES names it
  fake: { module: './fake/index.js', prefixes: ['/fake', '/fake/'], heapMb: 192, only: 'named', asked: { '/fake/thing-1': ['q'], '/fake/thing-2': ['q'] }, fronts: ['/fake'] },
};

export const LIMITS = {
  // a page that takes longer than this to make is given up, and its family's thread is started again. waiting in line does not count
  answerMs: 4000,
  // the second time a page does that within this long, it is not asked for again for as long
  restMs: 10 * 60_000,
  // how long a family may take to load what is on disk before it counts as broken
  startMs: 60_000,
  // pages waiting in line for one family; the next ones hear "try again", or get the last good answer
  waiting: 30,
  // answers kept in memory by the thread that serves visitors
  cacheMb: 12,
  // a broken family is started again after 1 s, then twice as long each time, up to this
  restartMs: 5 * 60_000,
  // how often the release file and the STOP file are looked at
  watchMs: 5000,
  // how many stock pages a released page may lead search engines to, its closest neighbours. the other links say nofollow, and a
  // stock page leads to no other stock page at all, so a crawl ends there (host.js, quiet)
  neighbours: 4,
  // a sitemap file holds at most this many addresses
  perSitemap: 10_000,
};

// a prefix that ends in / covers what is under it; one that does not is that address only (and its .md, .json ...)
export const covers = (prefix, path) => (prefix.endsWith('/') ? path.startsWith(prefix) : path === prefix || (path.startsWith(`${prefix}.`) && !path.includes('/', prefix.length)));

// made from data, so not a page the seo loop writes, merges or plans
export const isCatalog = (path) => Object.values(FAMILIES).some((f) => f.prefixes.some((p) => covers(p, path)));
