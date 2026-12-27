<script lang="ts">
  import { checkIns } from "../../lib/checkIns.svelte";
  import { whenLabel } from "../../lib/routines.svelte";
  import { app } from "../../lib/state.svelte";
  import Icon from "../Icon.svelte";

  let { now }: { now: number } = $props();

  const OFTEN = [
    { hours: 1, label: "Every hour" },
    { hours: 2, label: "Every 2 hours" },
    { hours: 4, label: "Every 4 hours" },
    { hours: 24, label: "Once a day" },
  ];

  const view = $derived(checkIns.view);
  const chat = $derived(app.chat(view?.settings.chatId));

  function hour(value: number): string {
    return new Date(2026, 0, 1, value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
</script>

{#if view}
  {@const settings = view.settings}
  <p class="lede">One bot looks at your calendar, recent email and chats now and then. If something is worth your time, it suggests what it could do. If not, it stays quiet.</p>

  {#if !checkIns.bots.length}
    <p class="note">No bot can check in yet. Its AI connection has to be able to use tools.</p>
  {:else}
    <div class="fields">
      <label class="toggle">
        <span><strong>Check in on me</strong></span>
        <input type="checkbox" class="switch" checked={settings.enabled} onchange={(e) => checkIns.set({ enabled: e.currentTarget.checked })} />
      </label>
      <label class="toggle">
        <span><strong>Bot</strong></span>
        <select class="input" value={checkIns.bot?.id ?? checkIns.bots[0].id} onchange={(e) => checkIns.set({ botId: e.currentTarget.value })}>
          {#each checkIns.bots as bot (bot.id)}<option value={bot.id}>{bot.name}</option>{/each}
        </select>
      </label>
      <label class="toggle">
        <span><strong>How often</strong></span>
        <select class="input" value={String(settings.everyHours)} onchange={(e) => checkIns.set({ everyHours: Number(e.currentTarget.value) })}>
          {#each OFTEN as often (often.hours)}<option value={String(often.hours)}>{often.label}</option>{/each}
        </select>
      </label>
      <div class="toggle">
        <span><strong>Between</strong></span>
        <div class="hours">
          <select class="input" aria-label="From" value={String(settings.fromHour)} onchange={(e) => checkIns.set({ fromHour: Number(e.currentTarget.value) })}>
            {#each { length: 24 }, h (h)}<option value={String(h)}>{hour(h)}</option>{/each}
          </select>
          <span>and</span>
          <select class="input" aria-label="Until" value={String(settings.toHour)} onchange={(e) => checkIns.set({ toHour: Number(e.currentTarget.value) })}>
            {#each { length: 24 }, h (h)}<option value={String(h + 1)}>{h === 23 ? "midnight" : hour(h + 1)}</option>{/each}
          </select>
        </div>
      </div>
      <label class="toggle">
        <span><strong>Weekdays only</strong></span>
        <input type="checkbox" class="switch" checked={settings.weekdaysOnly} onchange={(e) => checkIns.set({ weekdaysOnly: e.currentTarget.checked })} />
      </label>
    </div>

    <div class="last" class:bad={view.last && !view.last.ok} aria-live="polite">
      <div>
        {#if view.running}
          <p>Looking now…</p>
        {:else if view.last}
          <p>{view.last.note}</p>
          <p class="note">Checked: {whenLabel(view.last.at, Math.max(now, view.last.at))}{#if view.nextAt}{" · "}Next: {whenLabel(view.nextAt, now)}{/if}</p>
        {:else}
          <p>{view.nextAt ? `First check: ${whenLabel(view.nextAt, now)}` : "It hasn't checked in yet."}</p>
        {/if}
      </div>
      {#if chat}<button class="btn small ghost" onclick={() => app.openChat(chat)}><Icon name="chat" size={13} /> Open chat</button>{/if}
      <button class="btn small" disabled={view.running} onclick={() => checkIns.now()}><Icon name="play" size={12} /> Check now</button>
    </div>

    <p class="note">
      It reads your Google calendar, email and files without asking each time, if you connected them for this bot. It can't send, change or
      delete anything: a suggestion only starts when you press the button. Each check uses the bot's AI account, and Silas has to be running.
    </p>
  {/if}
{/if}

<style>
  .lede {
    max-width: 560px;
    margin: 0 0 16px;
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--soft);
  }

  .note {
    max-width: 560px;
    margin: 0;
    line-height: 1.55;
  }

  .fields {
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-width: 560px;
  }

  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    min-height: 36px;
    font-size: 13.5px;
  }

  .toggle > select,
  .hours {
    width: min(280px, 65%);
  }

  .hours {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--muted);
  }

  .hours select {
    flex: 1;
    min-width: 0;
    padding-inline: 10px 24px;
    background-position: right 8px center;
  }

  .last {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    max-width: 560px;
    margin: 20px 0 16px;
    padding: 12px 14px;
    border-radius: var(--r-md);
    border: 1px solid var(--border-strong);
    background: var(--surface);
  }

  .last > div {
    flex: 1 1 200px;
    min-width: 0;
  }

  .last p {
    margin: 0;
    font-size: 13px;
    overflow-wrap: anywhere;
  }

  .last .note {
    margin-top: 3px;
    font-size: 12px;
  }

  .last.bad p:first-child {
    color: var(--danger);
  }
</style>
