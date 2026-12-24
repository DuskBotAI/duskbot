import { usePresence } from "../seams";
import { Avatar, cn } from "./ui";

type Peer = { id: string; name: string; color: string; avatarUrl?: string; bot?: boolean; guest?: boolean };

export function PeerStack({ peers, size = 24, max = 3, className }: { peers: Peer[]; size?: number; max?: number; className?: string }) {
  if (!peers.length) return null;
  const shown = peers.slice(0, max);
  const more = peers.length - shown.length;
  const names = peers.map((p) => (p.bot ? `${p.name} (bot)` : p.guest ? `${p.name} (guest)` : p.name)).join(", ");
  return (
    <span role="img" aria-label={`Here now: ${names}`} title={`Here now: ${names}`} className={cn("inline-flex items-center", className)}>
      {shown.map((p, i) => (
        <Avatar key={p.id} name={p.name} src={p.avatarUrl} size={size} ring={p.color} className={i ? "-ms-1.5" : ""} />
      ))}
      {more > 0 && <span className="-ms-1.5 inline-flex items-center justify-center rounded-full bg-control text-[11px] font-medium text-ink-secondary" style={{ width: size, height: size, boxShadow: "0 0 0 2px var(--color-app)" }}>+{more}</span>}
    </span>
  );
}

export function Presence({ id, size, className }: { id: string; size?: number; className?: string }) {
  const peers = usePresence(id).filter((p) => !p.self);
  return <PeerStack peers={peers} size={size} className={className} />;
}
