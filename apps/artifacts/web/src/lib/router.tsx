import { useEffect, useState } from "react";

export type Page =
  | { name: "list" }
  | { name: "artifact"; id: string }
  | { name: "bare"; id: string }
  | { name: "auth"; reason: string | null; next: string }
  | { name: "missing" };

export function parse(pathname: string, search = ""): Page {
  if (pathname === "/" || pathname === "") return { name: "list" };
  const art = /^\/(a|p)\/(a[a-z0-9]{21})\/?$/.exec(pathname);
  if (art) return art[1] === "a" ? { name: "artifact", id: art[2] } : { name: "bare", id: art[2] };
  if (pathname.startsWith("/auth/")) {
    const query = new URLSearchParams(search), next = query.get("next") ?? "/";
    // only the list or one artifact, the same paths the server accepts as next
    return { name: "auth", reason: query.get("reason"), next: /^\/[ap]\/a[a-z0-9]{21}$/.test(next) ? next : "/" };
  }
  return { name: "missing" };
}

const listeners = new Set<() => void>();

export function navigate(to: string, replace = false) {
  const keep = import.meta.env.DEV ? location.search : "";
  const target = keep && !to.includes("?") ? `${to}${keep}` : to;
  if (replace) history.replaceState(null, "", target);
  else history.pushState(null, "", target);
  for (const fn of listeners) fn();
}

export function usePage(): Page {
  const read = () => parse(location.pathname, location.search);
  const [page, setPage] = useState(read);
  useEffect(() => {
    const update = () => setPage(read());
    listeners.add(update);
    addEventListener("popstate", update);
    return () => { listeners.delete(update); removeEventListener("popstate", update); };
  }, []);
  return page;
}

export function signInUrl(next = location.pathname) {
  return `/auth/sign-in?next=${encodeURIComponent(next)}`;
}

/** dusk bot shows the account this browser is signed in with and offers to sign out of it, then comes back to `next` */
export function switchAccountUrl(next = location.pathname) {
  return `${signInUrl(next)}&switch=1`;
}
