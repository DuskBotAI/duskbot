// Hook-by-call-order harness: component state survives between renders, effects never run, and handlers are read off
// the element tree.
import { Children, createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bot } from "@/state/store";

const fixture = vi.hoisted(() => ({
  values: [] as unknown[],
  index: 0,
  own: 0,
  onCall: null as string | null,
  dictation: { available: true } as Record<string, unknown>,
  config: { tts: { configured: false } } as Record<string, unknown> | null,
  bots: [] as unknown[],
  dispatch: vi.fn(),
  startCall: vi.fn(),
  endCall: vi.fn(),
  track: vi.fn(),
  dialog: null as Record<string, unknown> | null,
  deviceVoice: false,
}));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = fixture.index++;
    if (!(index in fixture.values)) fixture.values[index] = typeof initial === "function" ? initial() : initial;
    return [fixture.values[index], (next: unknown) => {
      fixture.values[index] = typeof next === "function" ? next(fixture.values[index]) : next;
    }];
  },
  useEffect: () => {},
}));
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return { ...original, useStore: () => ({ state: { ...original.initialState, config: fixture.config, bots: fixture.bots, instances: [{ instanceId: "codex", driverKind: "codex" }, { instanceId: "claude-3f0c2b1e-9d1a-4c55-8a51-0a3a6f1e2b7c", driverKind: "claudeAgent" }] }, dispatch: fixture.dispatch }) };
});
vi.mock("./DesktopCapabilities", async (importOriginal) => ({
  ...await importOriginal<typeof import("./DesktopCapabilities")>(),
  useDesktopCapabilities: () => ({ capabilities: { host: { platform: "darwin" }, dictation: fixture.dictation }, ready: true }),
}));
vi.mock("@/lib/call", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/call")>(),
  startCall: fixture.startCall,
  endCall: fixture.endCall,
  useOnCall: () => fixture.onCall,
}));
vi.mock("@/lib/local-voice", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/local-voice")>();
  return { ...original, localSystemVoiceActive: (...args: Parameters<typeof original.localSystemVoiceActive>) => fixture.deviceVoice && original.localSystemVoiceActive(...args) };
});
vi.mock("@/lib/analytics", () => ({ track: fixture.track }));
// No exit animation, so the help card shows exactly while it is open.
vi.mock("./MenuMotion", async (importOriginal) => ({
  ...await importOriginal<typeof import("./MenuMotion")>(),
  useMenuMotion: (open: boolean) => ({ shown: open, closing: false, className: "", exitProps: {} }),
}));
vi.mock("./VoiceSetupDialog", () => ({
  VoiceSetupDialog: (props: Record<string, unknown>) => {
    fixture.dialog = props;
    return createElement("div", { "data-voice-setup-stub": (props.bot as Bot).id });
  },
}));

await (await import("./lazy-screens")).VoiceSetupDialog.preload();
const { CallButton, CallTargetButton } = await import("./CallView");
const { configureLiveMedia, liveMedia, resetLiveMedia } = await import("@/lib/live-call-media");
const { registerPhoneVoice } = await import("@/lib/voice-input/device");

const pepper: Bot = {
  id: "pepper", threadId: "t", name: "Pepper", title: "", description: "", color: "green",
  notifications: true, unread: false, messages: [],
  modelSelection: { instanceId: "codex", model: "m" },
};
const basil: Bot = { ...pepper, id: "basil", threadId: "t2", name: "Basil", voice: "voice-1" };

type Props = Parameters<typeof CallTargetButton>[0];
type Node = ReactElement<Record<string, unknown> & { children?: ReactNode }>;
function nodes(value: ReactNode): Node[] {
  return Children.toArray(value).flatMap((child) => {
    if (!isValidElement(child)) return [];
    const node = child as Node;
    return [node, ...nodes(node.props.children)];
  });
}

function render(props?: Props) {
  fixture.values.length = Math.min(fixture.values.length, fixture.own);
  fixture.dialog = null;
  let tree: ReactNode = null;
  function Capture() {
    fixture.index = 0;
    const element = CallButton({ bot: pepper, placement: "composer" }) as ReactElement<Props>;
    tree = CallTargetButton(props ?? element.props);
    fixture.own = fixture.index;
    return tree;
  }
  const html = renderToStaticMarkup(createElement(Capture));
  return { html, nodes: nodes(tree) };
}
const find = (rendered: { nodes: Node[] }, attribute: string) =>
  rendered.nodes.find((node) => node.props[attribute] !== undefined)!;
const click = (node: Node) => (node.props.onClick as () => void)();

function openVoiceSetup(props?: Props) {
  click(find(render(props), "data-call-button"));
  const help = render(props);
  expect(help.html).toContain("Call unavailable");
  click(find(help, "data-voice-setup-open"));
  return render(props);
}

beforeEach(() => {
  fixture.values = [];
  fixture.own = 0;
  fixture.onCall = null;
  fixture.dictation = { available: true };
  fixture.config = { tts: { configured: false } };
  fixture.bots = [pepper, basil];
  fixture.deviceVoice = false;
  fixture.dispatch.mockClear();
  fixture.startCall.mockClear();
  fixture.endCall.mockClear();
  fixture.track.mockClear();
  vi.stubGlobal("window", { duskDesktop: { speechStart: () => {} } });
});
afterEach(() => {
  registerPhoneVoice(null);
  resetLiveMedia();
  vi.unstubAllGlobals();
});

describe("setting up a voice from the call button", () => {
  it("offers Set up voice in the help, which opens the pop-up instead of the bot's settings", () => {
    const closed = render();
    expect(closed.html).not.toContain("Call unavailable");
    click(find(closed, "data-call-button"));

    const help = render();
    expect(help.html).toContain("Set up a voice in an agent profile to make calls");
    expect(help.html).toContain("Set up voice");
    expect(help.html).not.toContain("open agent settings");
    const setUp = find(help, "data-voice-setup-open");
    expect(setUp.props["aria-haspopup"]).toBe("dialog");
    expect(String(setUp.props.className).split(" ")).toEqual(expect.arrayContaining(["bg-accent", "text-accent-ink"]));
    expect(help.html).not.toContain("data-voice-setup-stub");
    click(setUp);
    expect(fixture.dispatch).not.toHaveBeenCalled();

    const opened = render();
    expect(opened.html).not.toContain("Call unavailable");
    expect(opened.html).toContain('data-voice-setup-stub="pepper"');
    expect(fixture.dialog).toMatchObject({ bot: pepper, callName: "Pepper", ready: false });
    expect(fixture.dialog!.returnFocusRef).toBe(find(opened, "data-call-button").props.ref);
    expect(fixture.startCall).not.toHaveBeenCalled();
    expect(fixture.dispatch).not.toHaveBeenCalled();
  });

  it("starts the call at once when a provider was picked without its key: the computer's own voice stands in", () => {
    fixture.config = { tts: { configured: false, ready: false, provider: "elevenlabs", standIn: "system" } };
    const button = render();
    expect(find(button, "data-call-button").props["aria-label"]).toBe("Call Pepper");
    click(find(button, "data-call-button"));
    expect(render().html).not.toContain("Call unavailable");
    expect(fixture.startCall).toHaveBeenCalledWith("pepper");
  });

  it("says plainly what a dusk cloud with no voice of its own can do", () => {
    fixture.config = { cloudHome: true, tts: { configured: false, ready: false } };
    click(find(render(), "data-call-button"));
    const help = render();
    expect(help.html).toContain("Your dusk cloud has no voice of its own. Call from the dusk bot app on a Mac or PC, or add a voice service like ElevenLabs.");
    expect(help.html).toContain("Set up voice");
    expect(fixture.startCall).not.toHaveBeenCalled();
  });

  it("closes the pop-up and leaves the call button as it was", () => {
    openVoiceSetup();
    (fixture.dialog!.onClose as () => void)();
    const after = render();
    expect(after.html).not.toContain("data-voice-setup-stub");
    expect(after.html).not.toContain("Call unavailable");
    expect(fixture.dispatch).not.toHaveBeenCalled();
  });

  it("tells the pop-up when a voice is ready, and starts the call the way the button does", () => {
    openVoiceSetup();
    expect(fixture.dialog!.ready).toBe(false);
    fixture.config = { tts: { configured: true, ready: true } };
    const ready = render();
    expect(ready.html).toContain('data-voice-setup-stub="pepper"');
    expect(fixture.dialog!.ready).toBe(true);

    (fixture.dialog!.onStartCall as () => void)();
    expect(fixture.track).toHaveBeenCalledWith("call_started", { driver: "codex", mode: "turns" });
    expect(fixture.startCall).toHaveBeenCalledWith("pepper");
    expect(render().html).not.toContain("data-voice-setup-stub");
  });

  it("opens the remote agent settings instead on a desktop paired to another computer", () => {
    vi.stubGlobal("window", { duskDesktop: { speechStart: () => {}, remoteClient: { active: true } } });
    fixture.config = { tts: { configured: true, ready: false } };
    click(find(render(), "data-call-button"));
    const help = render();
    expect(help.html).toContain("Set up voice");
    const setUp = find(help, "data-voice-setup-open");
    expect(setUp.props["aria-haspopup"]).toBeUndefined();
    click(setUp);
    expect(fixture.dispatch.mock.calls).toEqual([[{ type: "toggleSettings", open: true, section: "voice" }]]);
    const after = render();
    expect(after.html).not.toContain("data-voice-setup-stub");
    expect(after.html).not.toContain("Call unavailable");
    expect(fixture.dialog).toBeNull();
    expect(fixture.startCall).not.toHaveBeenCalled();
  });

  it("opens the member's chat first from a room on a paired desktop", () => {
    vi.stubGlobal("window", { duskDesktop: { speechStart: () => {}, remoteClient: { active: true } } });
    fixture.config = { tts: { configured: true, ready: true } };
    const room: Props = {
      targetId: "room-1",
      targetName: "Standup",
      voices: ["voice-1", undefined],
      setupBotId: "pepper",
      requireExplicitVoices: true,
      onStart: () => {},
    };
    click(find(render(room), "data-call-button"));
    click(find(render(room), "data-voice-setup-open"));
    expect(fixture.dispatch.mock.calls).toEqual([
      [{ type: "select", id: "pepper" }],
      [{ type: "toggleSettings", open: true, section: "voice" }],
    ]);
    expect(render(room).html).not.toContain("data-voice-setup-stub");
  });

  it("opens the member's chat as its row does with threads hidden: at its main thread", () => {
    vi.stubGlobal("window", { duskDesktop: { speechStart: () => {}, remoteClient: { active: true } } });
    fixture.config = { tts: { configured: true, ready: true } };
    fixture.bots = [{ ...pepper, mainThreadId: "main", tasks: [{ threadId: "t", title: "Report", createdAt: 1 }, { threadId: "main", title: "Chat", createdAt: 2 }] }, basil];
    const room: Props = {
      targetId: "room-1",
      targetName: "Standup",
      voices: ["voice-1", undefined],
      setupBotId: "pepper",
      requireExplicitVoices: true,
      onStart: () => {},
    };
    click(find(render(room), "data-call-button"));
    click(find(render(room), "data-voice-setup-open"));
    expect(fixture.dispatch.mock.calls).toEqual([
      [{ type: "switchTask", botId: "pepper", threadId: "main" }],
      [{ type: "toggleSettings", open: true, section: "voice" }],
    ]);
  });

  it("starts the Live call, not voice set-up, where the device can't take turns", () => {
    fixture.dictation = { available: false, reasonCode: "remote-server" };
    const getUserMedia = vi.fn(() => new Promise<MediaStream>(() => {}));
    configureLiveMedia({ getUserMedia });
    click(find(render(), "data-call-button"));
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(liveMedia()).toMatchObject({ phase: "starting", botId: "pepper", threadId: "t" });
    expect(fixture.track).toHaveBeenCalledWith("call_started", { driver: "codex", mode: "live" });
    const after = render();
    expect(after.html).not.toContain("Set up voice");
    expect(after.html).not.toContain("Call unavailable");
    expect(after.html).not.toContain("Choose This computer");
    expect(fixture.dialog).toBeNull();
  });

  it("calls a dusk cloud with no voice at once from the phone app: the phone's own voice speaks and its recognizer hears", () => {
    fixture.deviceVoice = true;
    fixture.config = { cloudHome: true, tts: { configured: false, ready: false } };
    const bridge = { speechStart: async () => {}, speechStop: async () => {}, onSpeechTranscript: () => () => {}, onSpeechEnd: () => () => {} };
    vi.stubGlobal("window", {});
    registerPhoneVoice({ os: "ios", speech: bridge, voice: { speak: async () => "done", stop: () => {} }, secrets: { get: async () => null, set: async () => {}, remove: async () => {} } });
    const button = render();
    expect(find(button, "data-call-button").props["aria-label"]).toBe("Call Pepper");
    click(find(button, "data-call-button"));
    expect(render().html).not.toContain("Set up voice");
    expect(fixture.startCall).toHaveBeenCalledWith("pepper");
  });

  it("still offers Set up voice in a phone app build without its own voice", () => {
    fixture.deviceVoice = true;
    fixture.config = { cloudHome: true, tts: { configured: false, ready: false } };
    const bridge = { speechStart: async () => {}, speechStop: async () => {}, onSpeechTranscript: () => () => {}, onSpeechEnd: () => () => {} };
    vi.stubGlobal("window", { speechSynthesis: { getVoices: () => [] }, SpeechSynthesisUtterance: class {} });
    registerPhoneVoice({ os: "ios", speech: bridge, secrets: { get: async () => null, set: async () => {}, remove: async () => {} } });
    click(find(render(), "data-call-button"));
    expect(render().html).toContain("Set up voice");
    expect(fixture.startCall).not.toHaveBeenCalled();
  });

  it("calls a dusk cloud with no voice at once from a browser that can hear and speak", () => {
    fixture.deviceVoice = true;
    fixture.config = { cloudHome: true, tts: { configured: false, ready: false } };
    const speak = vi.fn();
    vi.stubGlobal("window", {
      webkitSpeechRecognition: class {},
      speechSynthesis: { getVoices: () => [{ name: "Samantha", lang: "en-US" }], speak, speaking: false, pending: false },
      SpeechSynthesisUtterance: class { volume = 1; constructor(public text: string) {} },
    });
    const button = render();
    expect(find(button, "data-call-button").props["aria-label"]).toBe("Call Pepper");
    click(find(button, "data-call-button"));
    expect(fixture.startCall).toHaveBeenCalledWith("pepper");
    // the tap that starts the call lets Safari speak later
    expect(speak).toHaveBeenCalledWith(expect.objectContaining({ volume: 0 }));
  });
});
