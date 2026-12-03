import { Fragment, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Routine } from "../../../shared/routines";
import { Plus } from "../../icons";
import { BOTS, botOf } from "../shop-lab-data";
import {
  DESTINATIONS, MAX_CHAIN_HOPS, TASKS, componentOf, destinationKey, destinationName, linkProblem, linksOf, stepsOf, useRoutines, whenWords,
} from "./data";
import { BotMark, Popover, Swap, WhenEditor, botStyle, useAfterLine } from "./parts";

type Field = "when" | "after" | "bot" | "task" | "read" | "addRead" | "dest";
interface Editing { id: string; field: Field; readId?: string; x: number; y: number }

const CHAIN_TITLES: Array<[string, string]> = [["r_news", "Prices to newsletter"], ["r_sweep", "Inbox to refunds to month-end"], ["r_deps", "Storefront"]];

function chainsOf(routines: Routine[]) {
  const seen = new Set<string>();
  const chains: Array<{ key: string; title: string; ids: string[] }> = [];
  for (const routine of routines) {
    if (seen.has(routine.id)) continue;
    const ids = componentOf(routines, routine.id);
    ids.forEach((id) => seen.add(id));
    const title = CHAIN_TITLES.find(([id]) => ids.includes(id))?.[1] ?? routines.find((one) => one.id === ids[0])!.name;
    chains.push({ key: ids[0]!, title, ids: ordered(routines, ids) });
  }
  return chains;
}

function ordered(routines: Routine[], ids: string[]): string[] {
  const links = linksOf(routines).filter((link) => link.kind !== "hands" && ids.includes(link.to));
  const done: string[] = [];
  const pending = [...ids];
  while (pending.length) {
    const index = pending.findIndex((id) => links.every((link) => link.to !== id || done.includes(link.from) || !ids.includes(link.from)));
    done.push(...pending.splice(Math.max(0, index), 1));
  }
  return done;
}

export function Recipe() {
  const [routines, dispatch] = useRoutines();
  const [tasks, setTasks] = useState(TASKS);
  const [chainKey, setChainKey] = useState("r_price");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [after, say] = useAfterLine();
  const page = useRef<HTMLDivElement>(null);

  const chains = chainsOf(routines);
  const chain = chains.find((one) => one.ids.includes(chainKey)) ?? chains[0]!;
  const steps = stepsOf(routines, chain.ids[0]!);
  const last = chain.ids.at(-1)!;
  const tailSteps = (() => {
    const draft = { ...routines.find((one) => one.id === last)!, id: "r_probe", botId: "nova", chain: { after: [last] } };
    return stepsOf([...routines, draft], last);
  })();
  const full = tailSteps > MAX_CHAIN_HOPS;
  const byId = (id: string) => routines.find((one) => one.id === id)!;

  const open = (event: React.MouseEvent<HTMLElement>, id: string, field: Field, readId?: string) => {
    const box = event.currentTarget.getBoundingClientRect();
    const host = page.current!.getBoundingClientRect();
    setEditing({ id, field, readId, x: Math.max(0, Math.min(box.left - host.left, host.width - 290)), y: box.bottom - host.top + 6 });
  };

  const addStep = () => {
    const id = `r_new_${Date.now()}`;
    const routine: Routine = {
      id, name: "New step", prompt: "", target: "bot", botId: "", runOn: "cloud", enabled: true, durationMinutes: 20,
      schedule: { type: "daily", time: "09:00", weekdays: [1] }, chain: { after: [last] }, nextRunAt: null, createdAt: Date.now(), updatedAt: Date.now(),
    };
    dispatch({ type: "add", routine });
    setTasks((current) => ({ ...current, [id]: "" }));
    setFresh(id);
  };

  const token = (id: string, field: Field, text: string, options: { bot?: string; empty?: string; readId?: string; label: string }) => {
    const empty = !text;
    return (
      <button
        type="button"
        className="rc-token"
        data-empty={empty ? "" : undefined}
        data-fresh={fresh === id && empty ? "" : undefined}
        data-open={editing?.id === id && editing.field === field && editing.readId === options.readId ? "" : undefined}
        data-recipe-token={`${id}:${field}`}
        style={botStyle(options.bot ?? "")}
        aria-label={`${options.label}: ${text || options.empty}`}
        onClick={(event) => open(event, id, field, options.readId)}
      >
        <Swap text={text || options.empty || ""} />
      </button>
    );
  };

  const sentence = (routine: Routine, index: number): ReactNode => {
    const { id } = routine;
    const readFrom = routine.chain?.readFrom ?? [];
    const runsAfter = routine.chain?.after ?? [];
    const handTo = routine.chain?.handTo;
    const hasParent = linksOf(routines).some((link) => link.to === id && link.kind !== "hands");
    const lead = runsAfter.length
      ? <>When {token(id, "after", byId(runsAfter[0]!)?.name ?? "", { bot: byId(runsAfter[0]!)?.botId, label: "Runs after" })} finishes with something new, </>
      : <>{index === 0 ? "" : hasParent ? "Then, " : "Also, "}{token(id, "when", index === 0 ? whenWords(routine) : lowerFirst(whenWords(routine)), { bot: routine.botId, label: "When" })}, </>;
    const reads = readFrom.length > 0 && <> reads {readFrom.map((readId, at) => (
      <Fragment key={readId}>{at > 0 && (at === readFrom.length - 1 ? " and " : ", ")}{token(id, "read", byId(readId)?.name ?? "", { bot: byId(readId)?.botId, readId, label: "Reads" })}</Fragment>
    ))} first, then</>;
    return (
      <>
        {lead}
        {token(id, "bot", routine.botId ? botOf(routine.botId).name : "", { bot: routine.botId, empty: "pick a bot", label: "Bot" })}
        {reads}{" "}
        {token(id, "task", tasks[id] ?? "", { bot: routine.botId, empty: "what it does", label: "What it does" })}
        {handTo ? <> and hands it to {token(id, "dest", destinationName(handTo), { bot: "botId" in handTo ? handTo.botId : "", label: "Sends to" })}.</>
          : <> and posts it in {token(id, "dest", "its own chat", { bot: routine.botId, label: "Sends to" })}.</>}
        <button type="button" className="rc-more" aria-label={`Have ${routine.botId ? botOf(routine.botId).name : "it"} read another routine first`} onClick={(event) => open(event, id, "addRead")}><Plus size={14} /></button>
      </>
    );
  };

  const target = editing ? byId(editing.id) : null;
  const close = () => setEditing(null);

  return (
    <div className="rc">
      <nav className="rc-list" aria-label="Chains">
        <p className="lab-label rc-list-label">Chains</p>
        {chains.map((one, index) => (
          <button key={one.key} type="button" className="rc-chain" data-on={one === chain ? "" : undefined} style={{ "--i": index } as CSSProperties} onClick={() => { setChainKey(one.ids[0]!); setEditing(null); }}>
            <span className="rc-chain-title">{one.title}</span>
            <span className="rc-chain-meta">
              <span className="rc-chain-faces">{[...new Set(one.ids.map((id) => byId(id).botId).filter(Boolean))].map((bot) => <BotMark key={bot} botId={bot} size={14} />)}</span>
              {one.ids.length} {one.ids.length === 1 ? "routine" : "routines"}
            </span>
          </button>
        ))}
      </nav>

      <div ref={page} className="rc-page">
        <header className="rc-head">
          <h1 className="rs-title">{chain.title}</h1>
          {after}
        </header>
        <div className="rc-paragraphs">
          {chain.ids.map((id, index) => {
            const routine = byId(id);
            const paused = !routine.enabled;
            return (
              <p
                key={id}
                className="rc-para"
                data-new={id.startsWith("r_new_") ? "" : undefined}
                data-paused={paused ? "" : undefined}
                style={{ ...botStyle(routine.botId), "--i": index } as CSSProperties}
                onPointerEnter={() => setHover(id)}
                onPointerLeave={() => setHover(null)}
              >
                {sentence(routine, index)}
                {paused && <span className="rc-paused"> It's paused after 3 failed runs: {routine.pausedFor?.by === "failures" ? routine.pausedFor.error.replace(/\.$/, "") : "it stopped"}. <button type="button" className="rc-ink" onClick={() => { dispatch({ type: "enabled", id, on: true }); say(`${routine.name} is back on`); }}>Turn it back on</button></span>}
              </p>
            );
          })}
        </div>
        <div className="rc-foot">
          <button type="button" className="rc-then" data-recipe-then disabled={full} onClick={addStep}><Plus size={14} />Then…</button>
          <p className="rc-limit" data-full={full ? "" : undefined}>This chain can take {MAX_CHAIN_HOPS} steps; it's at <Swap text={String(steps)} mode="roll" />.</p>
        </div>

        {editing && target && (
          <Popover anchor={editing} label="Edit" onClose={close}>
            {editing.field === "when" && <div className="rc-pop-pad"><p className="lab-label">When it runs</p><WhenEditor routine={target} onChange={(schedule) => dispatch({ type: "schedule", id: target.id, schedule })} /></div>}
            {editing.field === "bot" && BOTS.map((bot) => (
              <button key={bot.id} type="button" className="lab-menu-row" aria-pressed={target.botId === bot.id} onClick={() => { dispatch({ type: "edit", id: target.id, patch: { botId: bot.id } }); setFresh(null); close(); }}>
                <BotMark botId={bot.id} size={16} /><span className="lab-menu-text">{bot.name}</span><span className="lab-menu-why">{bot.title}</span>
              </button>
            ))}
            {editing.field === "task" && (
              <form className="rc-pop-pad" onSubmit={(event) => { event.preventDefault(); close(); }}>
                <p className="lab-label">What it does</p>
                <input className="rc-input" aria-label="What it does" placeholder="drafts a reply to each review" defaultValue={tasks[target.id] ?? ""}
                  onChange={(event) => { const value = event.target.value; setTasks((current) => ({ ...current, [target.id]: value })); }} />
              </form>
            )}
            {(editing.field === "after" || editing.field === "addRead" || editing.field === "read") && (
              <>
                <p className="lab-label lab-popover-label">{editing.field === "after" ? "Runs after" : editing.field === "read" ? "Reads this first" : "Read another routine's latest report first"}</p>
                {editing.field === "read" && editing.readId && (
                  <button type="button" className="lab-menu-row" onClick={() => { dispatch({ type: "unlink", kind: "reads", from: editing.readId!, to: target.id }); close(); say(`${target.name} stops reading ${byId(editing.readId!).name}`); }}>
                    <span className="lab-menu-text">Stop reading {byId(editing.readId).name}</span>
                  </button>
                )}
                {routines.filter((one) => one.id !== target.id && !one.id.startsWith("r_new_")).map((one) => {
                  const kind = editing.field === "after" ? "after" : "reads";
                  const current = editing.field === "after" ? (target.chain?.after ?? [])[0] : editing.readId;
                  const problem = one.id === current ? null : linkProblem(routines, kind, one.id, target.id);
                  return (
                    <button key={one.id} type="button" className="lab-menu-row" disabled={Boolean(problem) || one.id === current} onClick={() => {
                      if (current) dispatch({ type: "unlink", kind, from: current, to: target.id });
                      dispatch({ type: "link", kind, from: one.id, to: target.id });
                      close();
                      say(kind === "after" ? `${target.name} now runs after ${one.name}` : `${target.botId ? botOf(target.botId).name : "It"} now reads ${one.name} first`);
                    }}>
                      <BotMark botId={one.botId} size={16} /><span className="lab-menu-text">{one.name}</span>
                      {(problem || one.id === current) && <span className="lab-menu-why">{one.id === current ? "Now" : problem}</span>}
                    </button>
                  );
                })}
              </>
            )}
            {editing.field === "dest" && (
              <>
                <button type="button" className="lab-menu-row" onClick={() => { dispatch({ type: "handTo", id: target.id, to: null }); close(); }}>
                  {target.botId ? <BotMark botId={target.botId} size={16} /> : <span className="lab-room-dot" />}<span className="lab-menu-text">Its own chat</span>
                </button>
                {DESTINATIONS.filter((to) => !("botId" in to && to.botId === target.botId)).map((to) => (
                  <button key={destinationKey(to)} type="button" className="lab-menu-row" onClick={() => { dispatch({ type: "handTo", id: target.id, to }); close(); say(`${target.name} now goes to ${destinationName(to)}`); }}>
                    {"botId" in to ? <BotMark botId={to.botId} size={16} /> : <span className="lab-room-dot" />}<span className="lab-menu-text">{destinationName(to)}</span>
                  </button>
                ))}
              </>
            )}
          </Popover>
        )}
      </div>

      <ChainSketch routines={routines} ids={chain.ids} lit={editing?.id ?? hover} />
    </div>
  );
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function ChainSketch({ routines, ids, lit }: { routines: Routine[]; ids: string[]; lit: string | null }) {
  const links = linksOf(routines).filter((link) => ids.includes(link.from));
  const depth = new Map<string, number>();
  for (const id of ids) {
    const parents = links.filter((link) => link.to === id && link.kind !== "hands").map((link) => depth.get(link.from) ?? 0);
    depth.set(id, parents.length ? Math.max(...parents) + 1 : 0);
  }
  const point = (id: string) => ({ x: 8 + (depth.get(id) ?? 0) * 18, y: 16 + ids.indexOf(id) * 52 });
  const labelX = 8 + Math.max(0, ...ids.map((id) => depth.get(id) ?? 0)) * 18 + 34;
  const height = 16 + ids.length * 52;
  return (
    <aside className="rc-sketch" aria-label="The chain, drawn">
      <svg width="200" height={height} aria-hidden="true">
        {links.map((link) => {
          const from = point(link.from);
          if (link.kind === "hands") {
            return <g key={`${link.from}-${link.to}`} className="rc-sketch-hand"><path d={`M ${from.x} ${from.y} h 16`} /><rect x={from.x + 18} y={from.y - 4} width="8" height="8" rx="2" /></g>;
          }
          const to = point(link.to);
          return <path key={`${link.kind}-${link.from}-${link.to}`} className="rc-sketch-line" data-kind={link.kind} d={`M ${from.x} ${from.y} C ${from.x} ${(from.y + to.y) / 2}, ${to.x} ${(from.y + to.y) / 2}, ${to.x} ${to.y}`} />;
        })}
        {ids.map((id) => { const at = point(id); return <circle key={id} className="rc-sketch-dot" data-lit={lit === id ? "" : undefined} cx={at.x} cy={at.y} r={lit === id ? 5 : 4} />; })}
      </svg>
      {ids.map((id) => {
        const at = point(id);
        const routine = routines.find((one) => one.id === id)!;
        return <span key={id} className="rc-sketch-label" data-lit={lit === id ? "" : undefined} style={{ top: at.y, left: labelX }}>{routine.name}</span>;
      })}
      <p className="rc-sketch-key"><span data-kind="after" />runs after <span data-kind="reads" />reads</p>
    </aside>
  );
}
