import { DatabaseSync } from "node:sqlite";
import fc from "fast-check";
import { expect, it } from "vitest";

import { LAST_CASED_CODE_POINT, searchMessagesInDatabase } from "./message-search-query.ts";
import { ensureMessageSearchIndex } from "./message-text-index.ts";

it("has no letter with a lower case past the last code point the case table reads", () => {
  const cased: string[] = [];
  for (let code = LAST_CASED_CODE_POINT + 1; code <= 0x10ffff; code++) {
    const letter = String.fromCodePoint(code);
    if (letter.toLowerCase() !== letter) cased.push(`U+${code.toString(16).toUpperCase()}`);
  }
  expect(cased).toEqual([]);
});

function emptyDatabase() {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE messages (thread_id TEXT, id TEXT, at INTEGER, role TEXT, kind TEXT, text TEXT, json TEXT)");
  return db;
}

function addMessage(db: DatabaseSync, id: string, at: number, kind: string, text: string | null, tool?: string) {
  db.prepare("INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run("t", id, at, "bot", kind, text, JSON.stringify(tool === undefined ? {} : { tool: { name: tool } }));
}

function database() {
  const db = emptyDatabase();
  ensureMessageSearchIndex(db);
  addMessage(db, "note", 1, "activity", null, "recovery: New session started");
  addMessage(db, "tool", 1, "activity", null, "Searched the session list");
  addMessage(db, "said", 1, "text", "the session notes");
  return db;
}

it("finds what was said and the tools that ran, never the app's own recovery notes", () => {
  expect(searchMessagesInDatabase(database(), "session").map((hit) => hit.messageId).sort()).toEqual(["said", "tool"]);
});

it("finds a message whose text changed after it was indexed, and forgets a deleted one", () => {
  const db = database();
  db.prepare("UPDATE messages SET text = ? WHERE id = ?").run("renamed to quokka", "said");
  db.prepare("DELETE FROM messages WHERE id = ?").run("tool");
  expect(searchMessagesInDatabase(db, "quokka").map((hit) => hit.messageId)).toEqual(["said"]);
  expect(searchMessagesInDatabase(db, "session").map((hit) => hit.messageId)).toEqual([]);
});

const asciiLower = (value: string) => value.replace(/[A-Z]/g, (letter) => letter.toLowerCase());

it("finds a word in any alphabet whatever its letters' case", () => {
  const db = emptyDatabase();
  ensureMessageSearchIndex(db);
  addMessage(db, "ru", 1, "text", "Привет, команда");
  addMessage(db, "fr", 2, "text", "école ouverte");
  for (const [query, found] of [["Привет", "ru"], ["привет", "ru"], ["ПРИВЕТ", "ru"], ["École", "fr"]] as const) {
    expect(searchMessagesInDatabase(db, query).map((hit) => hit.messageId)).toEqual([found]);
  }
});

it("finds every letter Unicode gives a lower case, at each place in a three-letter window, through the index", () => {
  const db = emptyDatabase();
  ensureMessageSearchIndex(db);
  const texts: string[] = ["abİ"];
  for (let code = 0; code <= 0x10ffff; code++) {
    if (code === 0xd800) code = 0xe000;
    const letter = String.fromCodePoint(code);
    if (letter.toLowerCase() !== letter) texts.push(`q${letter}z`, `${letter}qz`, `qz${letter}`);
  }
  db.exec("BEGIN");
  texts.forEach((text, i) => addMessage(db, `m${i}`, i, "text", text));
  db.exec("COMMIT");
  const missed = texts.filter((text, i) => {
    const query = text === "abİ" ? "abi" : text;
    return !searchMessagesInDatabase(db, query, 10_000).some((hit) => hit.messageId === `m${i}`);
  });
  expect(texts.length).toBeGreaterThan(4_000);
  expect(missed).toEqual([]);
});

const searchCharacter = fc.constantFrom(...Array.from("aAbBcCkK%_\\\"'ÉéПпßẞİıΣσςǄǅǆﬁKÅΩ😀: "), "recovery:");
const searchText = fc.array(searchCharacter, { maxLength: 12 }).map((parts) => parts.join(""));
const message = fc.record({
  kind: fc.constantFrom("text", "activity", "digest"),
  text: fc.option(searchText, { nil: null }),
  tool: fc.option(searchText, { nil: undefined }),
});

it("finds exactly the messages whose lowercased text holds the lowercased query, through the trigram index or without it", () => {
  fc.assert(
    fc.property(
      fc.array(message, { maxLength: 12 }),
      fc.array(message, { maxLength: 12 }),
      fc.array(fc.nat({ max: 23 }), { maxLength: 6 }),
      searchText,
      fc.record({ row: fc.nat(), start: fc.nat(), length: fc.integer({ min: 1, max: 8 }), upper: fc.boolean(), own: fc.boolean() }),
      (before, after, deletions, randomQuery, pick) => {
        const db = emptyDatabase();
        const all = [...before, ...after];
        const source = all.length ? Array.from(all[pick.row % all.length].text ?? all[pick.row % all.length].tool ?? "") : [];
        const slice = source.slice(pick.start % (source.length || 1)).slice(0, pick.length).join("");
        const query = pick.own && slice ? (pick.upper ? slice.toUpperCase() : slice) : randomQuery;
        all.forEach((row, index) => {
          if (index === before.length) ensureMessageSearchIndex(db);
          addMessage(db, `m${index}`, index, row.kind, row.text, row.tool);
        });
        if (all.length === before.length) ensureMessageSearchIndex(db);
        const deleted = new Set(deletions.filter((index) => index < all.length));
        for (const index of deleted) db.prepare("DELETE FROM messages WHERE id = ?").run(`m${index}`);

        const needle = query.trim().toLowerCase();
        const expected = needle
          ? all.flatMap((row, index) => {
              if (deleted.has(index)) return [];
              const textHit = row.kind === "text" && row.text !== null && row.text.toLowerCase().includes(needle);
              const toolHit = row.kind === "activity" && row.tool !== undefined &&
                !asciiLower(row.tool).startsWith("recovery:") && row.tool.toLowerCase().includes(needle);
              return textHit || toolHit ? [`m${index}`] : [];
            })
          : [];
        const found = searchMessagesInDatabase(db, query, 1000).map((hit) => hit.messageId);
        expect(found.sort()).toEqual(expected.sort());
      },
    ),
    { numRuns: 400 },
  );
});
