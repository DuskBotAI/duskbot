// the page families the server may show, and the limits each one lives in. a family is a folder with an index.js that exports
// createFamily (see README.md). the server only looks at a family's addresses once its folder is there
export const FAMILIES = {
  status: { module: '../statusbook/index.js', prefixes: ['/status/'], heapMb: 192 },
  models: { module: '../models/index.js', prefixes: ['/models', '/models/'], heapMb: 192 },
  mcp: { module: '../mcpbook/index.js', prefixes: ['/mcp', '/mcp/'], heapMb: 128 },
  // made-up pages for the tests and for load numbers; only there when DUSK_CATALOG_FAMILIES names it
  fake: { module: './fake/index.js', prefixes: ['/fake', '/fake/'], heapMb: 192, only: 'named' },
};

export const LIMITS = {
  // a page that takes longer than this is given up, and its family's thread is started again
  answerMs: 4000,
  // and is not asked for again for this long
  restMs: 10 * 60_000,
  // how long a family may take to load what is on disk before it counts as broken
  startMs: 60_000,
  // requests one family may have open at once; the next ones hear "try again"
  waiting: 200,
  // answers kept in memory by the thread that serves visitors
  cacheMb: 32,
  // a broken family is started again after 1 s, then twice as long each time, up to this
  restartMs: 5 * 60_000,
  // how often the release file and the STOP file are looked at
  watchMs: 5000,
  // a sitemap file holds at most this many addresses
  perSitemap: 10_000,
};

// a prefix that ends in / covers what is under it; one that does not is that address only (and its .md, .json ...)
export const covers = (prefix, path) => (prefix.endsWith('/') ? path.startsWith(prefix) : path === prefix || (path.startsWith(`${prefix}.`) && !path.includes('/', 1)));

// made from data, so not a page the seo loop writes, merges or plans
export const isCatalog = (path) => Object.values(FAMILIES).some((f) => f.prefixes.some((p) => covers(p, path)));
