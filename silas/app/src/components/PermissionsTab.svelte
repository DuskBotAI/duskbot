<script lang="ts" module>
  import type { Autonomy } from "../lib/types";

  /** `summary` names the choice in the bot panel's list. */
  export const AUTONOMY: Record<Autonomy, { label: string; summary: string; detail: string }> = {
    ask_every_time: {
      label: "Always ask me",
      summary: "Asks before every step",
      detail: "You approve every step, even when it only looks something up in its memory.",
    },
    ask_for_risky: {
      label: "Ask before changes",
      summary: "Asks before it changes things",
      detail: "It reads and remembers on its own. Anything that changes your chats, routines or browser waits for you.",
    },
    run_alone: {
      label: "Don’t ask me",
      summary: "Works without asking",
      detail: "It still asks before a command uses the internet or before it first uses an app on this PC. You see each step in the chat.",
    },
  };
</script>

<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { app } from "../lib/state.svelte";
  import type { Bot } from "../lib/types";
  import AllowRules from "./AllowRules.svelte";
  import CheckWork from "./CheckWork.svelte";
  import ManageChats from "./ManageChats.svelte";
  import RunCommands from "./RunCommands.svelte";
  import UseApps from "./UseApps.svelte";

  let { bot }: { bot: Bot } = $props();

  const options = Object.entries(AUTONOMY) as [Autonomy, (typeof AUTONOMY)[Autonomy]][];

  async function choose(autonomy: Autonomy) {
    if (autonomy === bot.autonomy) return;
    try {
      app.upsertBot(await api.botUpdate({ botId: bot.id, autonomy }));
      app.toast("Saved. Applies from the next message.");
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }
</script>

{#if !app.usesTools(bot.connection.provider)}
  {@const client = app.providerStatus(bot.connection.provider)}
  <p class="note">
    {client?.available ? "Update" : "Install"} {client?.client} to let {bot.name} do things for you. Until then it can only chat.
  </p>
{:else}
  <p class="note">When {bot.name} does something for you, should it ask first?</p>
  <div class="autonomy" role="radiogroup" aria-label="When to ask you">
    {#each options as [id, option] (id)}
      <button role="radio" aria-checked={bot.autonomy === id} class:on={bot.autonomy === id} onclick={() => choose(id)}>
        <span class="dot"></span>
        <span class="a-text">
          <strong>{option.label}{#if id === "ask_for_risky"}<em>Recommended</em>{/if}</strong>
          <span>{option.detail}</span>
        </span>
      </button>
    {/each}
  </div>
  <AllowRules {bot} />
  <h4>What {bot.name} can do</h4>
  <ManageChats {bot} />
  <RunCommands {bot} />
  <UseApps {bot} />
  <CheckWork {bot} />
{/if}

<style>
  h4 {
    margin: 8px 0 0;
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
  }

  .autonomy {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .autonomy button {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 10px 12px;
    border-radius: 12px;
    border: 1px solid var(--border);
    text-align: left;
    transition:
      border-color 0.15s,
      background 0.15s;
  }

  .autonomy button:hover {
    border-color: var(--border-strong);
  }

  .autonomy button.on {
    border-color: var(--accent-line);
    background: var(--accent-soft);
  }

  .dot {
    flex: none;
    width: 14px;
    height: 14px;
    margin-top: 2px;
    border-radius: 99px;
    border: 1.5px solid var(--border-strong);
    background: var(--bg);
  }

  .on .dot {
    border: 4px solid var(--accent);
  }

  .a-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .a-text strong {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 8px;
    font-size: 13px;
    font-weight: 600;
  }

  em {
    font-style: normal;
    font-size: 11.5px;
    font-weight: 500;
    color: var(--muted);
  }

  .a-text span {
    font-size: 12px;
    line-height: 1.4;
    color: var(--muted);
  }
</style>
