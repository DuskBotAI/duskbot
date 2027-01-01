// Security: below Full access, a tool of the bot's own browser, computer or USB phone that acts asks first. Only the names
// marked true here run without asking; a name not listed acts.
import type { ToolName } from "./browser/tools.ts";
import type { PhoneToolName } from "./drivers/phone-proxy.ts";

const BROWSER: Readonly<Record<ToolName, boolean>> = {
  agent_browser_status: true, agent_browser_open: true, agent_browser_navigate: true, agent_browser_snapshot: true,
  agent_browser_read: true, agent_browser_screenshot: true, agent_browser_hover: true, agent_browser_scroll: true,
  agent_browser_wait: true, agent_browser_tabs: true, agent_browser_close: true, restart_browser: true,
  agent_browser_click: false, agent_browser_fill: false, agent_browser_type: false, agent_browser_press: false,
  agent_browser_select: false, agent_browser_check: false, agent_browser_drag: false, agent_browser_upload: false,
  agent_browser_eval: false, agent_browser_dialog: false, agent_browser_batch: false,
};

/** The names agent-browser advertises for the same looking tools. */
const AGENT_BROWSER_LOOKS = [
  "agent_browser_get_url", "agent_browser_get_title", "agent_browser_tools_profiles", "agent_browser_back", "agent_browser_forward",
  "agent_browser_reload", "agent_browser_get_text", "agent_browser_wait_ms", "agent_browser_wait_for_selector", "agent_browser_wait_for_text",
  "agent_browser_wait_for_load", "agent_browser_tab_new", "agent_browser_tab_list", "agent_browser_tab_switch", "agent_browser_tab_close",
];

const PHONE: Readonly<Record<PhoneToolName, boolean>> = {
  status: true, read_screen: true, screenshot: true, list_apps: true, open_app: true,
  tap_text: false, tap: false, swipe: false, type_text: false, press: false,
};

/** Cua Driver's reads, plus moving the view and the pointer. launch_app is left out: it can start any program. */
const COMPUTER_LOOKS = [
  "list_apps", "list_windows", "get_window_state", "get_accessibility_tree", "get_desktop_state", "get_screen_size", "get_cursor_position",
  "get_config", "get_recording_state", "get_agent_cursor_state", "get_browser_state", "get_session", "list_sessions", "get_session_state",
  "start_session", "end_session", "zoom", "scroll", "move_cursor", "bring_to_front",
];

const looks = (tools: Readonly<Record<string, boolean>>) => Object.keys(tools).filter((name) => tools[name]);

export const LOOK_TOOLS = {
  browser: [...looks(BROWSER), ...AGENT_BROWSER_LOOKS],
  computer: COMPUTER_LOOKS,
  phone: looks(PHONE),
} as const satisfies Record<string, readonly string[]>;

export type ScreenServer = keyof typeof LOOK_TOOLS;

/** Whether a call to one of the bot's own screens acts, so it asks below Full access; false for every other server. */
export function actsOnScreen(server: string, tool: string): boolean {
  return Object.hasOwn(LOOK_TOOLS, server) && !(LOOK_TOOLS[server as ScreenServer] as readonly string[]).includes(tool);
}

/** Claude's allow rules for one of those servers: all of it at Full access, else only the tools that look. */
export function claudeScreenRules(server: ScreenServer, full: boolean): string[] {
  return full ? [`mcp__${server}`] : LOOK_TOOLS[server].map((tool) => `mcp__${server}__${tool}`);
}
