import { useEffect, useReducer, useState } from "react";
import { CloudOff, Loader2 } from "../icons";
import { cloudAsleep, cloudSendSlow, cloudSendWaiting, cloudWakeSlow, cloudWaking, onCloudPower, onCloudWaking } from "@/lib/cloud-power";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { waitsForNetwork } from "@/state/network-wait";
import type { Message } from "@/state/store";
import { TOP_BAR_PILL, TopBarNotice } from "./TopBarNotice";

/** A live stream down for less than this, or a device offline for less than this, says nothing anywhere. */
export const RECONNECTING_AFTER_MS = 4_000;
/** A wake the home answers within this says nothing: a cloud that agreed to sleep and never did answers at once. */
export const WAKING_SHOWN_AFTER_MS = 1_200;

export type ConnectionState = "online" | "waking" | "reconnecting" | "offline";

function useLate(on: boolean, ms: number): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    setLate(false);
    if (!on) return;
    const timer = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return on && late;
}

function useNetwork(): boolean {
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine !== false);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

/** The one reading of the connection that the top bar and the place button both say, each past its grace. A Cloud asleep
 * on its own (to save cost) reads online: the person's next action wakes it. */
export function useConnectionState({ connected, hydrated }: { connected: boolean; hydrated: boolean }): ConnectionState {
  const [asleep, setAsleep] = useState(cloudAsleep);
  const [waking, setWaking] = useState(cloudWaking);
  useEffect(() => onCloudPower(setAsleep), []);
  useEffect(() => onCloudWaking(setWaking), []);
  const network = useNetwork();
  const wakingShown = useLate(waking, WAKING_SHOWN_AFTER_MS);
  const down = hydrated && !connected;
  // navigator.onLine is wrong behind some VPNs and network setups: a live stream proves the connection. A wake that ends
  // gives the stream a fresh grace to open again.
  const lost = useLate(!waking && (down || (!network && !connected)), RECONNECTING_AFTER_MS);
  if (waking) return wakingShown ? "waking" : "online";
  if (asleep || !lost) return "online";
  return network ? "reconnecting" : "offline";
}

const chatSaysWait = new Set<symbol>();
const chatSaysWaitListeners = new Set<() => void>();
let waitSaidBy = 0;

/** A message on its way says nothing under its bubble while the bot row or the top bar says why it waits. */
function useWaitSaid(saying: boolean): void {
  useEffect(() => {
    if (!saying) return;
    if (waitSaidBy++ === 0) document.documentElement.setAttribute("data-wait-said", "");
    return () => { if (--waitSaidBy === 0) document.documentElement.removeAttribute("data-wait-said"); };
  }, [saying]);
}

/** The chat on screen says the wait in its bot row (a send waiting for its Cloud or the network), so the top bar stays
 * quiet: one place says it. */
export function useChatSaysWait(saying: boolean): void {
  useWaitSaid(saying);
  useEffect(() => {
    if (!saying) return;
    const claim = Symbol("chat-says-wait");
    chatSaysWait.add(claim);
    for (const listener of chatSaysWaitListeners) listener();
    return () => {
      chatSaysWait.delete(claim);
      for (const listener of chatSaysWaitListeners) listener();
    };
  }, [saying]);
}

/** What the bot row says while the person's last message waits for its Cloud to wake, or null when it doesn't. */
export function useBotRowWait(messages: readonly Pick<Message, "id" | "role">[], networkWait: boolean): string | null {
  const send = useCloudSendWait();
  const waiting = !networkWait && waitsForNetwork(messages, send !== null);
  useChatSaysWait(networkWait || waiting);
  return waiting ? t(send === "slow" ? "cloudAsleep.wakingSlow" : "cloudAsleep.wakingUp") : null;
}

function useChatSayingWait(): boolean {
  const [, changed] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    chatSaysWaitListeners.add(changed);
    return () => { chatSaysWaitListeners.delete(changed); };
  }, []);
  return chatSaysWait.size > 0;
}

/** A send of the person's waits for its Cloud to wake: whether it has waited long, or null while none waits. */
export function useCloudSendWait(): "waking" | "slow" | null {
  const [, changed] = useReducer((n: number) => n + 1, 0);
  useEffect(() => onCloudWaking(changed), []);
  return !cloudSendWaiting() ? null : cloudSendSlow() ? "slow" : "waking";
}

function useWakingWords(): string {
  const [, changed] = useReducer((n: number) => n + 1, 0);
  useEffect(() => onCloudWaking(changed), []);
  return t(cloudSendWaiting() ? (cloudSendSlow() ? "cloudAsleep.wakingSlow" : "cloudAsleep.wakingSend") : cloudWakeSlow() ? "cloudAsleep.wakingSlow" : "cloudAsleep.wakingUp");
}

/** The connection, said once in the top bar: a Cloud waking, the live stream lost, the device offline. Nothing for a
 * blip, nothing while the chat says it, and it never moves the page under it. */
export function LiveConnectionStrip({ connected, hydrated }: { connected: boolean; hydrated: boolean }) {
  const state = useConnectionState({ connected, hydrated });
  const chatSays = useChatSayingWait();
  const waking = useWakingWords();
  const shown = state === "online" || chatSays ? null : state;
  useWaitSaid(shown !== null);
  const words = shown === "waking" ? waking : shown ? t(shown === "offline" ? "liveConnection.offline" : "liveConnection.reconnecting") : "";
  const short = shown === "waking" ? t("liveConnection.wakingShort") : t(shown === "offline" ? "liveConnection.offlineShort" : "liveConnection.reconnectingShort");
  return <TopBarNotice long noticeKey={shown ? "connection" : null}>
    {shown && <div role="status" data-live-connection={shown} title={words} className={cn(TOP_BAR_PILL, "pr-3.5 font-normal text-ink-secondary")}>
      {shown === "offline"
        ? <CloudOff size={14} aria-hidden="true" className="shrink-0" />
        : <Loader2 size={14} aria-hidden="true" className="shrink-0 animate-spin text-ink-tertiary motion-reduce:animate-none" />}
      <span data-connection-words="short" className="min-w-0 truncate @min-[80rem]/topnotice:hidden">{short}</span>
      <span data-connection-words="full" className="hidden min-w-0 truncate @min-[80rem]/topnotice:inline">{words}</span>
    </div>}
  </TopBarNotice>;
}
