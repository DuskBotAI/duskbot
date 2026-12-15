<script lang="ts">
  import { fullTime, whenLabel } from "../../lib/routines.svelte";
  import type { SchedulePreview } from "../../lib/types";
  import Icon from "../Icon.svelte";

  let { preview, pending = false, compact = false }: { preview: SchedulePreview | null; pending?: boolean; compact?: boolean } = $props();
</script>

<div class="preview" class:bad={!!preview?.error} class:compact aria-live="polite">
  {#if preview?.error}
    <p class="line"><Icon name="x" size={14} stroke={2.4} /><span>{preview.error}</span></p>
  {:else if preview}
    <p class="line"><Icon name="calendar" size={14} /><span class="summary">{preview.summary}</span></p>
    {#if preview.next.length}
      <ol class="next" aria-label="Next runs">
        {#each preview.next as at, i (at)}
          <li title={fullTime(at)}><span class="n">{i + 1}</span>{whenLabel(at)}</li>
        {/each}
      </ol>
    {:else}
      <p class="note">No upcoming runs.</p>
    {/if}
  {:else}
    <p class="line muted"><Icon name="clock" size={14} /><span>{pending ? "Reading the schedule…" : "Describe when it should run."}</span></p>
  {/if}
</div>

<style>
  .preview {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 11px 13px;
    border-radius: var(--r-md);
    border: 1px solid rgba(91, 228, 155, 0.22);
    background: var(--accent-soft);
  }

  .preview.bad {
    border-color: rgba(255, 143, 126, 0.3);
    background: rgba(255, 143, 126, 0.08);
    color: var(--danger);
  }

  .preview.compact {
    padding: 9px 11px;
  }

  .line {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 13px;
  }

  .line :global(svg) {
    flex: none;
    color: var(--accent);
  }

  .bad .line :global(svg) {
    color: var(--danger);
  }

  .summary {
    font-weight: 600;
  }

  .next {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .next li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 26px;
    padding: 0 10px 0 4px;
    border-radius: 999px;
    background: var(--surface);
    border: 1px solid var(--border);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: var(--soft);
  }

  .n {
    display: grid;
    place-items: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--surface-2);
    font-size: 10.5px;
    font-weight: 650;
    color: var(--muted);
  }
</style>
