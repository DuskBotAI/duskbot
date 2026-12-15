<script lang="ts">
  import { app } from "../lib/state.svelte";
  import Icon from "./Icon.svelte";
</script>

<div class="toasts" role="status" aria-live="polite">
  {#each app.toasts as toast (toast.id)}
    <div class="toast" class:warn={toast.tone === "warn"}>
      <Icon name={toast.tone === "warn" ? "x" : "check"} size={14} stroke={2.4} />
      <span>{toast.text}</span>
    </div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed;
    left: 50%;
    bottom: 22px;
    translate: -50% 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    z-index: 200;
    pointer-events: none;
  }

  .toast {
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 460px;
    padding: 9px 14px;
    border-radius: 12px;
    border: 1px solid var(--border-strong);
    background: var(--raised);
    box-shadow: var(--shadow);
    font-size: 13px;
    color: var(--text);
    animation: up 0.25s var(--ease);
  }

  .toast :global(svg) {
    color: var(--accent);
    flex: none;
  }

  .toast.warn :global(svg) {
    color: var(--warn);
  }

  @keyframes up {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
</style>
