import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { Routine, RoutineSchedule } from "../../../shared/routines";
import { Plus, Webhook, X } from "../../icons";
import { BOTS, NOW, WEBHOOK_TRIGGERS, botOf } from "../shop-lab-data";
import {
  DAY, DESTINATIONS, MAX_CHAIN_HOPS, WEEK, WEEK_START, clock, destinationKey, destinationName, isRunning, linkProblem, linksOf,
  occurrences, stepsOf, useRoutines, weekdayAt, WEEKDAY_LONG, type Link,
} from "./data";
import { BotMark, Popover, Swap, Switch, WhenEditor, botStyle, useAfterLine, useSpring } from "./parts";

const TOP = 40;
const HEAD = 34;
const LINE = 36;
const GAP = 14;
const DAY_NAMES = ["Mon 30", "Tue 1", "Wed 2", "Thu 3", "Fri 4", "Sat 5", "Sun 6"];

interface Lane { routine: Routine; y: number }

export function Score() {
  const [routines, dispatch] = useRoutines();
  const [selected, setSelected] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [after, say] = useAfterLine();
  const scroller = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  const labelWidth = width < 600 ? 112 : 196;
  const laneWidth = Math.max(width - labelWidth - 24, 7 * 112);
  const xOf = (at: number) => ((at - WEEK_START) / WEEK) * laneWidth;

  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setWidth(node.clientWidth));
    observer.observe(node);
    setWidth(node.clientWidth);
    if (node.clientWidth < 600) requestAnimationFrame(() => { node.scrollLeft = 112 + ((NOW - WEEK_START) / WEEK) * 7 * 112 - 160; });
    return () => observer.disconnect();
  }, []);

  const { groups, lanes, height } = useMemo(() => {
    let y = TOP;
    const lanes: Lane[] = [];
    const groups = BOTS.map((bot, index) => {
      const own = routines.filter((routine) => routine.botId === bot.id);
      const top = y;
      y += HEAD;
      for (const routine of own) { lanes.push({ routine, y: y + LINE / 2 }); y += LINE; }
      y += GAP;
      return { bot, top, index, own };
    }).filter((group) => group.own.length);
    return { groups, lanes, height: y + 8 };
  }, [routines]);
  const laneOf = (id: string) => lanes.find((lane) => lane.routine.id === id);

  const [drag, setDrag] = useState<{ id: string; live: string } | null>(null);
  const [offset, setOffset, springOffset] = useSpring(0);
  const [settling, setSettling] = useState<string | null>(null);
  const shiftOf = (id: string) => (drag?.id === id || settling === id ? offset : 0);

  const notes = (routine: Routine) => occurrences(routines, routine).map((one) => ({ ...one, x: xOf(one.at) + (one.tick ? 0 : shiftOf(routine.id)) }));

  const ties = (() => {
    const result: Array<{ link: Link; key: string; d: string; mid: { x: number; y: number }; label: string; end?: { x: number; y: number; label: string } }> = [];
    for (const link of linksOf(routines)) {
      const from = laneOf(link.from);
      if (!from) continue;
      const fromNotes = notes(from.routine);
      const key = `${link.kind}:${link.from}:${link.to}`;
      if (link.kind === "hands") {
        const source = fromNotes.find((one) => !one.tick) ?? fromNotes.at(-1);
        if (!source) continue;
        const room = link.to.startsWith("room:");
        const botLane = room ? null : lanes.find((lane) => lane.routine.botId === link.to.slice(4));
        const x1 = source.x;
        const y1 = from.y;
        const x2 = x1 + 64;
        const y2 = botLane ? botLane.y : y1 - 14;
        const name = room ? "Shop standup" : botOf(link.to.slice(4)).name;
        result.push({ link, key, d: curve(x1, y1, x2, y2), mid: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, label: "", end: { x: x2, y: y2, label: `hands to ${name}` } });
        continue;
      }
      const to = laneOf(link.to);
      if (!to) continue;
      const toNotes = notes(to.routine);
      const target = toNotes.find((one) => one.at >= NOW) ?? toNotes.at(-1);
      if (!target) continue;
      const source = [...fromNotes].reverse().find((one) => one.at <= target.at) ?? fromNotes[0];
      if (!source) continue;
      const x1 = source.x;
      const y1 = from.y;
      const x2 = target.x;
      const y2 = to.y;
      const short = Math.abs(x2 - x1) < 80;
      result.push({ link, key, d: curve(x1, y1, x2, y2), mid: short ? { x: Math.min(x1, x2) - 36, y: (y1 + y2) / 2 } : midOf(x1, y1, x2, y2), label: link.kind === "reads" ? "reads" : "after" });
    }
    return result;
  })();

  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>, routine: Routine, at: number) => {
    if (event.button !== 0) return;
    const schedule = routine.schedule;
    const draggable = schedule.type === "daily" && !routine.chain?.after?.length;
    const element = event.currentTarget;
    const startX = event.clientX;
    let moved = false;
    let last = { x: event.clientX, t: performance.now(), v: 0 };
    const baseX = xOf(at);
    const dayStart = WEEK_START + Math.floor((at - WEEK_START) / DAY) * DAY;
    const timeAt = (dx: number) => {
      const t = WEEK_START + ((baseX + dx) / laneWidth) * WEEK;
      if (schedule.type === "daily" && schedule.weekdays.length === 1) {
        const clamped = Math.min(WEEK_START + WEEK - 15 * 60_000, Math.max(WEEK_START, t));
        const day = Math.floor((clamped - WEEK_START) / DAY);
        return { day, minutes: Math.round((clamped - WEEK_START - day * DAY) / 60_000) };
      }
      return { day: Math.floor((dayStart - WEEK_START) / DAY), minutes: Math.round(Math.min(DAY - 60_000, Math.max(0, t - dayStart)) / 60_000) };
    };
    const move = (next: PointerEvent) => {
      const dx = next.clientX - startX;
      if (!moved && Math.abs(dx) < 4) return;
      if (!draggable) return;
      if (!moved) { moved = true; element.setPointerCapture(next.pointerId); setSettling(null); }
      const now = performance.now();
      last = { x: next.clientX, t: now, v: ((next.clientX - last.x) / Math.max(1, now - last.t)) * 16.67 };
      const { minutes } = timeAt(dx);
      setOffset(dx);
      setDrag({ id: routine.id, live: clock(minutes) });
    };
    const up = (next: PointerEvent) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      if (!moved || schedule.type !== "daily") { setSelected(routine.id); return; }
      const dx = next.clientX - startX;
      const { day, minutes } = timeAt(dx);
      const snapped = Math.min(1425, Math.round(minutes / 15) * 15);
      const weekdays = schedule.weekdays.length === 1 ? [(day + 1) % 7] : schedule.weekdays;
      const nextSchedule: RoutineSchedule = { ...schedule, time: clock(snapped), weekdays };
      const snappedX = xOf(WEEK_START + day * DAY + snapped * 60_000);
      const current = baseX + dx;
      dispatch({ type: "schedule", id: routine.id, schedule: nextSchedule });
      setDrag(null);
      setSettling(routine.id);
      setOffset(current - snappedX);
      const velocity = performance.now() - last.t < 90 ? last.v * 0.6 : 0;
      springOffset(0, velocity);
      setSelected(routine.id);
      say(`${routine.name} now runs ${weekdays.length === 1 ? ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][weekdays[0]!] : "each day"} at ${clock(snapped)}`);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  };

  const selectedRoutine = routines.find((routine) => routine.id === selected) ?? null;
  const onCount = routines.filter((routine) => routine.enabled).length;
  const nowX = xOf(NOW);

  return (
    <div className="rs" data-sheet={selectedRoutine ? "" : undefined} style={{ "--head": `${HEAD}px`, "--line": `${LINE}px` } as CSSProperties}>
      <header className="rs-head">
        <div>
          <h1 className="rs-title">This week</h1>
          <p className="rs-sub">{onCount} of {routines.length} routines on. Drag a note to move it.</p>
        </div>
        {after}
      </header>
      <div ref={scroller} className="rs-scroll" onPointerDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
        <div className="rs-sheet-area" style={{ width: labelWidth + laneWidth + 16, height }}>
          <div className="rs-lanes" style={{ left: labelWidth, width: laneWidth, height }}>
            <div className="rs-past" style={{ width: nowX }} />
            {DAY_NAMES.map((name, day) => (
              <div key={name} className="rs-day" style={{ left: (day / 7) * laneWidth, width: laneWidth / 7 }} data-today={day === 2 ? "" : undefined}>
                <span className="rs-day-name">{name}</span>
              </div>
            ))}
            {lanes.map((lane) => {
              const { routine } = lane;
              const paused = !routine.enabled;
              const color = `var(--identity-${botOf(routine.botId).color})`;
              const schedule = routine.schedule;
              const windowed = schedule.type === "interval" && schedule.window ? schedule : null;
              const own = notes(routine);
              const firstNote = own.findIndex((one) => !one.tick);
              return (
                <div key={routine.id} className="rs-line" style={{ top: lane.y, "--bot": color } as CSSProperties} data-paused={paused ? "" : undefined} data-selected={selected === routine.id ? "" : undefined}>
                  {windowed && [0, 1, 2, 3, 4].map((day) => {
                    const [sh, sm] = windowed.window!.start.split(":").map(Number) as [number, number];
                    const [eh, em] = windowed.window!.end.split(":").map(Number) as [number, number];
                    const left = xOf(WEEK_START + day * DAY + (sh * 60 + sm) * 60_000);
                    return <span key={day} className="rs-window" style={{ left, width: xOf(WEEK_START + day * DAY + (eh * 60 + em) * 60_000) - left }} />;
                  })}
                  {paused && <span className="rs-strike" />}
                  {WEBHOOK_TRIGGERS.some((hook) => hook.startsRoutine === routine.id) && (
                    <span className="rs-hook" title="Also starts when Stripe sends a payment" aria-label="Also starts when Stripe sends a payment"><Webhook size={12} /></span>
                  )}
                  {own.map((one, index) => {
                    const running = one.tick && isRunning(routine.id) && one.at <= NOW && one.at > NOW - 30 * 60_000;
                    if (one.tick) return <span key={index} className="rs-tick" data-past={one.at < NOW ? "" : undefined} data-running={running ? "" : undefined} style={{ left: one.x }} />;
                    const live = drag?.id === routine.id;
                    const time = live ? drag.live : new Date(one.at).toTimeString().slice(0, 5);
                    return (
                      <button
                        key={index}
                        type="button"
                        className="rs-note"
                        data-score-note={routine.id}
                        data-past={one.at < NOW ? "" : undefined}
                        data-dragging={live ? "" : undefined}
                        style={{ left: one.x }}
                        aria-label={`${routine.name}, ${WEEKDAY_LONG[weekdayAt(one.at)]} at ${time}`}
                        onPointerDown={(event) => startDrag(event, routine, one.at)}
                        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(routine.id); } }}
                      >
                        {index === firstNote && <span className="rs-note-time"><Swap text={time} mode="roll" still={live} />{paused && <span className="rs-reason"> Paused after 3 failed runs: {routine.pausedFor?.by === "failures" ? routine.pausedFor.error : "it stopped"}</span>}</span>}
                      </button>
                    );
                  })}
                  {routine.schedule.type === "cron" && <span className="rs-next">next 1 Jan</span>}
                </div>
              );
            })}
            <svg className="rs-ties" width={laneWidth} height={height} aria-hidden="true">
              {ties.map((tie) => {
                const mine = selected && (tie.link.from === selected || tie.link.to === selected);
                return (
                  <g key={tie.key} data-mine={mine ? "" : undefined} className={fresh === tie.key ? "rs-tie rs-tie-fresh" : "rs-tie"}>
                    <path d={tie.d} pathLength={1} />
                    {tie.end && <circle cx={tie.end.x} cy={tie.end.y} r={2.5} />}
                  </g>
                );
              })}
            </svg>
            {ties.map((tie) => tie.end
              ? <span key={tie.key} className="rs-tie-label rs-tie-end" style={{ left: tie.end.x + 6, top: tie.end.y }}>{tie.end.label}</span>
              : <span key={tie.key} className="rs-tie-label" style={{ left: tie.mid.x, top: tie.mid.y }} data-fresh={fresh === tie.key ? "" : undefined}>{tie.label}</span>)}
            <span className="rs-now" style={{ left: nowX }}><span className="rs-now-label">Now</span></span>
          </div>
          <div className="rs-labels" style={{ width: labelWidth, height }}>
            {groups.map((group) => (
              <div key={group.bot.id} className="rs-group" style={{ top: group.top, "--i": group.index } as CSSProperties}>
                <div className="rs-bot"><BotMark botId={group.bot.id} size={18} /><span>{group.bot.name}</span></div>
                {group.own.map((routine) => (
                  <button key={routine.id} type="button" className="rs-routine-name" data-selected={selected === routine.id ? "" : undefined} data-paused={routine.enabled ? undefined : ""} onClick={() => setSelected(routine.id)}>
                    {routine.name}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      {selectedRoutine && (
        <ScoreSheet
          key={selectedRoutine.id}
          routine={selectedRoutine}
          routines={routines}
          dispatch={dispatch}
          onClose={() => setSelected(null)}
          onLinked={(key, text) => { setFresh(key); say(text); }}
        />
      )}
    </div>
  );
}

function curve(x1: number, y1: number, x2: number, y2: number) {
  const reach = Math.max(36, Math.abs(x2 - x1) * 0.45);
  return `M ${x1} ${y1} C ${x1 + reach} ${y1}, ${x2 - reach} ${y2}, ${x2} ${y2}`;
}
const midOf = (x1: number, y1: number, x2: number, y2: number) => ({ x: (x1 + x2) / 2, y: (y1 + y2) / 2 });

function ScoreSheet({ routine, routines, dispatch, onClose, onLinked }: {
  routine: Routine;
  routines: Routine[];
  dispatch: ReturnType<typeof useRoutines>[1];
  onClose: () => void;
  onLinked: (key: string, text: string) => void;
}) {
  const [menu, setMenu] = useState<null | { kind: "link" | "dest"; x: number; bottom: number }>(null);
  const sheet = useRef<HTMLElement>(null);
  const bot = botOf(routine.botId);
  const readFrom = routine.chain?.readFrom ?? [];
  const runsAfter = routine.chain?.after ?? [];
  const handTo = routine.chain?.handTo;
  const steps = stepsOf(routines, routine.id);
  const hook = WEBHOOK_TRIGGERS.find((one) => one.startsRoutine === routine.id);
  const open = (kind: "link" | "dest", button: HTMLElement) => {
    const box = button.getBoundingClientRect();
    const host = sheet.current!.getBoundingClientRect();
    setMenu({ kind, x: Math.min(box.left - host.left, host.width - 280), bottom: host.bottom - box.top + 6 });
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "Escape" && !menu) onClose(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [menu, onClose]);
  const name = (id: string) => routines.find((one) => one.id === id)?.name ?? id;

  return (
    <section ref={sheet} className="rs-panel" aria-label={`${routine.name} settings`} style={botStyle(routine.botId)}>
      <button type="button" className="lab-icon-button rs-close" aria-label="Close" onClick={onClose}><X size={14} /></button>
      <div className="rs-panel-col">
        <p className="lab-label"><BotMark botId={routine.botId} size={16} /> {bot.name}</p>
        <input className="rs-name" aria-label="Routine name" value={routine.name} onChange={(event) => dispatch({ type: "edit", id: routine.id, patch: { name: event.target.value } })} />
        <textarea className="rs-prompt" aria-label="What it does" rows={3} value={routine.prompt} onChange={(event) => dispatch({ type: "edit", id: routine.id, patch: { prompt: event.target.value } })} />
      </div>
      <div className="rs-panel-col">
        <p className="lab-label">When</p>
        <WhenEditor routine={routine} onChange={(schedule) => dispatch({ type: "schedule", id: routine.id, schedule })} />
        {hook && <p className="lab-when-note">Also starts when {hook.source} sends a payment.</p>}
        <div className="rs-on">
          <Switch on={routine.enabled} label="On" onChange={(on) => dispatch({ type: "enabled", id: routine.id, on })} />
          <span>{routine.enabled ? "On" : routine.pausedFor?.by === "failures" ? "Paused after 3 failed runs" : "Off"}</span>
        </div>
      </div>
      <div className="rs-panel-col">
        <p className="lab-label">Reads first</p>
        <div className="rs-chips">
          {readFrom.map((id) => <Chip key={id} routineId={id} text={name(id)} routines={routines} onRemove={() => dispatch({ type: "unlink", kind: "reads", from: id, to: routine.id })} />)}
          <button type="button" className="rs-add" data-score-add-link onClick={(event) => open("link", event.currentTarget)}><Plus size={14} />Add a link</button>
        </div>
        {runsAfter.length > 0 && <>
          <p className="lab-label">Runs after</p>
          <div className="rs-chips">
            {runsAfter.map((id) => <Chip key={id} routineId={id} text={name(id)} routines={routines} onRemove={() => dispatch({ type: "unlink", kind: "after", from: id, to: routine.id })} />)}
          </div>
        </>}
        <p className="lab-label">Sends to</p>
        <button type="button" className="rs-dest" onClick={(event) => open("dest", event.currentTarget)}>{handTo ? destinationName(handTo) : `${bot.name}'s chat`}</button>
        <p className="rs-steps">Steps in this chain <span className="rs-steps-count"><Swap text={`${steps} of ${MAX_CHAIN_HOPS}`} mode="roll" /></span></p>
      </div>
      {menu?.kind === "link" && (
        <Popover anchor={menu} label="Read from another routine" onClose={() => setMenu(null)}>
          <p className="lab-label lab-popover-label">Read its latest report first</p>
          {routines.filter((one) => one.id !== routine.id).map((one) => {
            const problem = linkProblem(routines, "reads", one.id, routine.id);
            return (
              <button key={one.id} type="button" className="lab-menu-row" disabled={Boolean(problem)} data-score-candidate={one.id}
                onClick={() => {
                  dispatch({ type: "link", kind: "reads", from: one.id, to: routine.id });
                  setMenu(null);
                  onLinked(`reads:${one.id}:${routine.id}`, `${bot.name} now reads ${one.name} first`);
                }}>
                <BotMark botId={one.botId} size={16} />
                <span className="lab-menu-text">{one.name}</span>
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
            <button key={destinationKey(to)} type="button" className="lab-menu-row" onClick={() => { dispatch({ type: "handTo", id: routine.id, to }); setMenu(null); onLinked(`hands:${routine.id}:${destinationKey(to)}`, `${routine.name} now goes to ${destinationName(to)}`); }}>
              {"botId" in to ? <BotMark botId={to.botId} size={16} /> : <span className="lab-room-dot" />}
              <span className="lab-menu-text">{destinationName(to)}</span>
            </button>
          ))}
        </Popover>
      )}
    </section>
  );
}

function Chip({ routineId, text, routines, onRemove }: { routineId: string; text: string; routines: Routine[]; onRemove: () => void }) {
  const owner = routines.find((one) => one.id === routineId)?.botId ?? "";
  return (
    <span className="rs-chip" style={botStyle(owner)}>
      <span className="rs-chip-dot" />{text}
      <button type="button" className="rs-chip-x" aria-label={`Stop reading ${text}`} onClick={onRemove}><X size={12} /></button>
    </span>
  );
}
