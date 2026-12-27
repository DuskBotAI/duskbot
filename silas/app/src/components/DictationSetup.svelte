<script lang="ts">
  import { voice } from "../lib/voice.svelte";

  let { inDialog = false }: { inDialog?: boolean } = $props();

  const megabytes = $derived(Math.round((voice.status?.downloadBytes ?? 0) / 1_000_000));
</script>

<p class="note">
  Talk instead of typing, in English. Silas turns your speech into text on this computer: recordings are never sent anywhere
  and are deleted right away. It needs one download of about {megabytes} MB.
</p>
{#if voice.status?.installing}
  <div class="progress">
    <span class="note">{voice.percent === null ? "Starting the download…" : voice.percent === 100 ? "Unpacking…" : `Downloading · ${voice.percent}%`}</span>
    <div class="bar" role="progressbar" aria-label="Download progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={voice.percent ?? undefined}>
      <div class="fill" style:width="{voice.percent ?? 0}%"></div>
    </div>
  </div>
{/if}
{#if voice.failure}<p class="note warn-text">{voice.failure}</p>{/if}
<div class="row">
  <button class="btn primary" disabled={voice.status?.installing} onclick={() => voice.install()}>{voice.failure ? "Try again" : "Download"}</button>
  {#if inDialog}<button class="btn ghost" onclick={() => (voice.setupOpen = false)}>{voice.status?.installing ? "Hide" : "Not now"}</button>{/if}
</div>

<style>
  .note {
    margin: 0;
  }

  .progress {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .bar {
    height: 4px;
    border-radius: 2px;
    background: var(--border);
    overflow: hidden;
  }

  .fill {
    height: 100%;
    background: var(--accent);
    transition: width 0.2s var(--ease);
  }

  .row {
    display: flex;
    gap: 8px;
  }
</style>
