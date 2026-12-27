<script lang="ts">
  import { routines } from "../lib/routines.svelte";
  import type { PageBlock } from "../lib/types";
  import Icon from "./Icon.svelte";
  import Markdown from "./Markdown.svelte";
  import PageChartView from "./PageChart.svelte";
  import PageTable from "./PageTable.svelte";

  let { block, botId, onTick }: { block: PageBlock; botId: string; onTick: (item: number, done: boolean) => Promise<boolean> } = $props();

  let confirming = $state(false);
  let starting = $state(false);

  const routine = $derived.by(() => {
    if (block.type !== "button") return undefined;
    const name = block.routine.trim().toLowerCase();
    return routines.list.find((r) => r.botId === botId && r.name.toLowerCase() === name);
  });
  const running = $derived(routine?.running ?? false);
  const done = $derived(block.type === "checklist" ? block.items.filter((i) => i.done).length : 0);

  $effect(() => {
    if (block.type === "button" && !routines.loaded) void routines.load();
  });

  async function run() {
    if (!routine) return;
    confirming = false;
    starting = true;
    await routines.runNow(routine);
    starting = false;
  }

  async function check(box: HTMLInputElement, item: number) {
    if (!(await onTick(item, box.checked))) box.checked = !box.checked;
  }
</script>

{#if block.type === "heading"}
  <h3 class="selectable">{block.text}</h3>
{:else if block.type === "text"}
  <Markdown text={block.text} />
{:else if block.type === "stats"}
  <dl class="stats selectable">
    {#each block.stats as stat, i (i)}
      <div class="stat">
        <dt>{stat.label}</dt>
        <dd>{stat.value}</dd>
        {#if stat.note}<small>{stat.note}</small>{/if}
      </div>
    {/each}
  </dl>
{:else if block.type === "table"}
  {#if block.title}<h4>{block.title}</h4>{/if}
  <PageTable columns={block.columns} rows={block.rows} />
{:else if block.type === "chart"}
  <PageChartView chart={block} />
{:else if block.type === "checklist"}
  <h4>{block.title || "Checklist"} <span class="count">{done} of {block.items.length}</span></h4>
  <ul>
    {#each block.items as item, i (i)}
      <li>
        <label class="check" class:done={item.done}>
          <input type="checkbox" checked={item.done} onchange={(e) => check(e.currentTarget, i)} />
          <span>{item.text}</span>
        </label>
      </li>
    {/each}
  </ul>
{:else}
  <div class="action">
    {#if confirming && routine}
      <span class="note">Run “{routine.name}” now?</span>
      <button class="btn small primary" onclick={run}>Run</button>
      <button class="btn small" onclick={() => (confirming = false)}>Cancel</button>
    {:else}
      <button class="btn" disabled={!routine || running || starting} onclick={() => (confirming = true)}>
        <Icon name="refresh" size={14} /> {running ? "Running…" : block.label}
      </button>
      {#if routines.loaded && !routine}<span class="note">The routine “{block.routine}” no longer exists.</span>{/if}
    {/if}
  </div>
{/if}

<style>
  h3 {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  h4 {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin: 0 0 10px;
    font-size: 14px;
    font-weight: 600;
  }

  .count {
    font-size: 12px;
    font-weight: 500;
    color: var(--muted);
  }

  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(128px, 1fr));
    gap: 10px;
    margin: 0;
  }

  .stat {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    padding: 12px 14px;
    border-radius: 14px;
    background: var(--surface);
  }

  dt {
    font-size: 12.5px;
    color: var(--muted);
  }

  dd {
    margin: 0;
    font-size: 23px;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }

  small {
    font-size: 12px;
    color: var(--muted);
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 9px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .check {
    align-items: flex-start;
    font-size: 14px;
  }

  .check input {
    margin-top: 1px;
  }

  .check span {
    overflow-wrap: anywhere;
  }

  .check.done span {
    color: var(--muted);
    text-decoration: line-through;
  }

  .action {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
