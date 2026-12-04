import { useState, type ReactNode } from "react";
import { LinkHoverCard } from "./LinkHoverCard";
import { Icon } from "./Icon";
import { appLogo } from "./connect-apps/logos";
import { linkBrand, PLATED_LOGOS } from "@/lib/link-brand";
import { usePageOpener, withPageOpen } from "@/lib/page-open";
import { siteIconUrl } from "@/lib/site-icon";

export { isUseMyComputerUrl } from "../../shared/use-my-computer";
/** A published page's link in a message opens like its card's Open. */
export { usePageOpener, withPageOpen } from "@/lib/page-open";

export const GITHUB_REF_CLASS =
  "inline-flex items-baseline gap-1 whitespace-nowrap rounded-full bg-inset px-1.5 align-baseline font-mono text-[0.88em] text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus [unicode-bidi:isolate]";

/** A Use my Mac link in an older bot message, as plain text. */
export function UseMyComputerLink({ children }: { children?: ReactNode }) {
  return <span className="break-words">{children}</span>;
}

/** A public site's host, the only kind whose mark is worth asking for: never a bare name, an address or a local one. */
export function faviconHost(href: string): string | null {
  let host: string;
  try {
    host = new URL(href).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":")) return null;
  return /\.(local|localhost|internal|lan|home|corp|test|example|invalid)$/.test(host) ? null : host;
}

export function LinkWithFavicon({ href, children }: { href: string; children?: ReactNode }) {
  const icon = siteIconUrl(faviconHost(href));
  const brand = linkBrand(href);
  const logo = brand ? appLogo(brand) : undefined;
  const [failed, setFailed] = useState(false);
  return (
    <span className="chat-link-lead">
      <span aria-hidden="true" data-copy-skip="" className="chat-link-favicon" data-brand={logo ? brand! : undefined} data-plated={logo && PLATED_LOGOS.has(brand!) ? "" : undefined}>
        {logo
          ? <img src={logo.src} alt="" width={18} height={18} draggable={false} />
          : icon && !failed
          ? <img src={icon} alt="" width={14} height={14} loading="lazy" draggable={false} onError={() => setFailed(true)} />
          : <Icon name="globe" size={16} />}
      </span>
      <span className="chat-link-text">{children}</span>
    </span>
  );
}

/** A web address in a person's own message: the site's mark before it and the hover card, its words as typed. */
export function WebLink({ href, children }: { href: string; children?: ReactNode }) {
  const openPage = usePageOpener();
  return (
    <LinkHoverCard href={href}>
      {(anchor) => (
        <a {...withPageOpen(href, openPage, anchor)} href={href} target="_blank" rel="noreferrer" dir="ltr" className="link-pill">
          <LinkWithFavicon href={href}>{children}</LinkWithFavicon>
        </a>
      )}
    </LinkHoverCard>
  );
}
