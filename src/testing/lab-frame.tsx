// The desktop window around a lab variant: the sidebar of bots on the left and the main column, so each direction is
// judged at its real size beside its real neighbours. ?theme=dark switches skins.
import type { ReactNode } from "react";
import { MausAvatar } from "../components/Avatar";
import { applySkin, THEME_SKINS } from "../lib/skins";
import { BOTS } from "./shop-lab-data";
import "./lab-frame.css";

applySkin(new URLSearchParams(location.search).get("theme") === "dark" ? THEME_SKINS.dark : THEME_SKINS.light);

export function LabFrame({ place, botId, children }: { place: "routines" | "files"; botId?: string; children: ReactNode }) {
  return (
    <div className="lab-window">
      <aside className="lab-sidebar" aria-label="Sidebar">
        <div className="lab-sidebar-top" />
        <nav className="lab-sidebar-places">
          <a className="lab-place" data-on={place === "routines" ? "" : undefined} href="./routines-lab.html">Routines</a>
          <a className="lab-place" data-on={place === "files" ? "" : undefined} href="./files-lab.html">Files</a>
        </nav>
        <p className="lab-sidebar-label">Bots</p>
        {BOTS.map((bot) => (
          <div key={bot.id} className="lab-bot-row" data-on={bot.id === botId ? "" : undefined}>
            <MausAvatar color={bot.color} bodyId={bot.body} size={20} animated={false} trackPointer={false} />
            <span>{bot.name}</span>
          </div>
        ))}
      </aside>
      <main className="lab-main">{children}</main>
    </div>
  );
}
