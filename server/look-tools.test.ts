import { describe, expect, it } from "vitest";

import { parseToolCall, TOOL_LIST } from "./browser/tools.ts";
import { actsOnScreen, claudeScreenRules, LOOK_TOOLS } from "./look-tools.ts";
import { CUA_DRIVER_WINDOWS_TOOLS } from "./testing/cua-driver-tools.ts";

describe("which screen tools act", () => {
  it("holds every browser tool that can change a page", () => {
    expect(TOOL_LIST.map((tool) => tool.name).filter((name) => actsOnScreen("browser", name))).toEqual([
      "agent_browser_click", "agent_browser_fill", "agent_browser_type", "agent_browser_press", "agent_browser_select", "agent_browser_check",
      "agent_browser_drag", "agent_browser_upload", "agent_browser_eval", "agent_browser_dialog", "agent_browser_batch",
    ]);
    expect(actsOnScreen("browser", "agent_browser_uncheck")).toBe(true);
  });

  it("lets agent-browser's name for a tool through only when the tool it stands for looks", () => {
    const given = { ms: 1, selector: "p", text: "x", state: "load", tab: "1" };
    for (const name of LOOK_TOOLS.browser) {
      const parsed = parseToolCall(name, TOOL_LIST.some((tool) => tool.name === name) ? {} : given);
      if (parsed.ok) expect(actsOnScreen("browser", parsed.call.name), name).toBe(false);
      else expect(parsed.error, name).not.toContain("There is no browser tool");
    }
  });

  it("holds a computer's input, app starts, clipboard and page tools, and any tool it does not know", () => {
    const held = CUA_DRIVER_WINDOWS_TOOLS.filter((name) => actsOnScreen("computer", name));
    expect(held).toEqual(expect.arrayContaining([
      "launch_app", "kill_app", "click", "double_click", "right_click", "drag", "type_text", "press_key", "hotkey", "set_value",
      "invoke_menu", "clipboard_write", "replay_trajectory", "browser_click", "browser_type", "browser_navigate", "set_config",
    ]));
    for (const name of ["get_window_state", "get_desktop_state", "list_windows", "zoom", "scroll"]) expect(held).not.toContain(name);
    expect(actsOnScreen("computer", "run_steps")).toBe(true);
    expect(actsOnScreen("computer", "a_tool_from_a_newer_driver")).toBe(true);
  });

  it("holds a phone's taps, swipes, typing and keys, and no other server's tools", () => {
    expect(["tap", "tap_text", "swipe", "type_text", "press"].every((name) => actsOnScreen("phone", name))).toBe(true);
    expect(["status", "read_screen", "screenshot", "list_apps", "open_app"].some((name) => actsOnScreen("phone", name))).toBe(false);
    expect(actsOnScreen("agents", "click")).toBe(false);
    expect(actsOnScreen("constructor", "click")).toBe(false);
  });

  it("gives Claude the whole server only at Full access", () => {
    expect(claudeScreenRules("phone", true)).toEqual(["mcp__phone"]);
    expect(claudeScreenRules("phone", false)).toEqual(["mcp__phone__status", "mcp__phone__read_screen", "mcp__phone__screenshot", "mcp__phone__list_apps", "mcp__phone__open_app"]);
  });
});
