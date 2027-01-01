<script lang="ts">
  import { api, errorText, events } from "../lib/api";
  import { remote } from "../lib/remote";
  import { app } from "../lib/state.svelte";
  import type { AppsStatus, Bot } from "../lib/types";
  import Icon from "./Icon.svelte";
  import ToggleRow from "./ToggleRow.svelte";

  let { bot }: { bot: Bot } = $props();
  let status = $state<AppsStatus | null>(null);
  let saving = $state(false);

  const on = $derived(!!status?.bots.includes(bot.id));
  const allowed = $derived(status?.allowed.filter((entry) => entry.botId === bot.id) ?? []);

  $effect(() => {
    const load = () => api.appsStatus().then((next) => (status = next), () => {});
    void load();
    const listening = events.onAppsChanged(() => void load());
    return () => void listening.then((stop) => stop());
  });

  async function run(step: Promise<AppsStatus>) {
    saving = true;
    try {
      status = await step;
    } catch (error) {
      app.toast(errorText(error), "warn");
    } finally {
      saving = false;
    }
  }
</script>

{#if status?.supported}
  <ToggleRow
    title="Use apps on this PC"
    checked={on}
    disabled={saving || remote.active}
    onchange={(next) => run(api.appsBotSet(bot.id, next))}
  >
    Reads, clicks and types in your apps. It asks before it uses an app for the first time. Press Esc to take back control.
  </ToggleRow>
  {#if allowed.length}
    <ul aria-label="Allowed apps">
      {#each allowed as entry (entry.exe)}
        <li class:off={!on}>
          <span>
            {entry.name}
            <small class="selectable">{entry.exe}</small>
          </span>
          {#if !remote.active}
            <button
              class="btn small ghost"
              disabled={saving}
              aria-label="Remove {entry.name}"
              title="Remove"
              onclick={() => run(api.appsForget(bot.id, entry.exe))}
            >
              <Icon name="x" size={13} />
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  {:else if on}
    <p class="note">No apps allowed yet. {bot.name} asks you when it needs one.</p>
  {/if}
  {#if remote.active}
    <p class="note">Change this on the computer that runs Silas.</p>
  {/if}
{/if}

<style>
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    border: 1px solid var(--border);
    border-radius: var(--r-md);
  }

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 6px 8px 12px;
    font-size: 13px;
  }

  li + li {
    border-top: 1px solid var(--border);
  }

  li span {
    flex: 1;
    min-width: 0;
  }

  li small {
    display: block;
    font-size: 11.5px;
    overflow-wrap: anywhere;
  }

  .off span {
    opacity: 0.6;
  }
</style>
