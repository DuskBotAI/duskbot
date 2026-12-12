import { connectDesktop } from "../../src/lib/desktop-connection";

const params = new URLSearchParams(location.search);
const [width, height] = (params.get("frame") ?? "390x244").split("x").map(Number);
const scale = Number(params.get("scale") ?? "1");

document.body.style.cssText = "margin:0;background:#111";
const frame = document.createElement("div");
frame.style.cssText = `position:absolute;left:20px;top:300px;width:${width}px;height:${height}px;overflow:hidden;background:#333;transform:scale(${scale});transform-origin:0 0`;
const screen = document.createElement("div");
screen.style.cssText = "position:absolute;inset:0";
frame.append(screen);
document.body.append(frame);

const status = { connected: false };
Object.assign(window, { tapFixture: status });
void connectDesktop(screen, "local/shared", {
  signal: new AbortController().signal,
  events: { connected: () => { status.connected = true; }, disconnected: () => { status.connected = false; } },
});
