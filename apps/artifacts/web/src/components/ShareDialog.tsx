import { useEffect, useState, type FormEvent } from "react";
import { Globe, Link2, Lock, Trash2 } from "lucide-react";

import { ApiError } from "../lib/api";
import { api } from "../lib/client";
import type { ArtifactMeta, ArtifactShare, LinkRole, Member, MemberRole } from "../lib/contract";
import { useLiveState } from "../lib/live";
import { useSession } from "../lib/session";
import { absoluteUrl, copyText } from "../lib/copy";
import { hoursUntil } from "../lib/format";
import { toast } from "../lib/toast";
import { Avatar, Button, Dialog, Segmented, Select, Spinner, cn } from "./ui";

type Access = "restricted" | "link" | "public";

export const ROLE_OPTIONS: Array<{ value: MemberRole; label: string }> = [
  { value: "viewer", label: "Can view" },
  { value: "commenter", label: "Can comment" },
  { value: "editor", label: "Can edit" },
];

const ACCESS_ICON = { restricted: Lock, link: Link2, public: Globe } as const;

export function accessOf(share: ArtifactShare): Access {
  return share.level === "link" ? "link" : share.level === "public" ? "public" : "restricted";
}

export function levelFor(access: Access, members: number): ArtifactShare["level"] {
  return access === "restricted" ? (members ? "invited" : "private") : access;
}

const ACCESS_NOTE: Record<Access, string> = {
  restricted: "Only you and the people above can open it.",
  link: "Anyone with the link can view this. Content you share is public to them.",
  public: "Anyone can open this, signed in or not. It stays out of search results.",
};
const LINK_EDIT_NOTE = "Anyone with the link can change this document without signing in. You can restore any earlier version.";

const LINK_ROLE_OPTIONS: Array<{ value: Extract<LinkRole, "view" | "edit">; label: string }> = [
  { value: "view", label: "Can view" },
  { value: "edit", label: "Can edit" },
];

const inviteMessage = (err: unknown) =>
  err instanceof ApiError && err.status < 500 && err.message && !err.message.startsWith("request failed") ? err.message : "The invite didn't go through. Try again.";

export interface ShareDialogProps {
  open: boolean;
  /** Load who has access while the dialog is still closed, so its first open shows the settled list at once. */
  prefetch?: boolean;
  onClose: () => void;
  artifact: ArtifactMeta;
  owner: { name: string; email: string; avatarUrl?: string };
  shareGate?: { until: number | null } | null;
  onShareChange: (share: ArtifactShare) => void;
  /** Asks dusk bot to invite someone who has no dusk bot account yet, then share this with them. */
  onInviteToDusk?: (email: string, role: MemberRole) => Promise<void> | void;
}

/** Who had access when the dialog last showed, per artifact: a second open shows them at once and refreshes quietly. */
const knownMembers = new Map<string, Member[]>();

/** What the dialog can show before the list arrives: the last list, or nobody when the artifact is private. */
export function membersAtOpen(id: string, level: ArtifactShare["level"]): Member[] | null {
  return knownMembers.get(id) ?? (level === "private" ? [] : null);
}

export function forgetKnownMembers(): void {
  knownMembers.clear();
}

export function ShareDialog({ open, prefetch = false, onClose, artifact, owner, shareGate, onShareChange, onInviteToDusk }: ShareDialogProps) {
  const [members, setMembersState] = useState<Member[] | null>(() => membersAtOpen(artifact.id, artifact.share.level));
  const setMembers = (next: Member[] | null | ((list: Member[] | null) => Member[] | null)) => setMembersState((list) => {
    const value = typeof next === "function" ? next(list) : next;
    if (value) knownMembers.set(artifact.id, value);
    return value;
  });
  const [loadFailed, setLoadFailed] = useState(false);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("viewer");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [outsider, setOutsider] = useState<string | null>(null);
  const [gate, setGate] = useState(shareGate ?? null);
  const [shareError, setShareError] = useState("");
  const share = artifact.share;
  const access = accessOf(share);
  const session = useSession();
  const linkEditOffered = session.state === "ready" && session.linkEdit === true;
  const linkEdit = access === "link" && share.linkRole === "edit";
  // the link can be turned off from the document too; the live service says when it changes
  const live = useLiveState(artifact.id);
  useEffect(() => {
    if (live.linkEdit === null || access !== "link" || live.linkEdit === linkEdit) return;
    onShareChange({ ...share, linkRole: live.linkEdit ? "edit" : "view" });
  }, [live.linkEdit]);
  const gated = !!gate && (gate.until === null || gate.until > Date.now());

  const load = () => {
    setLoadFailed(false);
    api.members(artifact.id).then((r) => setMembers(r.members)).catch(() => { if (!knownMembers.has(artifact.id)) setLoadFailed(true); });
  };
  useEffect(() => {
    if (!open) return;
    setMembersState(membersAtOpen(artifact.id, artifact.share.level));
    load(); setInviteError(""); setShareError(""); setOutsider(null);
  }, [open, artifact.id]);
  useEffect(() => {
    if (!prefetch || open || knownMembers.has(artifact.id) || artifact.share.level === "private") return;
    let live = true;
    api.members(artifact.id).then((r) => { knownMembers.set(artifact.id, r.members); if (live) setMembersState(r.members); }).catch(() => {});
    return () => { live = false; };
  }, [prefetch, artifact.id]);
  useEffect(() => { setGate(shareGate ?? null); }, [shareGate]);

  const applyShare = async (change: ArtifactShare) => {
    const before = share, next: ArtifactShare = { ...change, linkRole: change.level === "link" && change.linkRole === "edit" ? "edit" : "view" };
    setShareError("");
    onShareChange(next);
    try {
      const r = await api.share(artifact.id, next);
      if (r?.share) onShareChange(r.share);
    } catch (e) {
      onShareChange(before);
      if (e instanceof ApiError && e.code === "share_gate") setGate({ until: typeof e.data.until === "number" ? e.data.until : null });
      else setShareError("That change didn't save. Try again.");
    }
  };

  const invite = async (e: FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!address) return;
    setInviting(true);
    setInviteError("");
    setOutsider(null);
    try {
      const r = await api.invite(artifact.id, address, inviteRole);
      if (r.status === "not_a_user") { setOutsider(r.email); return; }
      setMembers(r.members);
      setEmail("");
      if (share.level === "private") onShareChange({ ...share, level: "invited" });
    } catch (err) {
      setInviteError(inviteMessage(err));
    } finally {
      setInviting(false);
    }
  };

  const changeRole = async (m: Member, role: MemberRole) => {
    setMembers((list) => list?.map((x) => (x.id === m.id ? { ...x, role } : x)) ?? null);
    try {
      const r = await api.setRole(artifact.id, m.id, role);
      if (r?.members) setMembers(r.members);
    } catch {
      setMembers((list) => list?.map((x) => (x.id === m.id ? { ...x, role: m.role } : x)) ?? null);
      toast(`Couldn't change ${m.name ?? m.email}'s access`);
    }
  };

  const remove = async (m: Member) => {
    const before = members;
    const rest = (members ?? []).filter((x) => x.id !== m.id);
    setMembers(rest);
    try {
      await api.removeMember(artifact.id, m.id);
      if (!rest.length && share.level === "invited") onShareChange({ ...share, level: "private" });
    } catch {
      setMembers(before);
      toast(`Couldn't remove ${m.name ?? m.email}`);
    }
  };

  const inviteOutsider = async () => {
    const address = outsider;
    if (!address) return;
    if (onInviteToDusk) {
      try {
        await onInviteToDusk(address, inviteRole);
        setOutsider(null);
        setEmail("");
        toast(`Invited ${address} to dusk bot`);
      } catch {
        toast("The invite didn't go through. Try again.");
      }
      return;
    }
    setInviting(true);
    setInviteError("");
    try {
      const r = await api.signupInvite(artifact.id, address, inviteRole);
      setMembers(r.members);
      setOutsider(null);
      setEmail("");
      if (share.level === "private") onShareChange({ ...share, level: "invited" });
      toast(r.status === "added" ? `${r.member.name ?? r.member.email} can open it now` : r.mailed ? `Invite sent to ${r.member.email}` : `${r.member.email} gets access when they join dusk bot`);
    } catch (err) {
      setInviteError(inviteMessage(err));
    } finally {
      setInviting(false);
    }
  };

  const copyLink = async () => {
    const done = await copyText(absoluteUrl(artifact.url));
    toast(done ? "Link copied" : "Couldn't copy. Select the address bar instead.");
  };

  const AccessIcon = ACCESS_ICON[access];
  const accessOptions = [
    { value: "restricted" as const, label: "Only people invited", icon: <Lock size={15} aria-hidden="true" /> },
    { value: "link" as const, label: "Anyone with the link", icon: <Link2 size={15} aria-hidden="true" /> },
    { value: "public" as const, label: "Public", icon: <Globe size={15} aria-hidden="true" /> },
  ];

  return (
    <Dialog open={open} onClose={onClose} label={`Share ${artifact.title}`} width={480}>
      <div data-share-dialog data-autofocus tabIndex={-1} className="rounded-[22px] bg-panel p-1 outline-none">
        <div className="rounded-[18px] bg-sheet px-5 pb-5 pt-5 max-[479px]:px-4">
          <h2 className="truncate text-[15px] font-medium leading-[22px]">Share “{artifact.title}”</h2>

          <form onSubmit={invite} className="mt-4 flex items-center gap-2 max-[479px]:flex-col max-[479px]:items-stretch">
            <div className="flex h-10 min-w-0 flex-1 items-center max-[479px]:flex-none rounded-[12px] bg-ink/[0.05] pe-1 focus-within:bg-ink/[0.07] focus-within:outline-2 focus-within:outline-focus">
              <label className="sr-only" htmlFor="share-email">Email address</label>
              <input
                id="share-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="Add people by email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setInviteError(""); setOutsider(null); }}
                aria-invalid={!!inviteError || undefined}
                aria-describedby={inviteError ? "share-email-error" : undefined}
                className="h-full min-w-0 flex-1 bg-transparent ps-3 text-[13.5px] outline-none placeholder:text-ink-tertiary"
              />
              <Select label="Role for new people" value={inviteRole} options={ROLE_OPTIONS} onChange={setInviteRole} />
            </div>
            <Button type="submit" tone="quiet" disabled={!email.trim() || inviting} aria-busy={inviting} className="h-10 max-[479px]:w-full">
              {inviting && <Spinner />}Invite
            </Button>
          </form>
          {inviteError && <p id="share-email-error" role="alert" className="mt-1.5 text-[13px] text-danger">{inviteError}</p>}
          {outsider && (
            <div data-share-outsider data-share-state="not_a_user" role="status" className="mt-2 flex items-center gap-3 rounded-[12px] bg-ink/[0.04] py-1.5 pe-1.5 ps-3 animate-pop-in">
              <p className="min-w-0 flex-1 text-[13px] leading-5 text-ink-secondary">This person isn't on dusk bot yet.</p>
              <Button size="sm" tone="quiet" disabled={inviting} aria-busy={inviting} onClick={() => void inviteOutsider()}>Invite them</Button>
            </div>
          )}

          <h3 className="mt-5 text-[12px] leading-4 text-ink/50">People with access</h3>
          <ul className="mt-1 flex flex-col" aria-busy={members === null}>
            <li className="flex h-12 items-center gap-3">
              <Avatar name={owner.name} src={owner.avatarUrl} size={28} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] leading-5">{owner.name} <span className="text-ink-tertiary">(you)</span></div>
                <div className="truncate text-[12px] leading-4 text-ink-tertiary">{owner.email}</div>
              </div>
              <span className="pe-2 text-[13px] text-ink-tertiary">Owner</span>
            </li>
            {loadFailed && (
              <li className="flex h-12 items-center justify-between text-[13px] text-ink-secondary">
                Couldn't load who has access.
                <Button size="sm" tone="ghost" onClick={load}>Try again</Button>
              </li>
            )}
            {members?.map((m) => (
              <li key={m.id} data-member={m.email} className="flex h-12 items-center gap-3">
                <Avatar name={m.name ?? m.email} src={m.avatarUrl} size={28} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] leading-5">{m.name ?? m.email}</div>
                  <div className="truncate text-[12px] leading-4 text-ink-tertiary">{m.name || m.accepted ? m.email : "Invited · gets access when they join dusk bot"}</div>
                </div>
                <Select
                  label={`Access for ${m.name ?? m.email}`}
                  value={m.role}
                  options={ROLE_OPTIONS}
                  onChange={(role) => void changeRole(m, role)}
                  extra={["divider", { key: "remove", label: "Remove", danger: true, icon: <Trash2 size={15} aria-hidden="true" />, onSelect: () => void remove(m) }]}
                />
              </li>
            ))}
          </ul>

          <h3 className="mt-4 text-[12px] leading-4 text-ink/50">General access</h3>
          <div className="mt-2 flex items-start gap-3">
            <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-(--dur-fast)", access === "restricted" ? "bg-ink/[0.06] text-ink-secondary" : "bg-ink text-app")}>
              <AccessIcon size={15} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="-ms-3 flex flex-wrap items-center justify-between gap-y-1">
                <Select
                  align="start"
                  plain
                  label="General access"
                  value={access}
                  className="text-[14px] font-medium text-ink"
                  options={accessOptions.map((o) => ({ ...o, hint: gated && o.value !== "restricted" ? "Soon" : undefined }))}
                  onChange={(a) => {
                    if (gated && a !== "restricted") return;
                    void applyShare({ ...share, level: levelFor(a, members?.length ?? 0) });
                  }}
                />
                {access === "link" && artifact.kind === "doc" && linkEditOffered && (
                  <Select
                    label="What people with the link can do"
                    value={linkEdit ? "edit" : "view"}
                    options={LINK_ROLE_OPTIONS}
                    onChange={(role) => void applyShare({ ...share, linkRole: role })}
                  />
                )}
              </div>
              <p data-link-note={linkEdit ? "edit" : "view"} className="text-[13px] leading-5 text-ink-secondary" aria-live="polite">{linkEdit ? LINK_EDIT_NOTE : ACCESS_NOTE[access]}</p>
              {gated && (
                <p data-share-gate className="mt-2 rounded-[10px] bg-ink/[0.04] px-3 py-2 text-[13px] leading-5 text-ink-secondary">
                  {gate!.until === null ? "Link and public sharing open a day after an account is made." : `Link and public sharing open ${hoursUntil(gate!.until)}.`} New accounts wait a day before they can share a page with everyone.
                </p>
              )}
              {shareError && <p role="alert" className="mt-1.5 text-[13px] text-danger">{shareError}</p>}
            </div>
          </div>

          {artifact.kind === "app" && access !== "restricted" && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] text-ink-secondary">Visitors see</span>
              <Segmented
                label="Which version visitors see"
                value={share.pinnedVersion === null ? "latest" : "pinned"}
                options={[{ value: "latest", label: "Always latest" }, { value: "pinned", label: `Version ${share.pinnedVersion ?? artifact.head}` }]}
                onChange={(v) => void applyShare({ ...share, pinnedVersion: v === "latest" ? null : artifact.head })}
              />
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 px-2 py-2">
          <Button tone="ghost" onClick={() => void copyLink()}><Link2 size={15} aria-hidden="true" />Copy link</Button>
          <Button tone="primary" onClick={onClose}>Done</Button>
        </div>
      </div>
    </Dialog>
  );
}
