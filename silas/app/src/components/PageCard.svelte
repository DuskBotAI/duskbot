<script lang="ts">
  import { timeLabel } from "../lib/format";
  import { pages } from "../lib/pages.svelte";
  import { app } from "../lib/state.svelte";
  import Icon from "./Icon.svelte";

  let { id, title }: { id: string; title: string } = $props();

  const page = $derived(pages.list.find((p) => p.id === id));
  const gone = $derived(!page);
</script>

<button class="card" class:on={app.pageOpen === id} disabled={gone} onclick={() => app.showPage(id)}>
  <span class="icon"><Icon name="table" size={17} /></span>
  <span class="text">
    <strong>{page?.title ?? title}</strong>
    <small>{page ? `Page · updated ${timeLabel(page.updatedAt)}` : "This page was deleted"}</small>
  </span>
  {#if !gone}<Icon name="chevron-right" size={15} />{/if}
</button>

<style>
  .card {
    display: flex;
    align-items: center;
    gap: 12px;
    width: min(340px, 100%);
    padding: 11px 14px 11px 11px;
    border: 1px solid var(--border-strong);
    border-radius: 14px;
    background: var(--surface);
    color: var(--muted);
    text-align: left;
    transition: border-color 0.15s;
  }

  .card:hover:not(:disabled),
  .card.on {
    border-color: var(--accent-line);
  }

  .icon {
    display: grid;
    place-items: center;
    flex: none;
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: var(--accent-soft);
    color: var(--text);
  }

  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  strong {
    overflow: hidden;
    color: var(--text);
    font-size: 14px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    font-size: 12px;
  }
</style>
