<script lang="ts">
  import { onMount } from "svelte";
  import { openExternal } from "../lib/links";
  import { app } from "../lib/state.svelte";
  import { updates } from "../lib/updates.svelte";
  import Icon from "./Icon.svelte";

  onMount(() => updates.start());

  const update = $derived(updates.banner);
  const installing = $derived(update !== null && updates.installing === update.version);
</script>

{#if update}
  <div class="banner" role="status" aria-live="polite">
    <Icon name="spark" size={15} />
    <button class="text" title="Open version and updates in Settings" onclick={() => app.openSettings("updates")}>
      {#if installing}
        <span>Downloading Silas {update.version}{updates.percent === null ? "…" : ` · ${updates.percent}%`}</span>
        <span class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={updates.percent ?? undefined}>
          <span class="fill" class:indeterminate={updates.percent === null} style:width={updates.percent === null ? null : `${updates.percent}%`}></span>
        </span>
      {:else}
        <span class="title">Silas {update.version} is available</span>
        {#if updates.failure}
          <span class="failure" title={updates.failure}>{updates.failure}</span>
        {/if}
      {/if}
    </button>
    {#if !installing}
      <button class="link" onclick={() => update && updates.install(update.version)}>{updates.failure ? "Try again" : "Install"}</button>
      <button class="link" aria-label="What's new" title="What's new" onclick={() => update && openExternal(update.url)}>
        <Icon name="external" size={12} />
      </button>
      <button class="close" aria-label="Dismiss update notice" onclick={() => updates.dismiss()}>
        <Icon name="x" size={13} />
      </button>
    {/if}
  </div>
{/if}

<style>
  .banner {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 10px 10px;
    padding: 7px 6px 7px 10px;
    border-radius: var(--r-md);
    border: 1px solid var(--border-strong);
    background: var(--accent-soft);
    font-size: 12.5px;
    color: var(--text);
    animation: up 0.25s var(--ease);
  }

  .banner > :global(svg) {
    flex: none;
    color: var(--accent);
  }

  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    padding: 0;
    line-height: 1.3;
    text-align: left;
  }

  .text:hover .title {
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .failure {
    color: var(--danger);
    font-size: 11.5px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .bar {
    display: block;
    height: 3px;
    border-radius: 2px;
    background: var(--border);
    overflow: hidden;
  }

  .fill {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 0.2s var(--ease);
  }

  .fill.indeterminate {
    width: 35%;
    animation: slide 1.2s var(--ease) infinite;
  }

  @keyframes slide {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(300%);
    }
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex: none;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    border-radius: var(--r-sm);
  }

  button:focus-visible {
    outline: none;
    box-shadow: var(--focus);
  }

  .link {
    padding: 3px 6px;
    color: var(--accent);
  }

  .link:hover {
    color: var(--accent-hover);
  }

  .close {
    padding: 5px;
    color: var(--muted);
  }

  .close:hover {
    color: var(--text);
    background: var(--surface-2);
  }

  @keyframes up {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
</style>
