import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { Routine } from "../../../shared/routines";
import { Clock, Mail, Maximize, MessagesSquare, Plus, Webhook, X, ZoomIn, ZoomOut } from "../../icons";
import { ROOM, WEBHOOK_TRIGGERS, botOf, scheduleWords } from "../shop-lab-data";
import {
  DESTINATIONS, MAX_CHAIN_HOPS, WEEKDAY_LONG, destinationKey, destinationName, isRunning, lastRunLine, linkProblem, linksOf, stepsOf,
  useRoutines, type Destination, type Link,
} from "./data";
import { BotMark, Popover, Strip, Swap, Switch, WhenEditor, botStyle, reducedMotion, useAfterLine, useSpring } from "./parts";

const NODE_W = 232;
const PORT_Y = 22;
const COL = (depth: number) => 236 + depth * 272;
const START: Record<string, { x: number; y: number }> = {
  r_price: { x: COL(0), y: 88 }, r_watch: { x: COL(0), y: 224 }, r_news: { x: COL(1), y: 156 },
  r_sweep: { x: COL(0), y: 424 }, r_refund: { x: COL(1), y: 424 }, r_month: { x: COL(2), y: 424 },
  r_deps: { x: COL(0), y: 592 },
};
const DEST_X = COL(3);

type NodeKind = "routine" | "trigger" | "dest";
interface Node { id: string; kind: NodeKind; x: number; y: number; w: number }
interface Edge { key: string; kind: Link["kind"] | "starts"; from: string; to: string; link?: Link }

function triggerLabel(routine: Routine): { text: string; icon: "clock" | "mail" } {
  const schedule = routine.schedule;
  if (routine.checks?.includes("mail") && schedule.type === "interval") return { text: `New mail, every ${schedule.everyMinutes / 60} hours`, icon: "mail" };
  if (schedule.type === "daily") {
    if (schedule.weekdays.length === 7) return { text: `Every night, ${schedule.time}`, icon: "clock" };
    if (schedule.weekdays.length === 1) return { text: `${WEEKDAY_LONG[schedule.weekdays[0]!]}s, ${schedule.time}`, icon: "clock" };
  }
  if (schedule.type === "cron") return { text: "1st of the month, 17:00", icon: "clock" };
  return { text: scheduleWords(routine), icon: "clock" };
}

export function Relay() {
  const [routines, dispatch] = useRoutines();
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>(() => {
    const start: Record<string, { x: number; y: number }> = { ...START };
    for (const [id, at] of Object.entries(START)) start[`t:${id}`] = { x: 24, y: at.y + 8 };
    start["t:r_refund"] = { x: COL(0) + 24, y: 370 };
    start[`d:room:${ROOM.id}`] = { x: DEST_X, y: 164 };
    start["d:bot:quill"] = { x: DEST_X, y: 432 };
    return start;
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [closing, setClosing] = useState<string | null>(null);
  const [edge, setEdge] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [wire, setWire] = useState<{ from: string; x: number; y: number; over: string | null; problem: string | null } | null>(null);
  const [refused, setRefused] = useState<{ id: string; text: string; x: number; y: number; key: number } | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1, smooth: false });
  const [after, say] = useAfterLine();
  const stage = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<string | null>(null);
  const [dx, setDx, springDx] = useSpring(0);
  const [dy, setDy, springDy] = useSpring(0);
  const [settling, setSettling] = useState<string | null>(null);

  const fed = new Set(linksOf(routines).filter((link) => link.kind !== "hands").map((link) => link.to));
  const nodes: Node[] = [];
  for (const routine of routines) {
    const at = positions[routine.id] ?? { x: COL(1), y: 640 };
    nodes.push({ id: routine.id, kind: "routine", ...at, w: NODE_W });
    if (!fed.has(routine.id)) nodes.push({ id: `t:${routine.id}`, kind: "trigger", ...(positions[`t:${routine.id}`] ?? { x: 24, y: at.y + 8 }), w: 176 });
  }
  for (const hook of WEBHOOK_TRIGGERS) nodes.push({ id: `t:${hook.startsRoutine}`, kind: "trigger", ...(positions[`t:${hook.startsRoutine}`] ?? { x: 24, y: 460 }), w: 176 });
  const destKeys = [...new Set(linksOf(routines).filter((link) => link.kind === "hands").map((link) => link.to))];
  destKeys.forEach((key, index) => nodes.push({ id: `d:${key}`, kind: "dest", ...(positions[`d:${key}`] ?? { x: DEST_X, y: 560 + index * 56 }), w: 168 }));
  const shifted = (node: Node) => (node.id === held || node.id === settling ? { ...node, x: node.x + dx, y: node.y + dy } : node);
  const nodeOf = (id: string) => { const node = nodes.find((one) => one.id === id); return node ? shifted(node) : null; };

  const edges: Edge[] = [];
  for (const routine of routines) if (!fed.has(routine.id)) edges.push({ key: `starts:${routine.id}`, kind: "starts", from: `t:${routine.id}`, to: routine.id });
  for (const hook of WEBHOOK_TRIGGERS) if (routines.find((one) => one.id === hook.startsRoutine)?.chain?.after?.length) edges.push({ key: `starts:${hook.id}`, kind: "starts", from: `t:${hook.startsRoutine}`, to: hook.startsRoutine });
  for (const link of linksOf(routines)) edges.push({ key: `${link.kind}:${link.from}:${link.to}`, kind: link.kind, from: link.from, to: link.kind === "hands" ? `d:${link.to}` : link.to, link });

  const toWorld = useCallback((clientX: number, clientY: number) => {
    const box = stage.current!.getBoundingClientRect();
    return { x: (clientX - box.left - view.x) / view.zoom, y: (clientY - box.top - view.y) / view.zoom };
  }, [view]);

  const fit = useCallback((smooth: boolean) => {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const width = box.width - (selected ? 340 : 0);
    const zoom = Math.max(0.6, Math.min(1, (width - 48) / 1240, (box.height - 120) / 720));
    setView({ x: Math.max(16, (width - 1240 * zoom) / 2), y: 24, zoom, smooth });
  }, [selected]);
  const fitted = useRef(false);
  useLayoutEffect(() => {
    if (fitted.current) return;
    fitted.current = true;
    fit(false);
  }, [fit]);

  const zoomBy = (factor: number) => {
    const box = stage.current!.getBoundingClientRect();
    setView((current) => {
      const zoom = Math.min(1.6, Math.max(0.4, current.zoom * factor));
      const cx = box.width / 2;
      const cy = box.height / 2;
      return { zoom, x: cx - ((cx - current.x) / current.zoom) * zoom, y: cy - ((cy - current.y) / current.zoom) * zoom, smooth: true };
    });
  };

  const close = () => {
    if (!selected) return;
    setClosing(selected);
    setSelected(null);
    setTimeout(() => setClosing(null), reducedMotion() ? 0 : 350);
  };

  const panStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.button !== 0) return;
    const start = { x: event.clientX, y: event.clientY, vx: view.x, vy: view.y };
    let moved = false;
    const move = (next: PointerEvent) => {
      if (!moved && Math.hypot(next.clientX - start.x, next.clientY - start.y) < 4) return;
      moved = true;
      setView((current) => ({ ...current, x: start.vx + next.clientX - start.x, y: start.vy + next.clientY - start.y, smooth: false }));
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      if (!moved) { setEdge(null); close(); }
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  };

  const nodeStart = (event: ReactPointerEvent<HTMLElement>, node: Node) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest("[data-relay-port]")) return;
    const element = event.currentTarget;
    const start = { x: event.clientX, y: event.clientY };
    let moved = false;
    let last = { x: event.clientX, y: event.clientY, t: performance.now(), vx: 0, vy: 0 };
    const move = (next: PointerEvent) => {
      if (!moved && Math.hypot(next.clientX - start.x, next.clientY - start.y) < 4) return;
      if (!moved) { moved = true; element.setPointerCapture(next.pointerId); setSettling(null); setHeld(node.id); }
      const now = performance.now();
      const dt = Math.max(1, now - last.t);
      last = { x: next.clientX, y: next.clientY, t: now, vx: ((next.clientX - last.x) / dt) * 16.67, vy: ((next.clientY - last.y) / dt) * 16.67 };
      setDx((next.clientX - start.x) / view.zoom);
      setDy((next.clientY - start.y) / view.zoom);
    };
    const up = (next: PointerEvent) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      if (!moved) {
        if (node.kind === "routine") { setEdge(null); setSelected(node.id); }
        return;
      }
      const rawX = node.x + (next.clientX - start.x) / view.zoom;
      const rawY = node.y + (next.clientY - start.y) / view.zoom;
      const snapX = Math.round(rawX / 8) * 8;
      const snapY = Math.round(rawY / 8) * 8;
      setPositions((current) => ({ ...current, [node.id]: { x: snapX, y: snapY } }));
      setHeld(null);
      setSettling(node.id);
      setDx(rawX - snapX);
      setDy(rawY - snapY);
      const fresh = performance.now() - last.t < 90;
      springDx(0, fresh ? (last.vx / view.zoom) * 0.6 : 0);
      springDy(0, fresh ? (last.vy / view.zoom) * 0.6 : 0);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  };

  const portStart = (event: ReactPointerEvent<HTMLElement>, from: string) => {
    event.stopPropagation();
    event.preventDefault();
    const point = toWorld(event.clientX, event.clientY);
    setWire({ from, ...point, over: null, problem: null });
    const hit = (clientX: number, clientY: number) => {
      const target = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-relay-node]");
      const id = target?.dataset.relayNode ?? null;
      if (!id || id.includes(":") || id === from) return { over: null, problem: null };
      return { over: id, problem: linkProblem(routines, "after", from, id) };
    };
    const move = (next: PointerEvent) => setWire({ from, ...toWorld(next.clientX, next.clientY), ...hit(next.clientX, next.clientY) });
    const up = (next: PointerEvent) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      const { over, problem } = hit(next.clientX, next.clientY);
      setWire(null);
      if (!over) return;
      const source = routines.find((one) => one.id === from)!;
      const target = routines.find((one) => one.id === over)!;
      if (problem) {
        const box = stage.current!.getBoundingClientRect();
        setRefused({ id: over, text: problem, x: next.clientX - box.left, y: next.clientY - box.top, key: Date.now() });
        if (!reducedMotion()) document.querySelector(`[data-relay-node="${over}"]`)?.animate([{ translate: "0 0" }, { translate: "-3px 0" }, { translate: "3px 0" }, { translate: "0 0" }], { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }); // taste-ok: the default ease token, as the web animations api takes it
        return;
      }
      dispatch({ type: "link", kind: "after", from, to: over });
      setFresh(`after:${from}:${over}`);
      say(`${target.name} now runs after ${source.name}`);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  };

  useEffect(() => {
    if (!refused) return;
    const timer = setTimeout(() => setRefused(null), 1600);
    return () => clearTimeout(timer);
  }, [refused]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { setEdge(null); close(); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const removeEdge = (one: Edge) => {
    const link = one.link!;
    if (link.kind === "hands") dispatch({ type: "handTo", id: link.from, to: null });
    else dispatch({ type: "unlink", kind: link.kind, from: link.from, to: link.to });
    setEdge(null);
    const from = routines.find((routine) => routine.id === link.from)!;
    say(link.kind === "hands" ? `${from.name} goes back to its own chat` : `${routines.find((routine) => routine.id === link.to)!.name} no longer ${link.kind === "reads" ? "reads" : "runs after"} ${from.name}`);
  };

  const path = (one: Edge) => {
    const from = nodeOf(one.from);
    const to = nodeOf(one.to);
    if (!from || !to) return null;
    const x1 = from.x + from.w;
    const y1 = from.y + (from.kind === "routine" ? PORT_Y : 16);
    const x2 = to.x - (one.kind === "after" ? 6 : one.kind === "hands" ? 14 : 0);
    const y2 = to.y + (to.kind === "routine" ? PORT_Y : 16);
    const reach = Math.max(40, Math.abs(x2 - x1) * 0.5);
    return { d: `M ${x1} ${y1} C ${x1 + reach} ${y1}, ${x2 - reach} ${y2}, ${x2} ${y2}`, mid: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, end: { x: x2, y: y2 } };
  };

  const shown = routines.find((routine) => routine.id === (selected ?? closing)) ?? null;
  const wireFrom = wire ? nodeOf(wire.from) : null;

  return (
    <div className="rl" data-inspecting={shown ? "" : undefined}>
      <div ref={stage} className="rl-stage" onPointerDown={panStart} data-wiring={wire ? "" : undefined}>
        <div className="rl-world" data-smooth={view.smooth ? "" : undefined} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
          <svg className="rl-edges" width="1600" height="1000" aria-hidden="true">
            <defs>
              <marker id="rl-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M 0 0.5 L 7.5 4 L 0 7.5 z" /></marker>
            </defs>
            {edges.map((one) => {
              const geometry = path(one);
              if (!geometry) return null;
              const running = one.kind === "after" && isRunning(one.to);
              return (
                <g key={one.key} className="rl-edge" data-kind={one.kind} data-selected={edge === one.key ? "" : undefined} data-fresh={fresh === one.key ? "" : undefined}>
                  <path className="rl-edge-line" d={geometry.d} pathLength={fresh === one.key ? 1 : undefined} markerEnd={one.kind === "after" ? "url(#rl-arrow)" : undefined} />
                  {running && <path className="rl-edge-flow" d={geometry.d} />}
                  {one.kind === "hands" && <path className="rl-bubble" transform={`translate(${geometry.end.x + 1} ${geometry.end.y - 6})`} d="M 2 0 H 10 Q 12 0 12 2 V 8 Q 12 10 10 10 H 5 L 2 12.5 V 10 Q 0 10 0 8 V 2 Q 0 0 2 0 Z" />}
                  {one.link && <path className="rl-edge-hit" d={geometry.d} onPointerDown={(event) => { event.stopPropagation(); setEdge(one.key); }} />}
                </g>
              );
            })}
            {wire && wireFrom && (
              <path className="rl-wire" data-problem={wire.problem ? "" : undefined}
                d={`M ${wireFrom.x + wireFrom.w} ${wireFrom.y + PORT_Y} C ${wireFrom.x + wireFrom.w + 60} ${wireFrom.y + PORT_Y}, ${wire.x - 60} ${wire.y}, ${wire.x} ${wire.y}`} />
            )}
          </svg>

          {nodes.map((raw, index) => {
            const node = shifted(raw);
            if (node.kind === "trigger") {
              const routineId = node.id.slice(2);
              const routine = routines.find((one) => one.id === routineId)!;
              const hook = WEBHOOK_TRIGGERS.find((one) => one.startsRoutine === routineId);
              const label = routine.chain?.after?.length && hook ? { text: `${hook.source}: ${hook.name.toLowerCase()}`, icon: "hook" as const } : triggerLabel(routine);
              return (
                <div key={node.id} className="rl-trigger" data-relay-node={node.id} data-held={held === node.id ? "" : undefined} style={{ left: node.x, top: node.y, "--i": index } as CSSProperties} onPointerDown={(event) => nodeStart(event, raw)}>
                  {label.icon === "mail" ? <Mail size={14} /> : label.icon === "hook" ? <Webhook size={14} /> : <Clock size={14} />}
                  <span>{label.text}</span>
                </div>
              );
            }
            if (node.kind === "dest") {
              const key = node.id.slice(2);
              const to: Destination = key.startsWith("room:") ? { groupId: key.slice(5) } : { botId: key.slice(4) };
              return (
                <div key={node.id} className="rl-dest" data-relay-node={node.id} data-held={held === node.id ? "" : undefined} style={{ left: node.x, top: node.y, "--i": index } as CSSProperties} onPointerDown={(event) => nodeStart(event, raw)}>
                  {"botId" in to ? <BotMark botId={to.botId} size={16} /> : <MessagesSquare size={14} />}
                  <span>{destinationName(to)}</span>
                </div>
              );
            }
            const routine = routines.find((one) => one.id === node.id)!;
            const running = isRunning(routine.id);
            const target = wire && wire.over === routine.id ? (wire.problem ? "no" : "ok") : undefined;
            return (
              <div
                key={node.id}
                role="button"
                tabIndex={0}
                aria-label={`${routine.name}, ${botOf(routine.botId).name}`}
                className="rl-node"
                data-relay-node={node.id}
                data-selected={selected === node.id ? "" : undefined}
                data-held={held === node.id ? "" : undefined}
                data-paused={routine.enabled ? undefined : ""}
                data-target={target}
                style={{ left: node.x, top: node.y, width: node.w, ...botStyle(routine.botId), "--i": index } as CSSProperties}
                onPointerDown={(event) => nodeStart(event, raw)}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(node.id); }
                  const step = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[event.key];
                  if (step) { event.preventDefault(); setPositions((current) => ({ ...current, [node.id]: { x: raw.x + step[0]!, y: raw.y + step[1]! } })); }
                }}
              >
                <div className="rl-node-head">
                  <BotMark botId={routine.botId} size={18} />
                  <span className="rl-node-name">{routine.name}</span>
                  {running && <span className="rl-live" aria-label="Running now" />}
                </div>
                <p className="rl-node-when">{scheduleWords(routine)}</p>
                <p className="rl-node-last" data-tone={routine.pausedFor ? "bad" : running ? "live" : undefined}>{lastRunLine(routine)}</p>
                <div className="rl-node-foot">
                  <Strip entries={routine.strip ?? []} />
                  <span>{!routine.enabled ? "Paused" : routine.weekRuns?.total ? `${routine.weekRuns.ok} of ${routine.weekRuns.total} this week` : "None yet this week"}</span>
                </div>
                <span className="rl-port rl-port-in" aria-hidden="true" />
                <button type="button" className="rl-port rl-port-out" data-relay-port={node.id} aria-label={`Drag to make another routine run after ${routine.name}`} onPointerDown={(event) => portStart(event, node.id)} />
              </div>
            );
          })}

          {edges.map((one) => {
            if (edge !== one.key || !one.link) return null;
            const geometry = path(one);
            if (!geometry) return null;
            return (
              <button key={one.key} type="button" className="rl-remove" style={{ left: geometry.mid.x, top: geometry.mid.y }} onPointerDown={(event) => event.stopPropagation()} onClick={() => removeEdge(one)}>
                <X size={12} />Remove link
              </button>
            );
          })}
        </div>
        {refused && <span key={refused.key} className="rl-refused" style={{ left: refused.x + 12, top: refused.y + 12 }} role="status">{refused.text}</span>}
      </div>

      <header className="rl-head">
        <div>
          <h1 className="rs-title">Routines</h1>
          <p className="rs-sub">Drag from a slip's right edge to make another run after it.</p>
        </div>
        {after}
      </header>

      <div className="rl-zoom" role="group" aria-label="Zoom">
        <button type="button" className="lab-icon-button" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.2)}><ZoomOut size={14} /></button>
        <button type="button" className="lab-icon-button" aria-label="Fit to screen" onClick={() => fit(true)}><Maximize size={14} /></button>
        <button type="button" className="lab-icon-button" aria-label="Zoom in" onClick={() => zoomBy(1.2)}><ZoomIn size={14} /></button>
      </div>
      <p className="rl-key" aria-hidden="true"><span data-kind="reads" />reads <span data-kind="after" />runs after <span data-kind="hands" />hands to</p>

      {shown && <Inspector key={shown.id} routine={shown} routines={routines} leaving={closing === shown.id} dispatch={dispatch} onClose={close} say={say} onLinked={setFresh} />}
    </div>
  );
}

function Inspector({ routine, routines, leaving, dispatch, onClose, say, onLinked }: {
  routine: Routine;
  routines: Routine[];
  leaving: boolean;
  dispatch: ReturnType<typeof useRoutines>[1];
  onClose: () => void;
  say: (text: string) => void;
  onLinked: (key: string) => void;
}) {
  const [menu, setMenu] = useState<null | { kind: "reads" | "dest"; x: number; y: number }>(null);
  const panel = useRef<HTMLElement>(null);
  const bot = botOf(routine.botId);
  const name = (id: string) => routines.find((one) => one.id === id)?.name ?? id;
  const open = (kind: "reads" | "dest", button: HTMLElement) => {
    const box = button.getBoundingClientRect();
    const host = panel.current!.getBoundingClientRect();
    setMenu({ kind, x: Math.max(8, Math.min(box.left - host.left, host.width - 288)), y: box.bottom - host.top + 6 });
  };
  const handTo = routine.chain?.handTo;
  return (
    <aside ref={panel} className="rl-inspector" data-leaving={leaving ? "" : undefined} aria-label={`${routine.name} settings`} style={botStyle(routine.botId)}>
      <div className="rl-inspector-head">
        <p className="lab-label"><BotMark botId={routine.botId} size={16} /> {bot.name}</p>
        <button type="button" className="lab-icon-button" aria-label="Close" onClick={onClose}><X size={14} /></button>
      </div>
      <input className="rs-name" aria-label="Routine name" value={routine.name} onChange={(event) => dispatch({ type: "edit", id: routine.id, patch: { name: event.target.value } })} />
      <textarea className="rs-prompt" aria-label="What it does" rows={4} value={routine.prompt} onChange={(event) => dispatch({ type: "edit", id: routine.id, patch: { prompt: event.target.value } })} />
      <p className="lab-label rl-gap">When</p>
      <WhenEditor routine={routine} onChange={(schedule) => dispatch({ type: "schedule", id: routine.id, schedule })} />
      <p className="lab-label rl-gap">Reads first</p>
      <div className="rs-chips">
        {(routine.chain?.readFrom ?? []).map((id) => (
          <span key={id} className="rs-chip" style={botStyle(routines.find((one) => one.id === id)?.botId ?? "")}>
            <span className="rs-chip-dot" />{name(id)}
            <button type="button" className="rs-chip-x" aria-label={`Stop reading ${name(id)}`} onClick={() => dispatch({ type: "unlink", kind: "reads", from: id, to: routine.id })}><X size={12} /></button>
          </span>
        ))}
        <button type="button" className="rs-add" onClick={(event) => open("reads", event.currentTarget)}><Plus size={14} />Add</button>
      </div>
      {(routine.chain?.after ?? []).length > 0 && <>
        <p className="lab-label rl-gap">Runs after</p>
        <div className="rs-chips">
          {routine.chain!.after!.map((id) => (
            <span key={id} className="rs-chip" style={botStyle(routines.find((one) => one.id === id)?.botId ?? "")}>
              <span className="rs-chip-dot" />{name(id)}
              <button type="button" className="rs-chip-x" aria-label={`Stop running after ${name(id)}`} onClick={() => dispatch({ type: "unlink", kind: "after", from: id, to: routine.id })}><X size={12} /></button>
            </span>
          ))}
        </div>
      </>}
      <p className="lab-label rl-gap">Sends to</p>
      <button type="button" className="rs-dest" onClick={(event) => open("dest", event.currentTarget)}>{handTo ? destinationName(handTo) : `${bot.name}'s own chat`}</button>
      <div className="rs-on">
        <Switch on={routine.enabled} label="On" onChange={(on) => dispatch({ type: "enabled", id: routine.id, on })} />
        <span>{routine.enabled ? "On" : "Paused after 3 failed runs"}</span>
      </div>
      <p className="rs-steps">Steps in this chain <span className="rs-steps-count"><Swap text={`${stepsOf(routines, routine.id)} of ${MAX_CHAIN_HOPS}`} mode="roll" /></span></p>
      {menu?.kind === "reads" && (
        <Popover anchor={menu} label="Read from another routine" onClose={() => setMenu(null)}>
          <p className="lab-label lab-popover-label">Read its latest report first</p>
          {routines.filter((one) => one.id !== routine.id).map((one) => {
            const problem = linkProblem(routines, "reads", one.id, routine.id);
            return (
              <button key={one.id} type="button" className="lab-menu-row" disabled={Boolean(problem)} onClick={() => {
                dispatch({ type: "link", kind: "reads", from: one.id, to: routine.id });
                setMenu(null);
                onLinked(`reads:${one.id}:${routine.id}`);
                say(`${bot.name} now reads ${one.name} first`);
              }}>
                <BotMark botId={one.botId} size={16} /><span className="lab-menu-text">{one.name}</span>
                {problem && <span className="lab-menu-why">{problem}</span>}
              </button>
            );
          })}
        </Popover>
      )}
      {menu?.kind === "dest" && (
        <Popover anchor={menu} label="Send its report to" onClose={() => setMenu(null)}>
          <button type="button" className="lab-menu-row" onClick={() => { dispatch({ type: "handTo", id: routine.id, to: null }); setMenu(null); }}>
            <BotMark botId={routine.botId} size={16} /><span className="lab-menu-text">{bot.name}'s own chat</span>
          </button>
          {DESTINATIONS.filter((to) => !("botId" in to && to.botId === routine.botId)).map((to) => (
            <button key={destinationKey(to)} type="button" className="lab-menu-row" onClick={() => {
              dispatch({ type: "handTo", id: routine.id, to });
              setMenu(null);
              onLinked(`hands:${routine.id}:${destinationKey(to)}`);
              say(`${routine.name} now goes to ${destinationName(to)}`);
            }}>
              {"botId" in to ? <BotMark botId={to.botId} size={16} /> : <span className="lab-room-dot" />}
              <span className="lab-menu-text">{destinationName(to)}</span>
            </button>
          ))}
        </Popover>
      )}
    </aside>
  );
}
