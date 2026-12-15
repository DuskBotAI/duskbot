<script lang="ts">
  import { onDestroy } from "svelte";
  import { api, errorText } from "../../lib/api";
  import type { TotpCode } from "../../lib/types";

  let { host, username, initial = null, size = "large" }: { host: string; username: string; initial?: TotpCode | null; size?: "large" | "small" } =
    $props();

  let current = $state<TotpCode | null>(null);
  let left = $state(0);
  let failure = $state("");
  let copied = $state(false);
  let fetching = false;

  const RADIUS = 15;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  async function refresh() {
    if (fetching) return;
    fetching = true;
    try {
      current = await api.vaultTotpCode(host, username);
      left = current?.secondsLeft ?? 0;
      failure = "";
    } catch (error) {
      failure = errorText(error);
    } finally {
      fetching = false;
    }
  }

  $effect(() => {
    if (initial) {
      current = initial;
      left = initial.secondsLeft;
    } else {
      void refresh();
    }
  });

  const timer = setInterval(() => {
    if (!current) return;
    left -= 1;
    if (left <= 0) void refresh();
  }, 1000);
  onDestroy(() => clearInterval(timer));

  const spaced = $derived(current ? current.code.replace(/^(\d{3,4})(\d{3,4})$/, "$1 $2") : "");
  const fraction = $derived(current ? Math.max(0, left) / current.period : 0);

  async function copy() {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(current.code);
      copied = true;
      setTimeout(() => (copied = false), 1200);
    } catch {
      copied = false;
    }
  }
</script>

{#if failure}
  <span class="note warn-text">{failure}</span>
{:else if current}
  <button type="button" class="totp {size}" class:ending={left <= 5} title="Copy the code" onclick={copy}>
    <svg viewBox="0 0 36 36" aria-hidden="true">
      <circle class="track" cx="18" cy="18" r={RADIUS} />
      <circle class="arc" cx="18" cy="18" r={RADIUS} stroke-dasharray={CIRCUMFERENCE} stroke-dashoffset={CIRCUMFERENCE * (1 - fraction)} />
      <text x="18" y="18" dominant-baseline="central" text-anchor="middle">{Math.max(0, left)}</text>
    </svg>
    <span class="code">{copied ? "Copied" : spaced}</span>
  </button>
{/if}

<style>
  .totp {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 4px 12px 4px 4px;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--bg);
    transition: border-color 0.15s;
  }

  .totp:hover {
    border-color: rgba(91, 228, 155, 0.5);
  }

  svg {
    width: 34px;
    height: 34px;
    transform: rotate(-90deg);
  }

  .small svg {
    width: 24px;
    height: 24px;
  }

  .small {
    gap: 7px;
    padding: 2px 10px 2px 2px;
  }

  .track {
    fill: none;
    stroke: var(--border-strong);
    stroke-width: 3;
  }

  .arc {
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
    stroke-linecap: round;
    transition: stroke-dashoffset 1s linear;
  }

  .ending .arc {
    stroke: var(--warn);
  }

  text {
    transform: rotate(90deg);
    transform-origin: 18px 18px;
    fill: var(--muted);
    font-size: 11px;
    font-family: var(--mono);
  }

  .small text {
    font-size: 12px;
  }

  .code {
    font-family: var(--mono);
    font-size: 20px;
    font-weight: 600;
    letter-spacing: 0.08em;
    color: var(--text);
    min-width: 6.2em;
    text-align: left;
  }

  .small .code {
    font-size: 13.5px;
    min-width: 5.6em;
  }

  .ending .code {
    color: var(--warn);
  }
</style>
