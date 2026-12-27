<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "./Icon.svelte";

  let {
    query = $bindable(),
    count,
    at,
    onStep,
    onClose,
  }: { query: string; count: number; /** From 1, oldest first; 0 for no match. */ at: number; onStep: (by: 1 | -1) => void; onClose: () => void } = $props();

  let field = $state<HTMLInputElement>();

  onMount(() => field?.focus());

  export function focus() {
    field?.focus();
    field?.select();
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      onStep(event.shiftKey ? 1 : -1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }
</script>

<div class="find" role="search">
  <Icon name="search" size={14} />
  <input bind:this={field} bind:value={query} onkeydown={onKey} placeholder="Find in this chat" aria-label="Find in this chat" spellcheck="false" />
  <span class="count" role="status">{query.trim() ? (count ? `${at} of ${count}` : "No matches") : ""}</span>
  <button class="icon-btn" title="Older match (Enter)" aria-label="Older match" disabled={!count} onclick={() => onStep(-1)}><span class="up"><Icon name="chevron-down" size={15} /></span></button>
  <button class="icon-btn" title="Newer match (Shift+Enter)" aria-label="Newer match" disabled={!count} onclick={() => onStep(1)}><Icon name="chevron-down" size={15} /></button>
  <button class="icon-btn" title="Close (Esc)" aria-label="Close find" onclick={onClose}><Icon name="x" size={14} /></button>
</div>

<style>
  .find {
    position: absolute;
    top: 74px;
    right: 16px;
    z-index: 8;
    display: flex;
    align-items: center;
    gap: 4px;
    width: min(380px, calc(100% - 32px));
    padding: 4px 6px 4px 14px;
    border: 1px solid var(--border-strong);
    border-radius: 14px;
    background: var(--glass);
    color: var(--muted);
    box-shadow: var(--shadow);
    backdrop-filter: blur(12px);
  }

  input {
    flex: 1;
    min-width: 0;
    height: 30px;
    padding: 0 6px;
    border: 0;
    outline: none;
    background: none;
    color: var(--text);
    font-size: 13.5px;
    user-select: text;
  }

  .count {
    font-size: 12px;
    white-space: nowrap;
  }

  .up {
    display: grid;
    rotate: 180deg;
  }
</style>
