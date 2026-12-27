<script lang="ts">
  import { externalLinks } from "../lib/links";
  import { renderInline } from "../lib/markdown";
  import { app } from "../lib/state.svelte";
  import Icon from "./Icon.svelte";

  let { columns, rows }: { columns: string[]; rows: string[][] } = $props();

  const FILTER_FROM = 12;

  let query = $state("");
  let sort = $state<{ column: number; down: boolean } | null>(null);

  function amount(cell: string): number | null {
    const text = cell.replace(/[\s,$€£₹%]/g, "");
    return /^[+-]?\d+(\.\d+)?$/.test(text) ? Number(text) : null;
  }

  const numeric = $derived(columns.map((_, c) => rows.some((row) => row[c]) && rows.every((row) => !row[c] || amount(row[c]) !== null)));

  const shown = $derived.by(() => {
    const wanted = query.trim().toLowerCase();
    const list = wanted ? rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(wanted))) : [...rows];
    if (!sort) return list;
    const { column, down } = sort;
    return list.sort((a, b) => {
      if (!a[column] || !b[column]) return a[column] ? -1 : b[column] ? 1 : 0;
      const order = numeric[column] ? amount(a[column])! - amount(b[column])! : a[column].localeCompare(b[column], undefined, { numeric: true });
      return down ? -order : order;
    });
  });

  function sortBy(column: number) {
    if (sort?.column !== column) sort = { column, down: false };
    else sort = sort.down ? null : { column, down: true };
  }
</script>

{#if rows.length >= FILTER_FROM}
  <label class="filter">
    <Icon name="search" size={13} />
    <input bind:value={query} placeholder="Filter {rows.length} rows" aria-label="Filter rows" spellcheck="false" />
  </label>
{/if}
<div class="table selectable" use:externalLinks={(url) => app.openLink(url)}>
  <table>
    <thead>
      <tr>
        {#each columns as column, c (c)}
          <th class:number={numeric[c]} aria-sort={sort?.column === c ? (sort.down ? "descending" : "ascending") : "none"}>
            <button onclick={() => sortBy(c)} title="Sort by {column}">
              {column}<span class="arrow" class:on={sort?.column === c} aria-hidden="true">{sort?.column === c && sort.down ? "↓" : "↑"}</span>
            </button>
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each shown as row, r (r)}
        <tr>
          {#each columns as _, c (c)}<td class:number={numeric[c]}>{@html renderInline(row[c] ?? "")}</td>{/each}
        </tr>
      {:else}
        <tr><td class="none" colspan={columns.length}>{rows.length ? "No rows match." : "No rows yet."}</td></tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .filter {
    display: flex;
    align-items: center;
    gap: 8px;
    width: min(260px, 100%);
    height: 32px;
    margin-bottom: 8px;
    padding: 0 12px;
    border: 1px solid var(--border-strong);
    border-radius: 99px;
    color: var(--muted);
  }

  .filter:focus-within {
    border-color: var(--ring);
  }

  .filter input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: none;
    font-size: 13px;
    color: var(--text);
  }

  .table {
    overflow-x: auto;
    border: 1px solid var(--border);
    border-radius: 12px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13.5px;
  }

  th,
  td {
    padding: 8px 12px;
    border-bottom: 1px solid var(--border);
    text-align: left;
    vertical-align: top;
  }

  td {
    min-width: 72px;
    max-width: 340px;
    overflow-wrap: break-word;
  }

  th {
    padding: 0;
    background: var(--surface);
  }

  th button {
    width: 100%;
    padding: 8px 12px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--soft);
    text-align: inherit;
    white-space: nowrap;
  }

  th button:hover {
    color: var(--text);
  }

  .arrow {
    margin-left: 4px;
    opacity: 0;
  }

  .arrow.on {
    opacity: 1;
  }

  td :global(a) {
    text-decoration: underline;
    text-decoration-color: var(--faint);
    text-underline-offset: 3px;
  }

  .number {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  tr:last-child td {
    border-bottom: 0;
  }

  .none {
    color: var(--muted);
    text-align: center;
  }
</style>
