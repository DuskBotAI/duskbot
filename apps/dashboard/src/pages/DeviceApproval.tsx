import { useEffect, useState } from "react";
import { Monitor } from "@/icons";
import { useCloud } from "../data/cloud";
import { useSession } from "../data/session";
import { api, ApiError } from "../lib/api";
import { navigate, useLocation } from "../lib/router";
import { PRELAUNCH } from "../lib/prelaunch";
import { Button, ButtonLink, Card } from "../ui/kit";
import { Mascot } from "../ui/Mascot";
import { SkyEmpty } from "../ui/Sky";
import { FROM_APP_KEY } from "../lib/from-app";
import { setFlowNote } from "../lib/flow-note";

/** the app's sign-in from linking its own server (electron/vps-link-main) */
export const SERVER_LINK_SOURCE = "server_link";

type Device = { created?: true; device: { name: string; platform: string }; userCode: string; expiresAt: number; intent?: { kind: string; source?: string }; next?: string; hop?: true; scope?: "admin"; network?: "other" | "unknown"; reauth?: true };
/** what the page goes on to once the app took the sign-in through its own listener and sent the browser back here */
const HOP_KEY = "dusk.desktopHop";
type HopNote = { code: string; device: Device["device"]; created?: true; next?: string };
/** a phone or tablet opened the link: 127.0.0.1 there is not the computer the app runs on. iPadOS Safari says Macintosh */
const onPhone = () => /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const ownPath = (next?: string) => Boolean(next && next !== "/" && next.startsWith("/") && !next.startsWith("//"));

/** the app's own link: it brings dusk bot forward (the app already signed itself in, so coming back is optional) */
export const APP_LINK = "duskbot://open";
/** tries the app's link once; a browser without the app installed simply stays here */
/** opens the app straight away, with no click: a top-level navigation to its link, which browsers hand to the app and
 *  leave this page as it was (a hidden frame, the old way, is blocked for app links in Chrome and ignored by Safari).
 *  the page's own button stays as the way back when the browser asks first or the app is not there */
export function tryAppLink(link: string) { try { window.location.assign(link); } catch {} }

/** the desktop app's browser sign-in lands here: show which device asks, then approve or deny */
export function DeviceApprovalPage() {
  const { query } = useLocation();
  const { account, setAccount, toast } = useSession();
  const cloud = useCloud();
  const code = query.get("code") ?? "";
  const [found, setFound] = useState<Device | null>(null);
  const [state, setState] = useState<"loading" | "hopping" | "ask" | "approved" | "denied" | "missing">("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");

  /** the app is signed in: the account's next step (the plan checkout or billing, a new account's first steps) or "you're signed in" */
  const signedIn = async (d: { created?: true; next?: string }) => {
    if (ownPath(d.next)) {
      try { sessionStorage.setItem(FROM_APP_KEY, "1"); } catch {}
      // the app's own first run is this account's first run: the plans come next, not a second one here
      if (cloud.account && !cloud.account.profile.onboarded) await cloud.finishOnboarding().catch(() => {});
      navigate(d.next!, { replace: true }); return;
    }
    // a new account goes on with the usual first steps (name, plan) minus getting the app, which they are in; anyone else
    // gets a clear "you're signed in" with the way back to the app instead of the dashboard, which they did not come for
    if (d.created && !PRELAUNCH) { try { sessionStorage.setItem(FROM_APP_KEY, "1"); } catch {} navigate("/", { replace: true }); return; }
    setState("approved");
  };

  useEffect(() => {
    if (!code) { setState("missing"); return; }
    if (query.get("signed") === "1") {
      let note: HopNote | null = null;
      try { note = JSON.parse(sessionStorage.getItem(HOP_KEY) ?? "null") as HopNote | null; sessionStorage.removeItem(HOP_KEY); } catch {}
      const mine = note?.code === code ? note : null;
      setFound({ device: mine?.device ?? { name: "dusk bot", platform: "" }, userCode: code, expiresAt: 0 });
      void signedIn(mine ?? {});
      return;
    }
    api.deviceLookup(code).then(async (d) => {
      setFound(d);
      if (!d.hop) { setState("ask"); return; }
      const skipped = query.get("hop") === "failed" ? "failed" : onPhone() ? "mobile" : null;
      if (skipped) { void api.deviceHopSkipped(code, skipped).catch(() => {}); setState("ask"); return; }
      setState("hopping");
      try {
        const { url } = await api.deviceHop(code);
        const note: HopNote = { code, device: d.device, ...(d.created ? { created: d.created } : {}), ...(d.next ? { next: d.next } : {}) };
        try { sessionStorage.setItem(HOP_KEY, JSON.stringify(note)); } catch {}
        // a top-level navigation: browsers do not let a page fetch 127.0.0.1 without asking, and the app answers with a redirect back here
        window.location.assign(url);
      } catch { setState("ask"); }
    }, (e) => { setState("missing"); setError(e instanceof ApiError && e.status !== 404 ? e.message : null); });
  }, [code]);

  // the app asked from its own server's setup: the server is being linked, so the sidebar says that rather than "no workspace"
  const linking = found?.intent?.source === SERVER_LINK_SOURCE;
  useEffect(() => {
    if (!linking) return;
    setFlowNote({ title: "linking your server…", sub: "it shows here once it's linked" });
    return () => setFlowNote(null);
  }, [linking]);

  const admin = found?.scope === "admin";
  const answer = async (yes: boolean) => {
    if (!found) return;
    setBusy(true); setError(null);
    try {
      if (yes && admin) { await api.deviceApproveAdmin(found.userCode, typed); setState("approved"); }
      else if (yes) { await api.deviceApprove(found.userCode); toast(`${found.device.name} is signed in`); await signedIn(found); }
      else { await api.deviceDeny(found.userCode); setState("denied"); }
    } catch (e) {
      // the ten minutes ran out while the page was open
      if (e instanceof ApiError && e.code === "reauth_required") setFound({ ...found, reauth: true });
      setError((e as Error).message);
    } finally { setBusy(false); }
  };

  // the sign-in form shows on this same address, so signing in comes straight back here
  const signInAgain = async () => {
    setBusy(true); setError(null);
    try { await api.signOut(); setAccount(null); } catch (e) { setError((e as Error).message); setBusy(false); }
  };

  if (state === "missing") {
    return <SkyEmpty title="that sign-in link has expired" action={<ButtonLink to="/" variant="primary">go home</ButtonLink>}>{error ?? "codes last 10 minutes. start the sign-in again from the app and it opens a fresh one."}</SkyEmpty>;
  }
  return (
    <div className="mx-auto max-w-[460px] pt-10 max-sm:pt-4">
      <div className="flex justify-center"><span className="peek inline-flex"><Mascot color="blue" size={64} state={state === "approved" ? "happy" : "curious"} track /></span></div>
      <Card className="enter relative -mt-4">
        {state === "loading" || !found ? (
          <p className="text-14 text-ink-3" aria-busy="true">looking up the device</p>
        ) : state === "hopping" ? (
          <p className="text-14 text-ink-3" aria-busy="true">signing in {found.device.name}</p>
        ) : state === "approved" && admin ? (
          <>
            <h1 className="text-20 font-medium text-ink">admin access is on</h1>
            <p className="mt-1.5 text-14 leading-[1.55] text-ink-3">{found.device.name} has it for 30 days. go back to your terminal, or close this tab. to end it sooner, sign the tool out, or sign out everywhere on your account page.</p>
          </>
        ) : state === "approved" ? (
          <>
            <h1 className="text-20 font-medium text-ink">you're signed in</h1>
            <p className="mt-1.5 text-14 leading-[1.55] text-ink-3">{found.device.name} signs itself in, there's nothing else to do here. open dusk bot when you like, or close this tab.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <a href={APP_LINK} data-back-to-app="" className="press hover-btn inline-flex h-10 items-center rounded-full bg-ink px-4.5 text-14 font-medium text-bg">open dusk bot</a>
            </div>
          </>
        ) : state === "denied" ? (
          <>
            <h1 className="text-20 font-medium text-ink">sign-in denied</h1>
            <p className="mt-1.5 text-14 leading-[1.55] text-ink-3">{found.device.name} {admin ? "got no admin access" : "was not signed in"}. if that was not you, nothing else is needed.</p>
          </>
        ) : (
          <>
            <h1 className="text-20 font-medium text-ink">{admin ? "give this tool admin access?" : "sign in the app on this device?"}</h1>
            <div className="mt-4 flex items-center gap-3 rounded-[16px] bg-btn px-4 py-3">
              <Monitor size={18} strokeWidth={1.5} className="shrink-0 text-ink-2" aria-hidden />
              <div className="min-w-0">
                <div className="truncate text-14 text-ink">{found.device.name}</div>
                <div className="truncate text-13 text-ink-3">{found.device.platform}{!admin && <> · code <span className="num">{found.userCode}</span></>}</div>
              </div>
            </div>
            {admin ? (
              <p className="mt-3 text-13 leading-[1.5] text-ink-3">for 30 days it can read everyone's data and change plans, money and clouds as <span className="text-ink-2">{account?.email}</span>. only go on if you started this yourself just now.</p>
            ) : (
              <p className="mt-3 text-13 leading-[1.5] text-ink-3">it signs in as <span className="text-ink-2">{account?.email}</span>. only approve if you started this from the app just now and the code matches.</p>
            )}
            {found.network && <p role="alert" data-network-warning="" className="mt-3 text-13 text-bad">{found.network === "other" ? "this was asked for from a different network than yours. deny it unless you started it on another machine." : "we can't tell if this was asked for from your network. deny it unless you started it yourself."}</p>}
            {admin && !found.reauth && (
              <div className="mt-4">
                <label htmlFor="approval-code" className="mb-1.5 block text-13 text-ink-2">the approval code in your terminal</label>
                <input id="approval-code" className="field num" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={12} value={typed} onChange={(e) => { setTyped(e.target.value); setError(null); }} />
              </div>
            )}
            {admin && found.reauth && <p className="mt-3 text-13 leading-[1.5] text-ink-2">sign in here again first. admin access needs a sign-in from the last 10 minutes.</p>}
            {error && <p role="alert" className="mt-3 text-13 text-bad">{error}</p>}
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {admin && found.reauth ? <Button variant="primary" onClick={() => void signInAgain()} disabled={busy}>{busy ? "signing out" : "sign in again"}</Button>
                : <Button variant="primary" onClick={() => void answer(true)} disabled={busy || (admin && typed.replace(/[\s-]/g, "").length < 6)}>{busy ? "approving" : "approve"}</Button>}
              <button type="button" data-deny="" onClick={() => void answer(false)} disabled={busy}
                className="rounded-[6px] text-13 text-ink-3 underline-offset-2 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50">that wasn't me, deny</button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
