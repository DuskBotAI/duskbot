import { expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { loadFailedBody } from "./load-failed-copy";

it("names the place that didn't answer: a dusk cloud is never called 'your computer'", () => {
  expect(t(loadFailedBody("cloud", false))).toMatch(/^Your dusk cloud didn't answer/);
  expect(t(loadFailedBody("computer", false))).toMatch(/^Your computer didn't answer/);
  expect(t(loadFailedBody("cloud", true))).toMatch(/offline/);
});
