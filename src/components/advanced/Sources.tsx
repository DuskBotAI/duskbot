import { useState } from "react";
import { ExternalLink, Globe } from "../../icons";
import { siteIconUrl } from "@/lib/site-icon";
import type { WebSource } from "@/lib/tool-call-view";
import { faviconHost } from "../ChatLinks";
import "./advanced.css";

/** A site's own icon (asked of the site by the app's server, never an icon service), a globe when it has none. */
export function SiteIcon({ url, size = 14 }: { url: string; size?: number }) {
  const icon = siteIconUrl(faviconHost(url));
  const [failed, setFailed] = useState(false);
  return (
    <span className="adv-site-icon" style={{ width: size, height: size }} aria-hidden="true">
      {icon && !failed ? <img src={icon} alt="" width={size} height={size} draggable={false} onError={() => setFailed(true)} /> : <Globe size={size} />}
    </span>
  );
}

/** Up to three site icons overlapping: the pages a search found, at a glance. */
export function SiteStack({ sources }: { sources: readonly WebSource[] }) {
  return (
    <span className="adv-site-stack" aria-hidden="true">
      {sources.slice(0, 3).map((source) => <SiteIcon key={source.url} url={source.url} />)}
    </span>
  );
}

/** Each page as one line: its icon, its title, its site; opens in the browser. */
export function SourceList({ sources }: { sources: readonly WebSource[] }) {
  return (
    <ul className="adv-sources">
      {sources.map((source) => (
        <li key={source.url}>
          <a href={source.url} target="_blank" rel="noreferrer noopener" className="adv-source" title={source.url}>
            <SiteIcon url={source.url} />
            <span dir="auto" className="adv-source-title">{source.title ?? source.host}</span>
            <span className="adv-source-host">{source.host}</span>
            <ExternalLink size={12} aria-hidden="true" className="adv-source-open" />
          </a>
        </li>
      ))}
    </ul>
  );
}
