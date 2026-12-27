<script lang="ts">
  import type { PageChart } from "../lib/types";
  import PageTable from "./PageTable.svelte";

  let { chart }: { chart: PageChart } = $props();

  const HEIGHT = 200;
  const TOP = 10;
  const BOTTOM = 26;
  const LEFT = 48;
  const RIGHT = 14;

  let asTable = $state(false);
  let width = $state(480);
  let at = $state<number | null>(null);

  const exact = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

  const values = $derived(chart.series.flatMap((s) => s.values));
  const named = $derived(chart.series.length > 1);
  const color = (i: number) => `var(--series-${i + 1})`;

  const low = $derived(Math.min(0, ...values));
  const high = $derived(Math.max(0, ...values));
  const span = $derived(high - low || 1);

  /** Round steps that cover the values, from zero. */
  const ticks = $derived.by(() => {
    const rough = span / 4;
    const unit = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => s >= rough) ?? unit * 10;
    const first = Math.floor(low / step);
    const last = Math.max(first + 1, Math.ceil(high / step));
    return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
  });
  const bottom = $derived(ticks[0]);
  const top = $derived(ticks[ticks.length - 1]);

  const plot = $derived(Math.max(40, width - LEFT - RIGHT));
  const x = (i: number) => LEFT + (chart.labels.length > 1 ? (i / (chart.labels.length - 1)) * plot : plot / 2);
  const y = (value: number) => TOP + (1 - (value - bottom) / (top - bottom)) * (HEIGHT - TOP - BOTTOM);
  const path = (points: number[]) => points.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");

  const every = $derived(Math.max(1, Math.ceil(chart.labels.length / Math.max(2, Math.floor(plot / 76)))));
  const total = $derived(chart.kind === "share" ? chart.series[0].values.reduce((a, b) => a + b, 0) : 0);
  const share = (value: number) => `${Math.round((value / total) * 100)}%`;

  function point(event: PointerEvent & { currentTarget: SVGSVGElement }) {
    const inside = event.clientX - event.currentTarget.getBoundingClientRect().left - LEFT;
    const last = chart.labels.length - 1;
    at = Math.min(last, Math.max(0, Math.round((inside / plot) * last)));
  }

  function step(event: KeyboardEvent) {
    const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!move) return;
    event.preventDefault();
    at = Math.min(chart.labels.length - 1, Math.max(0, (at ?? (move > 0 ? -1 : chart.labels.length)) + move));
  }

  const tableColumns = $derived(["", ...chart.series.map((s) => s.name || "Value")]);
  const tableRows = $derived(chart.labels.map((label, i) => [label, ...chart.series.map((s) => exact.format(s.values[i]))]));
  const description = $derived(`${chart.title || "Chart"}: ${chart.labels.length} values. Use the table for each one.`);
</script>

<figure class="chart">
  <figcaption>
    <strong>{chart.title}</strong>
    <button class="toggle" onclick={() => (asTable = !asTable)}>{asTable ? "Show chart" : "Show table"}</button>
  </figcaption>

  {#if asTable}
    <PageTable columns={tableColumns} rows={tableRows} />
  {:else}
    {#if named || chart.kind === "share"}
      <ul class="legend">
        {#each chart.kind === "share" ? chart.labels : chart.series.map((s) => s.name) as name, i (i)}
          <li><i class:line={chart.kind === "line"} style:background={color(i)}></i>{name}</li>
        {/each}
      </ul>
    {/if}

    {#if chart.kind === "bar"}
      <div class="bars">
        {#each chart.labels as label, i (i)}
          <span class="label" title={label}>{label}</span>
          <div class="group">
            {#each chart.series as series, s (s)}
              {@const value = series.values[i]}
              {@const zero = (-low / span) * 100}
              {@const size = (Math.abs(value) / span) * 100}
              <div class="track" title="{named ? `${series.name}, ` : ''}{label}: {exact.format(value)}">
                <span class="bar" class:negative={value < 0} style:left="{value < 0 ? zero - size : zero}%" style:width="{size}%" style:background={color(s)}></span>
                <span class="value" style:left="{value < 0 ? zero : zero + size}%">{exact.format(value)}</span>
              </div>
            {/each}
          </div>
        {/each}
      </div>
    {:else if chart.kind === "share"}
      <div class="share" role="img" aria-label={description}>
        {#each chart.series[0].values as value, i (i)}
          {#if value > 0}
            <span class="part" style:flex-grow={value} style:background={color(i)} title="{chart.labels[i]}: {exact.format(value)} ({share(value)})">
              {#if value / total >= 0.09}{share(value)}{/if}
            </span>
          {/if}
        {/each}
      </div>
    {:else}
      <div class="plot" bind:clientWidth={width}>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <svg
          {width}
          height={HEIGHT}
          role="img"
          aria-label={description}
          tabindex="0"
          onpointermove={point}
          onpointerleave={() => (at = null)}
          onkeydown={step}
          onblur={() => (at = null)}
        >
          {#each ticks as tick (tick)}
            <line class="grid" class:zero={tick === 0} x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
            <text class="tick" x={LEFT - 8} y={y(tick) + 4} text-anchor="end">{top >= 10_000 || bottom <= -10_000 ? compact.format(tick) : exact.format(tick)}</text>
          {/each}
          {#each chart.labels as label, i (i)}
            {#if i % every === 0}
              <text class="tick" x={x(i)} y={HEIGHT - 6} text-anchor={chart.labels.length === 1 ? "middle" : i === 0 ? "start" : i === chart.labels.length - 1 ? "end" : "middle"}>
                {[...label].length > 11 ? `${[...label].slice(0, 10).join("")}…` : label}
              </text>
            {/if}
          {/each}
          {#if at !== null}<line class="cross" x1={x(at)} x2={x(at)} y1={TOP} y2={HEIGHT - BOTTOM} />{/if}
          {#each chart.series as series, s (s)}
            <path class="series" d={path(series.values)} style:stroke={color(s)} />
            {@const shown = at ?? series.values.length - 1}
            <circle class="dot" cx={x(shown)} cy={y(series.values[shown])} r="4.5" style:fill={color(s)} />
          {/each}
        </svg>
        {#if at !== null}
          <div class="tip" role="status" style:left="{x(at)}px" class:flip={x(at) > width / 2}>
            <span>{chart.labels[at]}</span>
            {#each chart.series as series, s (s)}
              <div><i class="line" style:background={color(s)}></i><strong>{exact.format(series.values[at])}</strong> {series.name}</div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</figure>

<style>
  .chart {
    --series-1: #338ced;
    --series-2: #e76624;
    --series-3: #00a888;
    --series-4: #d28e05;
    --series-5: #e24d8b;
    margin: 0;
    padding: 14px 16px 16px;
    border-radius: 14px;
    background: var(--surface);
  }

  :global(:root[data-theme="light"]) .chart {
    --series-1: #257de0;
    --series-2: #f47230;
    --series-3: #00b894;
    --series-4: #f2a600;
    --series-5: #ee7fac;
  }

  figcaption {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 10px;
    font-size: 14px;
  }

  figcaption strong {
    font-weight: 600;
  }

  .toggle {
    flex: none;
    font-size: 12px;
    color: var(--muted);
  }

  .toggle:hover {
    color: var(--text);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    margin: 0 0 12px;
    padding: 0;
    list-style: none;
    font-size: 12.5px;
    color: var(--soft);
  }

  .legend li {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  i {
    display: inline-block;
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 3px;
  }

  i.line {
    width: 14px;
    height: 2px;
    border-radius: 1px;
  }

  .bars {
    display: grid;
    grid-template-columns: fit-content(38%) minmax(0, 1fr);
    align-items: center;
    gap: 9px 12px;
    font-size: 12.5px;
  }

  .label {
    overflow: hidden;
    color: var(--soft);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .group {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-right: 64px;
  }

  .track {
    position: relative;
    height: 18px;
  }

  .bar {
    position: absolute;
    inset: 0 auto 0 0;
    min-width: 2px;
    border-radius: 0 4px 4px 0;
  }

  .bar.negative {
    border-radius: 4px 0 0 4px;
  }

  .track:hover .bar {
    filter: brightness(1.12);
  }

  .value {
    position: absolute;
    top: 0;
    padding-left: 7px;
    line-height: 18px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .share {
    display: flex;
    gap: 2px;
    height: 28px;
  }

  .part {
    min-width: 3px;
    padding-left: 8px;
    border-radius: 4px;
    font-size: 12.5px;
    font-weight: 600;
    line-height: 28px;
    color: #0b0b0b;
    flex-basis: 0;
    box-sizing: border-box;
  }

  .part:empty {
    padding: 0;
  }

  .plot {
    position: relative;
  }

  svg {
    display: block;
    max-width: 100%;
    touch-action: pan-y;
  }

  .grid {
    stroke: var(--border);
  }

  .grid.zero {
    stroke: var(--border-strong);
  }

  .cross {
    stroke: var(--muted);
  }

  .tick {
    fill: var(--muted);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
  }

  .series {
    fill: none;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .dot {
    stroke: var(--surface);
    stroke-width: 2;
  }

  .tip {
    position: absolute;
    top: 6px;
    z-index: 2;
    max-width: 220px;
    margin-left: 10px;
    padding: 7px 10px;
    border: 1px solid var(--border-strong);
    border-radius: 10px;
    background: var(--glass);
    font-size: 12px;
    color: var(--muted);
    pointer-events: none;
  }

  .tip.flip {
    margin-left: -10px;
    transform: translateX(-100%);
  }

  .tip div {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .tip strong {
    color: var(--text);
    font-weight: 600;
  }
</style>
