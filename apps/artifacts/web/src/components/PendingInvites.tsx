import { useEffect, useRef, useState } from "react";

import { api } from "../lib/client";
import type { ArtifactFormat, ArtifactKind, ArtifactListItem, PendingInvite } from "../lib/contract";
import { agoShort } from "../lib/format";
import { withoutInvite } from "../lib/invites";
import { toast } from "../lib/toast";
import { KindTile } from "../routes/List";
import { ROLE_OPTIONS } from "./ShareDialog";
import { Button, Spinner, cn } from "./ui";

const FADE_MS = 120;
const FOLD_MS = 150;
const STAGGER_MS = 30;

const FORMAT: Record<ArtifactKind, ArtifactFormat> = { doc: "pm", app: "html" };

const roleLabel = (role: PendingInvite["role"]) => ROLE_OPTIONS.find((o) => o.value === role)?.label ?? "Can view";

/** Invites that wait for this person's answer, as rows above the list. Nothing renders when there are none. */
export function PendingInvites({ onAccepted }: { onAccepted: (artifact: ArtifactListItem) => void }) {
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [leaving, setLeaving] = useState<Record<string, "fading" | "folding">>({});
  const [busy, setBusy] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    let live = true;
    api.pending().then((r) => { if (live) setInvites(r.invites); }).catch(() => {});
    return () => { live = false; timers.current.forEach(clearTimeout); };
  }, []);

  const later = (ms: number, fn: () => void) => { timers.current.push(setTimeout(fn, ms)); };
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const leave = (id: string, then?: () => void) => {
    const fade = reduced() ? 0 : FADE_MS;
    setLeaving((l) => ({ ...l, [id]: "fading" }));
    later(fade, () => {
      then?.();
      setLeaving((l) => ({ ...l, [id]: "folding" }));
      later(reduced() ? 0 : FOLD_MS, () => {
        setInvites((list) => withoutInvite(list, id));
        setLeaving(({ [id]: _gone, ...rest }) => rest);
      });
    });
  };

  const answer = async (invite: PendingInvite, accept: boolean) => {
    setBusy(`${invite.id}:${accept ? "accept" : "decline"}`);
    try {
      if (accept) {
        const { artifact } = await api.acceptInvite(invite.id);
        leave(invite.id, () => onAccepted(artifact));
      } else {
        await api.declineInvite(invite.id);
        leave(invite.id);
      }
    } catch {
      toast(accept ? `Couldn't accept “${invite.title}”. Try again.` : "Couldn't decline it. Try again.");
    } finally {
      setBusy(null);
    }
  };

  if (!invites.length) return null;
  const open = invites.some((i) => leaving[i.id] !== "folding");
  return (
    <section
      aria-labelledby="invites-heading"
      className={cn("grid transition-[grid-template-rows] duration-(--dur-quick) ease-(--ease-out-soft) motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
    >
      <div className="min-h-0 overflow-hidden">
        <h2 id="invites-heading" className="px-2.5 pb-1 pt-2 text-[12px] leading-4 text-ink/50 animate-fade-in">Invites</h2>
        <ul className="flex flex-col pb-3">
          {invites.map((invite, i) => {
            const state = leaving[invite.id];
            const pending = busy?.startsWith(`${invite.id}:`) ?? false;
            return (
              <li
                key={invite.id}
                data-invite={invite.id}
                className={cn(
                  "grid ease-(--ease-out-soft)",
                  state === "folding" ? "grid-rows-[0fr] opacity-0 transition-[grid-template-rows] duration-(--dur-quick)" : "grid-rows-[1fr]",
                  state === "fading" && "opacity-0 transition-opacity duration-(--dur-leave)",
                )}
              >
                <div className="min-h-0 overflow-hidden">
                  <div
                    className="flex min-h-[52px] items-center gap-3 rounded-[10px] px-2.5 py-1.5 animate-row-in max-[479px]:flex-wrap max-[479px]:gap-y-2"
                    style={{ animationDelay: `${i * STAGGER_MS}ms` }}
                  >
                    <KindTile format={FORMAT[invite.kind]} />
                    <span className="min-w-0 flex-1">
                      <span dir="auto" className="block truncate text-[13.5px] font-medium leading-[18px]">{invite.title}</span>
                      <span className="flex min-w-0 items-center gap-1.5 text-[12px] leading-4 text-ink-tertiary">
                        <span className="truncate">{invite.invitedBy.name} shared it</span>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0">{roleLabel(invite.role)}</span>
                        <span aria-hidden="true" className="max-sm:hidden">·</span>
                        <span className="shrink-0 tabular-nums max-sm:hidden">{agoShort(invite.invitedAt)}</span>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 max-[479px]:w-full max-[479px]:ps-11">
                      <Button
                        size="sm"
                        tone="ghost"
                        disabled={!!busy || !!state}
                        aria-label={`Decline “${invite.title}”`}
                        onClick={() => void answer(invite, false)}
                      >
                        {pending && busy?.endsWith("decline") && <Spinner size={12} />}Decline
                      </Button>
                      <Button
                        size="sm"
                        tone="quiet"
                        disabled={!!busy || !!state}
                        aria-label={`Accept “${invite.title}”`}
                        onClick={() => void answer(invite, true)}
                      >
                        {pending && busy?.endsWith("accept") && <Spinner size={12} />}Accept
                      </Button>
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
