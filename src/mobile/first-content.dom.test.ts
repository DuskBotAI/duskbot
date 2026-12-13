// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { contentComing, contentShown, whenContentShown } from "./first-content";

it("keeps the launch screen over a wait whose mascot has not shown, and hands over once content or the mascot shows", () => {
  const root = document.createElement("div");
  const frames: Array<() => void> = [];
  const done = vi.fn();
  whenContentShown(done, root, (callback) => frames.push(callback));
  const step = () => frames.shift()?.();

  root.innerHTML = `<div data-mascot-loader="waiting" style="opacity: 0"></div>`;
  step(); step(); step();
  expect(done).not.toHaveBeenCalled();
  root.innerHTML = `<ul><li>Nova</li></ul>`;
  step();
  expect(done, "the painted frame after it").not.toHaveBeenCalled();
  step();
  expect(done).toHaveBeenCalledTimes(1);
  expect(frames).toHaveLength(0);
});

it("counts a mascot that has faded in as shown: a long wait looks as it always did", () => {
  const root = document.createElement("div");
  root.innerHTML = `<div data-mascot-loader="waiting" style="opacity: 1"></div>`;
  expect(contentShown(root)).toBe(true);
  root.innerHTML = `<div data-mascot-loader="waiting" style="opacity: 0"></div>`;
  expect(contentShown(root)).toBe(false);
});

it("starts the hand-over as soon as the gate knows the next frame is the saved list or chat", () => {
  const root = document.createElement("div");
  root.innerHTML = `<div data-mascot-loader="waiting" style="opacity: 0"></div>`;
  const frames: Array<() => void> = [];
  const done = vi.fn();
  whenContentShown(done, root, (callback) => frames.push(callback));
  frames.shift()?.();
  expect(done).not.toHaveBeenCalled();
  contentComing();
  while (frames.length) frames.shift()!();
  expect(done).toHaveBeenCalledTimes(1);
});

it("hands over on the first painted frame when no loader ever shows", () => {
  const root = document.createElement("div");
  root.innerHTML = `<ul><li>Nova</li></ul>`;
  const frames: Array<() => void> = [];
  const done = vi.fn();
  whenContentShown(done, root, (callback) => frames.push(callback));
  frames.shift()!();
  expect(done).not.toHaveBeenCalled();
  frames.shift()!();
  expect(done).toHaveBeenCalledTimes(1);
});
