// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

const destroy = vi.fn(async () => {});
// pdfjs-dist 6: a loaded document has no destroy(), only its loading task does
const doc = { numPages: 1, getPage: () => new Promise(() => {}) };
vi.mock("pdfjs-dist", () => ({ GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.resolve(doc), destroy }) }));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?worker", () => ({ default: class {} }));
const { PdfFileContent } = await import("./PdfFilePreview");

it("closing a loaded PDF preview frees it through its loading task, without throwing in the effect cleanup", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("fetch", async () => new Response(new Uint8Array([37, 80, 68, 70])));
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root.render(createElement(PdfFileContent, { path: "report.pdf", message: { threadId: "t", messageId: "m" } as never })); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
  expect(document.querySelector("canvas[role=img]")).not.toBeNull();
  expect(() => act(() => root.unmount())).not.toThrow();
  expect(destroy).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();
});
