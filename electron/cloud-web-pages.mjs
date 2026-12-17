/** The Admin's own website pages this app opens or is sent: each only on that Admin's origin, with nothing added. */
/** The service's page for approving this app's sign-in: on its own origin, at /cloud/desktop under the page's base (a
 *  service that shares its origin with the site serves the page at /dashboard), for exactly this code. */
export function desktopApprovalLink(value, origin, userCode) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.origin === origin && /^(?:\/[a-z0-9-]+)?\/cloud\/desktop$/.test(url.pathname) && url.search === `?code=${userCode}` && !url.hash && !url.username && !url.password;
  } catch { return false; }
}
const HANDOFF_PATHS = Object.freeze(["/handoff", "/dashboard/handoff"]);
/** Only this Admin's own handoff page with a one-time token in the fragment: no query, no credentials, nothing else. */
export function handoffDestination(value, origin) {
  if (typeof value !== "string" || value.length > 512) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.origin !== origin || url.username || url.password || url.search || !HANDOFF_PATHS.includes(url.pathname)
    || !/^#t=[A-Za-z0-9_-]{43}$/.test(url.hash) || value !== `${origin}${url.pathname}${url.hash}`) return null;
  return value;
}
/** the session's handoff page (no token yet): this Admin's own /handoff or /dashboard/handoff, nothing else */
export function handoffPage(value, origin) {
  if (typeof value !== "string" || value.length > 256) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  return url.origin === origin && !url.username && !url.password && !url.search && !url.hash && HANDOFF_PATHS.includes(url.pathname) && value === `${origin}${url.pathname}` ? value : null;
}
