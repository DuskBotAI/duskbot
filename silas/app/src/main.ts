import "./app.css";
import { mount } from "svelte";
import { theme } from "./lib/theme.svelte";

theme.init();

async function start() {
  if (__SILAS_MOCK__) await import("./mock/ipc");
  const { default: App } = await import("./App.svelte");
  mount(App, { target: document.getElementById("app")! });
}

void start();
