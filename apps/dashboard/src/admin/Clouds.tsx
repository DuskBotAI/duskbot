import { useId, useState } from "react";
import { Segmented } from "../ui/kit";
import { Nil, RowMenu, Table, Td, Th } from "../ui/table";
import { ago, duration } from "../lib/format";
import { PersonLink } from "./sheet";
import { useNow } from "../lib/now";
import { toast } from "../lib/toast";
import { adminCall, useAdmin, type CloudRow } from "./api";
import { AnimatePresence } from "../ui/motion";
import { AdminHeader, ConfirmAction, Failed, Loading, n, Status } from "./ui";

const REOPEN_DEFAULT_DAYS = 3, REOPEN_DAY_CHOICES = Array.from({ length: 14 }, (_, i) => i + 1), EGRESS_ALLOW_GB = 10;
type Action = "pause" | "resume" | "block" | "unblock" | "reopen" | "delete" | "end-trial" | "update-now" | "retry-setup" | "egress-allow";
const COPY: Record<Action, { title: (name: string) => string; body: string; button: string; done: string }> = {
  pause: { title: (name) => `pause ${name}?`, body: "the machine powers off. the owner's bots stop answering until it's resumed, by you or by them.", button: "pause cloud", done: "paused" },
  resume: { title: (name) => `resume ${name}?`, body: "the machine starts again and its bots come back within a few minutes.", button: "resume cloud", done: "resuming" },
  block: { title: (name) => `block ${name}?`, body: "for abuse, like mining. the machine stops and the owner can't start it again: no wake, routine or setup runs until you unblock it. its data is kept, and its plan and payments don't change. the owner is told to write to us.", button: "block cloud", done: "blocked" },
  unblock: { title: (name) => `unblock ${name}?`, body: "it goes back to asleep. nothing starts until its owner, a message or you wake it.", button: "unblock cloud", done: "unblocked" },
  reopen: { title: (name) => `reopen ${name}?`, body: "its plan ended. it runs again for the days you pick, at no charge, so the owner can move their bots off. after that it ends again on its own: a final backup, then its data is kept 30 days.", button: "reopen cloud", done: "reopening" },
  "end-trial": { title: (name) => `end the update trial on ${name}?`, body: "the home update on trial is kept now instead of after its day of trial, once its self-test has passed, so the next release installs at the cloud's next quiet moment.", button: "end trial", done: "trial ended" },
  "update-now": { title: (name) => `update ${name} now?`, body: "the newest signed home release installs on the next pass, even while its owner is on it or work shows as running. the home restarts, and the usual self-test and rollback still apply.", button: "update now", done: "update queued" },
  "retry-setup": { title: (name) => `retry setup on ${name} now?`, body: "its next setup attempt runs on the next pass instead of hours after the error. it starts from the step that failed, on a paying plan only.", button: "retry setup", done: "setup retry queued" },
  "egress-allow": { title: (name) => `allow ${name} ${EGRESS_ALLOW_GB} gb more this month?`, body: `its pause comes ${EGRESS_ALLOW_GB} gb later this month. if it is paused for its upload and under the new bound, it wakes again on its next wake, still at its slowest upload step. it resets on the 1st.`, button: `allow ${EGRESS_ALLOW_GB} gb`, done: `${EGRESS_ALLOW_GB} gb allowed` },
  delete: { title: (name) => `delete ${name}?`, body: "this skips the retention wait and the owner's undo window. a final backup is taken, then the machine and its disk are deleted. it can't be undone.", button: "delete cloud", done: "deleting" },
};

export function CloudTable({ clouds, onChanged, owner = true }: { clouds: CloudRow[]; onChanged(): void; owner?: boolean }) {
  const now = useNow(30_000);
  const [pending, setPending] = useState<{ cloud: CloudRow; action: Action } | null>(null);
  const [days, setDays] = useState(REOPEN_DEFAULT_DAYS);
  const daysId = useId();
  const uptime = (c: CloudRow) => c.status === "running" ? duration(Math.max(60, (now - c.powerSince) / 1000)) : null;
  return (
    <>
      <Table label="clouds">
        <thead><tr><Th>cloud</Th>{owner && <Th>owner</Th>}<Th>state</Th><Th>plan</Th><Th>region</Th><Th>up for</Th><Th>created</Th><Th aria-label="actions" /></tr></thead>
        <tbody>
          {clouds.map((c) => (
            <tr key={c.id} className="hover-row">
              <Td className="max-w-[240px]"><span className="block truncate text-14 text-ink">{c.name}</span><span className="t-id block truncate !text-[12px] text-ink-3">{c.id}</span></Td>
              {owner && <Td className="max-w-[220px]">{c.owner ? <PersonLink id={c.accountId} className="text-link block truncate text-13">{c.owner}</PersonLink> : <span className="text-13 text-ink-4">deleted account</span>}</Td>}
              <Td><Status value={c.suspended ? "suspended" : c.status} label={c.suspended ? "suspended" : `${c.status.replace(/_/g, " ")}${c.setupStep && c.status === "provisioning" ? `, ${c.setupStep}` : ""}`} />{c.error && <span className="mt-0.5 block max-w-[220px] truncate text-12 text-bad" title={c.error}>{c.error}</span>}{c.trialRisk && <span data-trial-risk="" className="mt-0.5 block max-w-[220px] truncate text-12 text-ink-3" title={c.trialRisk}>{c.trialRisk}</span>}</Td>
              <Td className="whitespace-nowrap text-13 text-ink-2">{c.plan}{c.backend ? " · managed" : ""}<span className="block text-12 text-ink-3 num">{c.spec.vcpu} vcpu · {c.spec.ramGb} gb · {c.spec.diskGb} gb</span>{c.egress && <span className="block text-12 text-ink-3 num" title="internet upload this month">{(c.egress.bytes / 1e9).toFixed(1)} gb out{c.egress.state !== "ok" && <span className="text-warn"> · {c.egress.state}</span>}</span>}</Td>
              <Td className="whitespace-nowrap text-13 text-ink-2">{c.regionLabel}</Td>
              <Td className="whitespace-nowrap font-mono text-13 num">{uptime(c) ?? <Nil />}</Td>
              <Td className="whitespace-nowrap text-13 text-ink-3">{ago(c.createdAt, now)}{c.destroyAt ? <span className="block text-12 text-warn">deletes {new Date(c.destroyAt).toISOString().slice(0, 10)}</span> : null}</Td>
              <Td className="w-12 text-end">
                <RowMenu label={`actions for ${c.name}`} items={[
                  { label: "pause", disabled: !c.actions.pause, onSelect: () => setPending({ cloud: c, action: "pause" }) },
                  ...(c.actions.block ? [{ label: "block", danger: true, onSelect: () => setPending({ cloud: c, action: "block" }) }] : []),
                  ...(c.actions.unblock ? [{ label: "unblock", onSelect: () => setPending({ cloud: c, action: "unblock" }) }] : []),
                  { label: "resume", disabled: !c.actions.resume, onSelect: () => setPending({ cloud: c, action: "resume" }) },
                  ...(c.actions.reopen ? [{ label: "reopen for a few days", onSelect: () => { setDays(REOPEN_DEFAULT_DAYS); setPending({ cloud: c, action: "reopen" }); } }] : []),
                  ...(c.actions.endTrial ? [{ label: "end update trial", onSelect: () => setPending({ cloud: c, action: "end-trial" }) }] : []),
                  ...(c.actions.updateNow ? [{ label: c.updateTo ? `update now to ${c.updateTo}` : "update now", onSelect: () => setPending({ cloud: c, action: "update-now" }) }] : []),
                  ...(c.actions.retrySetup ? [{ label: "retry setup now", onSelect: () => setPending({ cloud: c, action: "retry-setup" }) }] : []),
                  ...(c.actions.egressAllow ? [{ label: `allow ${EGRESS_ALLOW_GB} gb more this month`, onSelect: () => setPending({ cloud: c, action: "egress-allow" }) }] : []),
                  { label: c.actions.delete ? "delete now" : "delete (ended managed clouds only)", danger: true, disabled: !c.actions.delete, onSelect: () => setPending({ cloud: c, action: "delete" }) },
                ]} />
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <AnimatePresence>{pending && (
        <ConfirmAction key="confirm" open onClose={() => setPending(null)} title={COPY[pending.action].title(pending.cloud.name)} word={pending.cloud.name}
          body={pending.action === "reopen" ? (
            <>
              <p>{COPY.reopen.body}</p>
              <div className="mt-4 flex items-center gap-2">
                <label htmlFor={daysId} className="text-13 text-ink-2">days</label>
                <select id={daysId} value={days} onChange={(e) => setDays(Number(e.target.value))} className="field !h-9 !w-[90px] !text-13">
                  {REOPEN_DAY_CHOICES.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </>
          ) : COPY[pending.action].body}
          action={COPY[pending.action].button} danger={pending.action === "pause" || pending.action === "block" || pending.action === "delete"}
          onConfirm={async () => {
            await adminCall(`/clouds/${pending.cloud.id}/${pending.action}`, { body: { confirm: pending.cloud.name, ...(pending.action === "reopen" ? { days } : {}), ...(pending.action === "egress-allow" ? { gb: EGRESS_ALLOW_GB } : {}) } });
            toast(`${pending.cloud.name}: ${COPY[pending.action].done}`);
            onChanged();
          }} />
      )}</AnimatePresence>
    </>
  );
}

const STATES = [{ value: "live", label: "live" }, { value: "running", label: "running" }, { value: "provisioning", label: "setting up" }, { value: "stopped", label: "stopped" }, { value: "all", label: "all" }] as const;

export function CloudsPage() {
  const [status, setStatus] = useState<(typeof STATES)[number]["value"]>("live");
  const { data, error, loading, reload } = useAdmin<{ clouds: CloudRow[]; now: number }>(`/clouds?status=${status}`, 30_000);
  return (
    <>
      <AdminHeader title="clouds" sub={data ? `${n(data.clouds.length)} shown · refreshes every 30 s` : "every dusk cloud machine"} action={<Segmented<typeof status> label="state" value={status} options={[...STATES]} onChange={setStatus} />} />
      {error && <Failed error={error} retry={reload} />}
      {!data && loading && <Loading />}
      {data && (data.clouds.length ? <CloudTable clouds={data.clouds} onChanged={reload} /> : <p className="rounded-[18px] bg-card px-4 py-6 text-center text-14 text-ink-3">no clouds in this state.</p>)}
    </>
  );
}
