<script lang="ts">
  import type { Snippet } from "svelte";
  import { app } from "../lib/state.svelte";

  let { title, onClose, children, width = 420 }: { title: string; onClose: () => void; children: Snippet; width?: number } =
    $props();

  $effect(() => app.holdOverlay());

  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape") onClose();
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="backdrop">
  <button class="scrim" aria-label="Close" onclick={onClose}></button>
  <div class="dialog" role="dialog" aria-modal="true" aria-label={title} style:width="min({width}px, calc(100vw - 32px))">
    <h2>{title}</h2>
    {@render children()}
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: grid;
    place-items: center;
  }

  .scrim {
    position: absolute;
    inset: 0;
    background: var(--scrim-strong);
    backdrop-filter: blur(3px);
    animation: fade 0.18s;
  }

  .dialog {
    position: relative;
    max-height: calc(100vh - 40px);
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 22px 22px 20px;
    border-radius: 22px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    box-shadow: var(--shadow);
    animation: pop 0.24s var(--ease);
  }

  h2 {
    margin: 0;
    font-size: 18px;
    letter-spacing: -0.01em;
  }

  @keyframes fade {
    from {
      opacity: 0;
    }
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.98);
    }
  }
</style>
