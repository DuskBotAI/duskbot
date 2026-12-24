import assert from "node:assert/strict";
import test from "node:test";
import { createLocalOriginAnswer, OWN_ORIGIN_WAIT_MS } from "./local-origin-answer.mjs";

const pageAt = (url) => {
  const event = { senderFrame: { url }, sender: { getURL: () => url }, answered: [] };
  Object.defineProperty(event, "returnValue", { set(value) { event.answered.push(value); } });
  return event;
};

const world = ({ ready = false, origin }) => {
  const timers = [];
  const state = { ready, origin };
  const answer = createLocalOriginAnswer({
    confirmed: () => (state.ready ? state.origin : null),
    expected: () => state.origin,
    setTimer: (run, ms) => { const timer = { run, ms }; timers.push(timer); return timer; },
    clearTimer: (timer) => { timer.cleared = true; },
  });
  return { answer, state, timers };
};

for (const origin of ["http://127.0.0.1:8799", "http://127.0.0.1:18799", "http://127.0.0.1:8821", "http://127.0.0.1:5299"]) {
  test(`a ready server answers its own page at once (${origin})`, () => {
    const { answer } = world({ ready: true, origin });
    const page = pageAt(`${origin}/`);
    answer.answer(page);
    assert.deepEqual(page.answered, [origin]);
  });

  test(`a page at the own address that loads before the server is marked ready gets the origin once it is (${origin})`, () => {
    const { answer, state, timers } = world({ origin });
    const page = pageAt(`${origin}/?desktop-settings=cloud`);
    answer.answer(page);
    assert.deepEqual(page.answered, []);
    assert.equal(answer.waiting(), 1);
    answer.settled();
    assert.deepEqual(page.answered, [], "still not ready: it keeps waiting");
    state.ready = true;
    answer.settled();
    assert.deepEqual(page.answered, [origin]);
    assert.equal(timers[0].cleared, true);
    assert.equal(answer.waiting(), 0);
  });
}

test("another origin before ready is answered null at once, never held", () => {
  const { answer } = world({ origin: "http://127.0.0.1:18799" });
  for (const url of ["http://127.0.0.1:8799/", "https://abc.dusk.bot/", "chrome-error://chromewebdata/", "data:text/html,x"]) {
    const page = pageAt(url);
    answer.answer(page);
    assert.deepEqual(page.answered, [null], url);
  }
  assert.equal(answer.waiting(), 0);
});

test("a server that comes back on another port answers the held page with the new origin, which the page does not match", () => {
  const { answer, state } = world({ origin: "http://127.0.0.1:8799" });
  const page = pageAt("http://127.0.0.1:8799/");
  answer.answer(page);
  state.origin = "http://127.0.0.1:18799";
  state.ready = true;
  answer.settled();
  assert.deepEqual(page.answered, ["http://127.0.0.1:18799"]);
});

test("a server that never becomes ready lets the page go with null after the wait", () => {
  const { answer, timers } = world({ origin: "http://127.0.0.1:8821" });
  const page = pageAt("http://127.0.0.1:8821/");
  answer.answer(page);
  assert.equal(timers[0].ms, OWN_ORIGIN_WAIT_MS);
  timers[0].run();
  assert.deepEqual(page.answered, [null]);
  answer.settled();
  assert.deepEqual(page.answered, [null], "answered once");
});
