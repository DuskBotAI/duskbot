import { expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { loadFailedBody, loadFailedCard } from "./load-failed-copy";

it("names the place that didn't answer: a dusk cloud is never called 'your computer'", () => {
  expect(t(loadFailedBody("cloud", false))).toMatch(/^Your dusk cloud didn't answer/);
  expect(t(loadFailedBody("computer", false))).toMatch(/^Your computer didn't answer/);
  expect(t(loadFailedBody("cloud", true))).toMatch(/offline/);
});

it("asks for a phone update instead of 'Your chats didn't load' when the place needs a newer app", () => {
  const card = loadFailedCard("phone_old", "cloud", false);
  expect([t(card.title), card.action]).toEqual(["Update dusk bot to keep chatting", "update"]);
});

it("says the place needs an update, and keeps trying, when it is the older one", () => {
  expect(t(loadFailedCard("place_old", "cloud", false).body)).toMatch(/updates itself/);
  expect(t(loadFailedCard("place_old", "computer", false).body)).toMatch(/Update dusk bot on your computer/);
  expect(loadFailedCard("place_old", "computer", false).action).toBe("retry");
});

it("is the plain load failure when the versions fit", () => {
  const card = loadFailedCard("ok", "computer", false);
  expect([t(card.title), card.action]).toEqual(["Your chats didn't load", "retry"]);
});
