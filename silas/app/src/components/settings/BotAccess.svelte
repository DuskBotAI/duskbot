<script lang="ts">
  import { app } from "../../lib/state.svelte";
  import BotAvatar from "../BotAvatar.svelte";
  import Icon from "../Icon.svelte";

  /**
   * `emptyMeans` says what an empty list grants: connectors give every bot access, vault logins none.
   */
  let {
    botIds,
    onChange,
    emptyMeans,
    disabled = false,
  }: { botIds: string[]; onChange: (botIds: string[]) => void; emptyMeans: "all" | "none"; disabled?: boolean } = $props();

  const empty = $derived(botIds.length === 0);

  function toggle(botId: string) {
    onChange(botIds.includes(botId) ? botIds.filter((id) => id !== botId) : [...botIds, botId]);
  }
</script>

<div class="access" role="group" aria-label="Bots with access">
  {#if emptyMeans === "all"}
    <button type="button" class="chip lead" class:on={empty} aria-pressed={empty} {disabled} onclick={() => onChange([])}>
      <Icon name="users" size={14} />
      All bots
    </button>
  {:else}
    <button type="button" class="chip lead" class:none={empty} aria-pressed={empty} {disabled} onclick={() => onChange([])}>
      <Icon name="lock" size={13} />
      No bots
    </button>
  {/if}
  {#each app.workspace.bots as bot (bot.id)}
    {@const on = botIds.includes(bot.id)}
    <button type="button" class="chip" class:on aria-pressed={on} {disabled} onclick={() => toggle(bot.id)}>
      <BotAvatar index={app.avatars.get(bot.id) ?? 0} size={18} motion="still" ring={false} />
      {bot.name}
      {#if on}<Icon name="check" size={12} stroke={2.6} />{/if}
    </button>
  {/each}
</div>

<style>
  .access {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 30px;
    padding: 0 11px 0 6px;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--bg);
    font-size: 12.5px;
    color: var(--soft);
    transition:
      background 0.15s,
      border-color 0.15s,
      color 0.15s;
  }

  .chip.lead {
    padding-left: 10px;
  }

  .chip:hover:not(:disabled) {
    border-color: #3d4353;
    color: var(--text);
  }

  .chip.on {
    border-color: rgba(91, 228, 155, 0.55);
    background: var(--accent-soft);
    color: var(--text);
  }

  .chip.on :global(svg) {
    color: var(--accent);
  }

  .chip.none {
    border-color: rgba(243, 187, 121, 0.45);
    background: var(--warn-soft);
    color: var(--text);
  }

  .chip.none :global(svg) {
    color: var(--warn);
  }
</style>
