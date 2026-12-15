<script lang="ts">
  import { onMount } from "svelte";
  import { api, events } from "../lib/api";
  import { openExternal } from "../lib/links";
  import type { UpdateInfo, UpdateProgress } from "../lib/types";
  import Icon from "./Icon.svelte";

  let update = $state<UpdateInfo | null>(null);
  let installing = $state(false);
  let progress = $state<UpdateProgress | null>(null);
  let failure = $state<string | null>(null);

  const percent = $derived(
    progress?.total ? Math.min(100, Math.round((progress.downloaded / progress.total) * 100)) : null,
  );

  onMount(() => {
    let unlisten: (() => void) | undefined;
    let closed = false;
    let unlistenProgress: (() => void) | undefined;
    void events.onUpdateAvailable((found) => (update = found)).then((stop) => {
      if (closed) stop();
      else unlisten = stop;
    });
    void events.onUpdateProgress((next) => (progress = next)).then((stop) => {
      if (closed) stop();
      else unlistenProgress = stop;
    });
    api
      .updateStatus()
      .then((found) => {
        if (found) update = found;
      })
      .catch(() => {});
    return () => {
      closed = true;
      unlisten?.();
      unlistenProgress?.();
    };
  });

  async function install() {
    if (!update || installing) return;
    installing = true;
    failure = null;
    progress = null;
    try {
      await api.updateInstall(update.version);
    } catch (error) {
      failure = String(error);
    } finally {
      installing = false;
    }
  }

  async function dismiss() {
    if (!update) return;
    const version = update.version;
    update = null;
    await api.updateDismiss(version).catch(() => {});
  }
</script>

{#if update}
  <div class="banner" role="status" aria-live="polite">
    <Icon name="spark" size={15} />
    <div class="text">
      {#if installing}
        <span>Installing Silas {update.version}{percent === null ? "…" : ` · ${percent}%`}</span>
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent ?? undefined}>
          <div class="fill" class:indeterminate={percent === null} style:width={percent === null ? null : `${percent}%`}></div>
        </div>
      {:else}
        <span>Silas {update.version} is available</span>
        {#if failure}
          <span class="failure" title={failure}>{failure}</span>
        {/if}
      {/if}
    </div>
    {#if !installing}
      <button class="link" onclick={install}>{failure ? "Try again" : "Install"}</button>
      <button class="link" aria-label="What's new" title="What's new" onclick={() => update && openExternal(update.url)}>
        <Icon name="external" size={12} />
      </button>
      <button class="close" aria-label="Dismiss update notice" onclick={dismiss}>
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
    gap: 4px;
    line-height: 1.3;
  }

  .failure {
    color: var(--danger);
    font-size: 11.5px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .bar {
    height: 3px;
    border-radius: 2px;
    background: var(--border);
    overflow: hidden;
  }

  .fill {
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
