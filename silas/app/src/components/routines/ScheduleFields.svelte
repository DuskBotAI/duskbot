<script lang="ts">
  import { WEEKDAYS } from "../../lib/routines.svelte";
  import type { RoutineSchedule, Weekday } from "../../lib/types";

  let { schedule, onChange }: { schedule: RoutineSchedule; onChange: (next: RoutineSchedule) => void } = $props();

  type Kind = RoutineSchedule["kind"];
  const KINDS: { id: Kind; label: string }[] = [
    { id: "daily", label: "Days" },
    { id: "interval", label: "Every" },
    { id: "monthly", label: "Monthly" },
    { id: "once", label: "Once" },
    { id: "cron", label: "Cron" },
  ];
  const ALL_DAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

  const pad = (n: number) => String(n).padStart(2, "0");

  function tomorrowAt(time: string): number {
    const date = new Date(Date.now() + 86_400_000);
    const [h, m] = time.split(":").map(Number);
    date.setHours(h, m, 0, 0);
    return date.getTime();
  }

  function localInput(ms: number): string {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function switchKind(kind: Kind) {
    if (kind === schedule.kind) return;
    const timezone = schedule.timezone;
    const time = schedule.kind === "daily" ? (schedule.times[0] ?? "08:00") : schedule.kind === "monthly" ? schedule.time : "09:00";
    const next: Record<Kind, RoutineSchedule> = {
      daily: { kind: "daily", times: [time], days: ["mon", "tue", "wed", "thu", "fri"], timezone },
      interval: { kind: "interval", every_minutes: 120, window: null, timezone },
      monthly: { kind: "monthly", day: 1, time, timezone },
      once: { kind: "once", at: tomorrowAt(time), timezone },
      cron: { kind: "cron", expr: "0 8 * * 1-5", timezone },
    };
    onChange(next[kind]);
  }

  const has = (days: Weekday[], day: Weekday) => days.length === 0 || days.includes(day);

  function toggleDay(chosen: Weekday[], day: Weekday): Weekday[] {
    const days = chosen.length ? chosen : ALL_DAYS;
    const next = days.includes(day) ? days.filter((d) => d !== day) : [...days, day];
    return ALL_DAYS.filter((d) => next.includes(d));
  }

  function times(text: string): string[] {
    return text
      .split(/[,\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);
  }

  const unit = $derived(schedule.kind === "interval" && schedule.every_minutes % 60 === 0 ? "hours" : "minutes");
  const amount = $derived(schedule.kind === "interval" ? (unit === "hours" ? schedule.every_minutes / 60 : schedule.every_minutes) : 0);

  function setEvery(value: number, nextUnit: string) {
    if (schedule.kind !== "interval") return;
    const minutes = Math.max(1, Math.round(value)) * (nextUnit === "hours" ? 60 : 1);
    onChange({ ...schedule, every_minutes: minutes });
  }
</script>

<div class="fields">
  <div class="kinds" role="radiogroup" aria-label="Kind of schedule">
    {#each KINDS as kind (kind.id)}
      <button role="radio" aria-checked={schedule.kind === kind.id} class:on={schedule.kind === kind.id} onclick={() => switchKind(kind.id)}>
        {kind.label}
      </button>
    {/each}
  </div>

  {#if schedule.kind === "daily"}
    {@const current = schedule}
    <div class="days" aria-label="Days">
      {#each WEEKDAYS as day (day.id)}
        <button class="day" class:on={has(current.days, day.id)} aria-pressed={has(current.days, day.id)} onclick={() => onChange({ ...current, days: toggleDay(current.days, day.id) })}>
          {day.short}
        </button>
      {/each}
    </div>
    <label class="field">
      <span>At</span>
      <input class="input" value={current.times.join(", ")} placeholder="08:00, 17:30" spellcheck="false" onchange={(e) => onChange({ ...current, times: times(e.currentTarget.value) })} />
    </label>
  {:else if schedule.kind === "interval"}
    {@const current = schedule}
    <div class="row">
      <label class="field grow">
        <span>Every</span>
        <input class="input" type="number" min="1" value={amount} onchange={(e) => setEvery(Number(e.currentTarget.value), unit)} />
      </label>
      <label class="field grow">
        <span>Unit</span>
        <select class="input" value={unit} onchange={(e) => setEvery(amount, e.currentTarget.value)}>
          <option value="minutes">minutes</option>
          <option value="hours">hours</option>
        </select>
      </label>
    </div>
    <label class="check">
      <input
        type="checkbox"
        checked={!!current.window}
        onchange={(e) => onChange({ ...current, window: e.currentTarget.checked ? { start: "09:00", end: "17:00", days: ["mon", "tue", "wed", "thu", "fri"] } : null })}
      />
      Only between certain hours
    </label>
    {#if current.window}
      {@const window = current.window}
      <div class="row">
        <label class="field grow">
          <span>From</span>
          <input class="input" type="time" value={window.start} onchange={(e) => onChange({ ...current, window: { ...window, start: e.currentTarget.value } })} />
        </label>
        <label class="field grow">
          <span>Until</span>
          <input class="input" type="time" value={window.end} onchange={(e) => onChange({ ...current, window: { ...window, end: e.currentTarget.value } })} />
        </label>
      </div>
      <div class="days" aria-label="Days">
        {#each WEEKDAYS as day (day.id)}
          <button class="day" class:on={has(window.days, day.id)} aria-pressed={has(window.days, day.id)} onclick={() => onChange({ ...current, window: { ...window, days: toggleDay(window.days, day.id) } })}>
            {day.short}
          </button>
        {/each}
      </div>
    {/if}
  {:else if schedule.kind === "monthly"}
    {@const current = schedule}
    <div class="row">
      <label class="field grow">
        <span>Day of the month</span>
        <input class="input" type="number" min="1" max="31" value={current.day} onchange={(e) => onChange({ ...current, day: Number(e.currentTarget.value) })} />
      </label>
      <label class="field grow">
        <span>At</span>
        <input class="input" type="time" value={current.time} onchange={(e) => onChange({ ...current, time: e.currentTarget.value })} />
      </label>
    </div>
  {:else if schedule.kind === "once"}
    {@const current = schedule}
    <label class="field">
      <span>On</span>
      <input class="input" type="datetime-local" value={localInput(current.at)} onchange={(e) => onChange({ ...current, at: new Date(e.currentTarget.value).getTime(), timezone: "" })} />
    </label>
  {:else}
    {@const current = schedule}
    <label class="field">
      <span>Cron expression</span>
      <input class="input mono" value={current.expr} placeholder="0 8 * * 1-5" spellcheck="false" onchange={(e) => onChange({ ...current, expr: e.currentTarget.value })} />
    </label>
  {/if}

  <label class="field">
    <span>Time zone</span>
    <input
      class="input"
      value={schedule.timezone ?? ""}
      placeholder="This computer’s time zone"
      spellcheck="false"
      onchange={(e) => onChange({ ...schedule, timezone: e.currentTarget.value.trim() || undefined })}
    />
  </label>
</div>

<style>
  .fields {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .kinds {
    display: flex;
    gap: 2px;
    padding: 3px;
    border-radius: 11px;
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .kinds button {
    flex: 1;
    height: 28px;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 550;
    color: var(--muted);
  }

  .kinds button.on {
    background: var(--surface-2);
    color: var(--text);
    box-shadow: inset 0 0 0 1px var(--border-strong);
  }

  .days {
    display: flex;
    gap: 5px;
  }

  .day {
    flex: 1;
    height: 30px;
    border-radius: 9px;
    border: 1px solid var(--border-strong);
    font-size: 12px;
    font-weight: 550;
    color: var(--muted);
  }

  .day.on {
    border-color: rgba(91, 228, 155, 0.45);
    background: var(--accent-soft);
    color: var(--accent);
  }

  .row {
    display: flex;
    gap: 10px;
  }

  .grow {
    flex: 1;
    min-width: 0;
  }

  .mono {
    font-family: var(--mono);
    font-size: 13px;
  }
</style>
