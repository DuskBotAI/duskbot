# the catalog: pages made from data

Holds up to 100,000 addresses (`/status/...`, `/models/...`, `/mcp/...`) that are made when somebody asks, from data on disk.
Nothing here is written into `public/`. Every address works for a visitor from the first day. Whether Google may index it is
a separate state: `stock` or `released`.

## a family

A folder beside this one with an `index.js`. Its place is in `config.js`. The shortest example is `fake/index.js`.

```js
export function createFamily({ dataDir, siteUrl, page, asset, state, log, now }) → {
  id,                       // as in config.js
  start({ poll }), stop(),  // may be async. poll false: load what is on disk, ask nobody, write nothing
  health(),                 // { ok, updatedAt, note }. a new updatedAt makes the sitemaps again, ten minutes apart at most
  owns(path),               // cheap, no disk
  render(path, { state, query, wantsMarkdown }),
                            // null (404), { redirect: '/new' } (301), or
                            // { title, description, body, canonical?, head?, jsonLd?, styles?, scripts?, kind?, card?, markdown?, status?, updatedAt, cacheSeconds? }
  list(),                   // every address worth making: { path, score, family, updatedAt, group }
  files(path),              // null or { type, body, cacheSeconds? }: its json, svg, rss, ics. never indexable, any site may read them
}
```

- `asset('models.css')` gives the address of a file in the family's own folder, with its content hash in it. Put those in `styles` and `scripts`.
- `page()` is called for you with what `render` returns: header, footer, fonts, canonical, share tags, robots. `kind` is extra classes on
  `<main>`, `card` is `home`, `status` or `{ wide, alt }`. Text in `title` and `description` is escaped for you, `body` and `head` are not.
- The site's content policy forbids inline styles (`style="..."`, `<style>`) and inline scripts. Use classes, svg attributes and files.
- Each family runs in a thread of its own (`worker.js`) with its own memory limit (`heapMb`), no environment and the site's data folder
  `DUSK_CATALOG_DIR/<id>/`. A page that takes over 4 s ends the thread; it starts again by itself. Never hold it with long loops: slice them.
- Data files must be readable by everyone (mode 0644): the daily release job runs as another user. Write to a new file, then rename.
- Try it: `DUSK_CATALOG_FAMILIES=models DUSK_CATALOG_DIR=<folder> DUSK_STATUS=still PORT=4801 MONGODB_URI= node server.js landing`.
  A query string never changes what is indexed; it is only passed to `render`.

## switches

| what | how |
| --- | --- |
| off while it runs | `echo "why" > $DUSK_CATALOG_DIR/STOP`: within 5 s every address here answers 503 and the waves leave the sitemap. delete the file to go on |
| off for good | `DUSK_CATALOG=0`: as if it never existed |
| ask nobody | `DUSK_CATALOG=still` |
| how it is | `/catalog/health.json` |
