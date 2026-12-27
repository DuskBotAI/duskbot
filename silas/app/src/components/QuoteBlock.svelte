<script lang="ts">
  import { stripMarkdown } from "../lib/format";
  import { app } from "../lib/state.svelte";
  import type { Quote } from "../lib/types";
  import Icon from "./Icon.svelte";

  let { quote, onOpen, onRemove }: { quote: Quote; onOpen?: () => void; onRemove?: () => void } = $props();

  const author = $derived(quote.botId === null ? "You" : (app.bot(quote.botId)?.name ?? (quote.author || "Bot")));
</script>

<span class="quote">
  <button class="to" onclick={onOpen} disabled={!onOpen} title={onOpen ? "Show the message" : undefined}>
    <strong>{author}</strong>
    <span>{stripMarkdown(quote.text)}</span>
  </button>
  {#if onRemove}
    <button class="icon-btn" aria-label="Don’t reply to this message" onclick={onRemove}><Icon name="x" size={13} /></button>
  {/if}
</span>

<style>
  .quote {
    display: flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    padding-left: 10px;
    border-left: 2px solid var(--accent-line);
  }

  .to {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    font-size: 12.5px;
    line-height: 1.4;
    color: var(--muted);
    text-align: left;
  }

  .to:disabled {
    opacity: 1;
  }

  .to:hover:not(:disabled) span {
    color: var(--text);
  }

  strong {
    font-weight: 600;
    color: var(--soft);
  }

  span span,
  .to span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
