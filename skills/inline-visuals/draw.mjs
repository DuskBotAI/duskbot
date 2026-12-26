#!/usr/bin/env node
// Puts a drawing behind the kit, opens the page in a real browser at both widths of the chat, and lists what's wrong.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";

const USAGE = `Use: node draw.mjs visuals/name.html drawing.js     (without drawing.js it reads the drawing from standard input)
     node draw.mjs --check visuals/name.html      (checks a page again after an edit)`;
const START = 'const v = viz("#app");';
const WIDTHS = [[740, "computer"], [330, "phone"]];
const GAP = 40;
const TIMEOUT_MS = 20_000;

function build(file, drawing) {
  const code = drawing.replace(/^\s*<script>\s*/, "").replace(/\s*<\/script>\s*$/, "").trim();
  if (!code) throw new Error("The drawing is empty.");
  const kit = readFileSync(join(import.meta.dirname, "kit.html"), "utf8").replace(/^[ \t]+/gm, "");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${kit}<div id="app"></div>\n<script>\n{\n${START}\n${code}\n}\n</script>\n`);
}

function findBrowser() {
  const { env, platform } = process;
  const named = [env.CHROME, env.DUSK_CHROME_PATH, env.AGENT_BROWSER_EXECUTABLE_PATH];
  if (env.CHROME) return existsSync(env.CHROME) ? env.CHROME : undefined;
  const mac = ["Google Chrome", "Chromium", "Microsoft Edge", "Brave Browser"].map((name) => `/Applications/${name}.app/Contents/MacOS/${name}`);
  const windows = [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter(Boolean)
    .flatMap((base) => ["Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"].map((path) => join(base, path)));
  const linux = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"]
    .flatMap((name) => (env.PATH ?? "").split(delimiter).map((folder) => join(folder, name)));
  return [...named, ...(platform === "darwin" ? mac : platform === "win32" ? windows : linux)].find((path) => path && existsSync(path));
}

// What the chat gives a page: its theme, its fonts. Errors are kept for the report, and motion is off so every state can be read at once.
const CHAT = `<!DOCTYPE html><meta charset="utf-8"><style>:root {
  color-scheme: dark; --color-text-primary: #f5f5f5; --color-text-secondary: #f5f5f5a8; --color-text-inverse: #121212;
  --color-background-primary: #1f1f1f; --color-background-secondary: #1b1b1b; --color-border-primary: #4a4a4a;
  --font-sans: Arial, "Liberation Sans", sans-serif; --font-mono: monospace }</style><script>
  window.STILL = true; window.ERR = [];
  addEventListener("error", (e) => e.message && !/ResizeObserver/.test(e.message) && ERR.push([e.message.replace(/^Uncaught /, ""), e.lineno]));
  addEventListener("unhandledrejection", (e) => ERR.push([String(e.reason), 0]));
</script>`;

/** Runs in the browser: the page at both widths, side by side. Returns the height of the taller one. */
async function openPage(chat, page, widths, gap) {
  document.body.style.cssText = `margin:0;background:#121212;display:flex;align-items:start;gap:${gap}px`;
  window.views = await Promise.all(widths.map(async ([width, name]) => {
    const frame = document.createElement("iframe");
    frame.style.cssText = `flex:none;width:${width}px;height:1400px;border:0`;
    frame.srcdoc = chat + (name === "phone" ? "<script>window.TOUCH = true</script>" : "") + page;
    document.body.append(frame);
    await new Promise((loaded) => (frame.onload = loaded));
    return { width, name, frame };
  }));
  await new Promise((done) => {
    let left = 4;
    const next = () => (left-- ? requestAnimationFrame(next) : done());
    next();
  });
  return Math.min(1400, Math.ceil(Math.max(...views.map((view) => view.frame.contentDocument.body.scrollHeight))));
}

/** Runs in the browser: moves every control at both widths and reads the page in each state. */
async function inspectPage(firstLine) {
  const found = new Map(), heights = {}, reads = {};
  let cut = false;
  const report = (what, where) => found.set(what, (found.get(what) ?? new Set()).add(where));
  const frames = (count) => new Promise((done) => {
    const next = () => (count-- ? requestAnimationFrame(next) : done());
    next();
  });

  await Promise.all(views.map(async ({ width, name, frame }) => {
    const win = frame.contentWindow, doc = frame.contentDocument;
    const all = (selector) => [...doc.querySelectorAll(selector)];
    const stages = () => all(".stage");
    const fire = (input) => input.dispatchEvent(new win.Event("input", { bubbles: true }));
    const visible = (element) => {
      for (let e = element; e && e !== doc.body; e = e.parentElement) {
        const style = win.getComputedStyle(e);
        if (style.display === "none" || style.visibility === "hidden" || +style.opacity < 0.08) return false;
      }
      return true;
    };
    const texts = () => {
      const list = [], walker = doc.createTreeWalker(doc.body, win.NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement, text = node.nodeValue.replace(/\s+/g, " ").trim();
        if (!text || /^(STYLE|SCRIPT)$/i.test(parent.tagName) || !visible(parent)) continue;
        const range = doc.createRange();
        range.selectNodeContents(node);
        const box = range.getBoundingClientRect();
        if (box.width > 1) list.push({ text, parent, box, size: parseFloat(win.getComputedStyle(parent).fontSize) });
      }
      return list;
    };

    const look = (state, moving) => {
      const where = name + (state ? `, ${state}` : ""), quote = (text) => `"${text.slice(0, 40)}"`;
      const list = texts(), height = Math.ceil(doc.body.scrollHeight);
      heights[name] = Math.max(heights[name] ?? 0, height);
      if (height > 560) report(`It is ${height}px high, over 550 it scrolls inside the chat`, name);
      for (const { text, parent, box, size } of list) {
        if (/NaN|undefined|Infinity|\[object/.test(text)) report(`It says ${quote(text)}`, where);
        if (box.left < -1 || box.right > width + 1) report(`${quote(text)} is cut off at the side`, where);
        if (size < 10.9) report(`${quote(text)} is under 11px`, where);
        const around = parent.closest("g")?.querySelector(":scope > rect");
        if (around?.parentElement === parent.parentElement && box.width > around.getBoundingClientRect().width + 1) report(`${quote(text)} is wider than its box`, where);
      }
      if (!moving) {
        list.forEach((a, i) => list.slice(i + 1).forEach((b) => {
          if (a.parent === b.parent) return;
          const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
          const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
          if (across > 2 && down > Math.min(a.box.height, b.box.height) * 0.35) report(`${quote(a.text)} lies on ${quote(b.text)}`, where);
        }));
      }
      for (const stage of stages()) {
        if (/NaN|undefined/.test(stage.outerHTML)) report("A position in the drawing is NaN or undefined", where);
        const edge = stage.getBoundingClientRect();
        for (const shape of stage.querySelectorAll("path, rect, circle")) {
          const box = shape.getBoundingClientRect();
          if (box.width + box.height < 1 || !visible(shape)) continue;
          const side = box.left < edge.left - 9 ? "left" : box.right > edge.right + 9 ? "right" : box.top < edge.top - 9 ? "top" : box.bottom > edge.bottom + 9 ? "bottom" : "";
          if (side) report(`Something is drawn past the ${side} edge`, where);
        }
      }
      return list.map(({ text }) => text).join(" | ");
    };
    const picture = () => stages().map((stage) => stage.innerHTML).join() + all(".caption, .keys").map((e) => e.textContent).join();
    reads[name] = look("");

    const sliders = all(".sliders input"), start = sliders.map((slider) => slider.value);
    const put = async (values) => {
      sliders.forEach((slider, i) => { slider.value = values[i]; fire(slider); });
      await frames(3);
    };
    if (sliders.length) {
      const low = sliders.map((slider) => slider.min), high = sliders.map((slider) => slider.max);
      await put(low);
      look("sliders at their lowest");
      await put(high);
      reads.high = look("sliders at their highest");
      if (sliders.length > 1) {
        await put([low[0], ...high.slice(1)]);
        look("first slider lowest, the rest highest");
        await put([high[0], ...low.slice(1)]);
        look("first slider highest, the rest lowest");
      }
      await put(start);
      for (const [i, slider] of sliders.entries()) {
        const before = picture();
        await put(start.with(i, slider.value === slider.max ? slider.min : slider.max));
        if (picture() === before) report(`Slider "${slider.getAttribute("aria-label")}" changes nothing`, "");
        await put(start);
      }
    }

    for (const control of all(".tabs button, .toggle input")) {
      if (control.getAttribute("aria-pressed") === "true") continue;
      const isToggle = control.type === "checkbox", label = (isToggle ? control.closest("label") : control).textContent.trim(), before = picture();
      control.click();
      await frames(3);
      if (picture() === before) report(`"${label}" changes nothing`, "");
      look(`with "${label}"`);
      if (sliders.length && isToggle) {
        await put(sliders.map((slider) => slider.max));
        look(`with "${label}", sliders at their highest`);
        await put(start);
      }
    }

    const next = doc.querySelector(".bar .next");
    for (let step = 2; next && !next.disabled && step < 22; step++) {
      const before = picture();
      next.click();
      await frames(3);
      if (picture() === before) report(`Step ${step} looks the same as the one before`, "");
      look(`step ${step}`);
    }

    const play = doc.querySelector(".bar .play"), time = doc.querySelector(".scrub");
    if (play) {
      const before = picture();
      play.click();
      await frames(12);
      if (picture() === before) report("Play moves nothing", "");
      play.click();
      for (const [at, state] of [[0.5, "halfway through Play"], [1, "at the end of Play"]]) {
        time.value = at;
        fire(time);
        await frames(2);
        look(state, at < 1);
      }
    }

    if (stages().some((stage) => stage.dataset.cut)) cut = true;
    for (const [message, line] of win.ERR) report(`Error: ${message}${line > firstLine ? ` on line ${line - firstLine} of the drawing` : ""}`, "");
  }));

  const problems = [...found].map(([what, places]) => {
    const [first, ...more] = [...places].filter(Boolean);
    return what + (first ? ` (${first}${more.length ? ` and ${more.length} more` : ""})` : "");
  });
  return { problems, heights, reads, cut };
}

/** Starts the browser with a throwaway profile and hands `work` a way to run code in one blank page and to photograph it. */
async function withBrowser(work) {
  const browser = findBrowser();
  if (!browser) throw new Error("no Chrome, Chromium or Edge found; set CHROME to its path");
  const profile = mkdtempSync(join(tmpdir(), "inline-visual-"));
  const posix = process.platform !== "win32";
  // A bot's shell can be a sandbox already, and Chrome can't start its own inside one. It only opens the page written here.
  const flags = ["--headless=new", "--no-sandbox", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-background-networking", "--use-mock-keychain", "--password-store=basic"];
  const child = spawn(browser, [...flags, `--user-data-dir=${profile}`, "--window-size=1200,1500", "--remote-debugging-pipe", "about:blank"], {
    detached: posix,
    stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"],
  });
  const [, , , toBrowser, fromBrowser] = child.stdio;
  const closed = new Promise((done) => child.on("exit", done).on("error", done));
  const waiting = new Map();
  let id = 0, buffer = "";
  const send = (method, params = {}, sessionId) => new Promise((yes, no) => {
    waiting.set(++id, ({ error, result }) => (error ? no(new Error(error.message)) : yes(result)));
    toBrowser.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
  });
  toBrowser.on("error", () => {});
  fromBrowser.setEncoding("utf8").on("data", (data) => {
    const messages = (buffer + data).split("\0");
    buffer = messages.pop();
    for (const message of messages.map((text) => JSON.parse(text))) waiting.get(message.id)?.(message);
  });
  const failed = new Promise((_, no) => {
    child.on("error", no).on("exit", (code) => no(new Error(`the browser stopped (${code})`)));
    setTimeout(() => no(new Error("it took too long")), TIMEOUT_MS).unref();
  });
  const drive = async () => {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const run = async (task, ...args) => {
      const expression = `(${task})(${args.map((arg) => JSON.stringify(arg)).join(",")})`;
      const { result, exceptionDetails: thrown } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (thrown) throw new Error(thrown.exception?.description ?? thrown.text);
      return result.value;
    };
    const photograph = async (width, height) => {
      const clip = { x: 0, y: 0, width, height, scale: 1 };
      return Buffer.from((await send("Page.captureScreenshot", { format: "png", clip }, sessionId)).data, "base64");
    };
    return work(run, photograph);
  };
  try {
    return await Promise.race([drive(), failed]);
  } finally {
    // Asked first, so its helpers let go of the profile, then the whole group is stopped in case one of them stays.
    await Promise.race([send("Browser.close").catch(() => {}), closed, new Promise((done) => setTimeout(done, 1000).unref())]);
    try { process.kill(posix ? -child.pid : child.pid, "SIGKILL"); } catch { child.kill("SIGKILL"); }
    await closed;
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* the report matters more than an empty folder in the system's temporary files */ }
  }
}

async function check(file) {
  const page = readFileSync(file, "utf8"), preview = resolve(dirname(file), "preview.png");
  const firstLine = page.slice(0, Math.max(0, page.lastIndexOf(START))).split("\n").length;
  const { problems, heights, reads, cut } = await withBrowser(async (run, photograph) => {
    const height = await run(openPage, CHAT, page, WIDTHS, GAP);
    writeFileSync(preview, await photograph(WIDTHS.reduce((sum, [width]) => sum + width, GAP), height));
    return run(inspectPage, firstLine);
  });
  return [
    problems.length
      ? [`${file} needs fixing:`, ...problems.slice(0, 12).map((problem) => `- ${problem}`)].join("\n")
      : `${file} is ready to show. Nothing overlaps or is cut off at either width, and every control works.`,
    cut && "A curve runs off the axes and is cut there. That is right for an asymptote, otherwise give the axes a bigger range.",
    `What the person sees first, on a computer and on a phone: ${preview}`,
    `Height: ${heights.computer}px on a computer, ${heights.phone}px on a phone.`,
    `It says at the start: ${reads.computer.slice(0, 420)}`,
    reads.high && `With every slider at its highest: ${reads.high.slice(0, 420)}`,
  ].filter(Boolean).join("\n");
}

const args = process.argv.slice(2), again = args[0] === "--check";
const [file, drawing] = again ? args.slice(1) : args;
if (!file?.endsWith(".html")) {
  console.log(USAGE);
  process.exitCode = 2;
} else {
  try {
    if (!again) build(file, readFileSync(drawing ?? 0, "utf8"));
    console.log(await check(file).catch((error) => `${file} is written, but the check could not run: ${error.message}`));
  } catch (error) {
    console.log(error.message);
    process.exitCode = 1;
  }
}
