<script lang="ts">
  import { parseRow } from "../lib/rooms.svelte";
  import { app } from "../lib/state.svelte";
  import type { Bot, Message } from "../lib/types";
  import BotAvatar from "./BotAvatar.svelte";
  import Icon from "./Icon.svelte";

  let { message, members, fresh = false }: { message: Message; members: Bot[]; fresh?: boolean } = $props();

  let open = $state(false);
  const row = $derived(parseRow(message, members));
  const long = $derived(row.text.length > 90 || row.text.includes("\n"));
</script>

{#if row.kind === "room_note" || !row.from || !row.to}
  <div class="note" class:enter={fresh} role="note">
    <Icon name="users" size={12} />
    <span>{row.text}</span>
  </div>
{:else}
  <div class="handoff" class:enter={fresh} class:ask={row.kind === "ask"}>
    <button
      class="line"
      aria-expanded={long ? open : undefined}
      disabled={!long}
      onclick={() => (open = !open)}
      title={long && !open ? row.text : undefined}
    >
      <span class="pair">
        <BotAvatar index={app.avatars.get(row.from.id) ?? 0} size={18} motion="still" ring={false} />
        <span class="name">{row.from.name}</span>
        <span class="arrow" aria-label={row.kind === "ask" ? "asked" : "handed to"}>{row.kind === "ask" ? "asked" : "→"}</span>
        <BotAvatar index={app.avatars.get(row.to.id) ?? 0} size={18} motion="still" ring={false} />
        <span class="name">{row.to.name}</span>
      </span>
      <span class="task" class:open>{row.text}</span>
      {#if long}<span class="chev" class:turned={open}><Icon name="chevron-right" size={12} /></span>{/if}
    </button>
  </div>
{/if}

<style>
  .handoff {
    margin: -8px 0 -8px 42px;
  }

  .line {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    width: 100%;
    min-height: 30px;
    padding: 5px 10px 5px 8px;
    margin-left: -8px;
    border-radius: 10px;
    border: 1px dashed var(--border-strong);
    background: color-mix(in srgb, var(--surface) 55%, transparent);
    text-align: left;
    font-size: 12.5px;
    color: var(--soft);
    cursor: default;
  }

  .line:not(:disabled) {
    cursor: pointer;
  }

  .line:not(:disabled):hover {
    border-color: var(--hover-border);
    color: var(--text);
  }

  .line:disabled {
    opacity: 1;
  }

  .pair {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex: none;
    min-height: 20px;
  }

  .name {
    font-weight: 600;
    color: var(--text);
  }

  .arrow {
    color: var(--accent);
    font-weight: 600;
    padding: 0 1px;
  }

  .ask .arrow {
    color: var(--warn);
    font-weight: 500;
  }

  .task {
    flex: 1;
    min-width: 0;
    padding-top: 1px;
    line-height: 1.45;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .task.open {
    white-space: pre-wrap;
    user-select: text;
  }

  .chev {
    display: grid;
    padding-top: 3px;
    color: var(--faint);
    transition: transform 0.15s var(--ease);
  }

  .chev.turned {
    transform: rotate(90deg);
  }

  .note {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    margin: -6px 0;
    font-size: 12px;
    color: var(--muted);
  }

  .enter {
    animation: enter 0.26s var(--ease);
  }

  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
  }
</style>
