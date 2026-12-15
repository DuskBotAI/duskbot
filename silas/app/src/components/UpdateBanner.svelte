<script lang="ts">
  import { onMount } from "svelte";
  import { api, events } from "../lib/api";
  import { openExternal } from "../lib/links";
  import type { UpdateInfo } from "../lib/types";
  import Icon from "./Icon.svelte";

  let update = $state<UpdateInfo | null>(null);

  onMount(() => {
    let unlisten: (() => void) | undefined;
    let closed = false;
    void events.onUpdateAvailable((found) => (update = found)).then((stop) => {
      if (closed) stop();
      else unlisten = stop;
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
    };
  });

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
    <span class="text">Silas {update.version} is available</span>
    <button class="link" onclick={() => update && openExternal(update.url)}>
      View <Icon name="external" size={12} />
    </button>
    <button class="close" aria-label="Dismiss update notice" onclick={dismiss}>
      <Icon name="x" size={13} />
    </button>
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
    line-height: 1.3;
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
