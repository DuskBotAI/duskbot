import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AndroidChatTitle } from "./AndroidChatTitle";

const draw = (conversation: string | null) =>
  renderToStaticMarkup(createElement(AndroidChatTitle, { name: "Quill", face: null, label: "Open settings for Quill", conversation, press: {} }));

it("names the conversation on a second line only when there is one to name", () => {
  expect(draw(null)).not.toContain("data-chathead-conversation");
  const two = draw("Launch plan");
  expect(two).toContain("data-chathead-conversation");
  expect(two).toContain('aria-label="Open settings for Quill, Launch plan"');
});

it("is one button, whatever it shows", () => {
  expect(draw("Launch plan").match(/<button/g)).toHaveLength(1);
});
