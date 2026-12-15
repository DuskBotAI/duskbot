<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon, { type IconName } from "./Icon.svelte";

  let { icon, title, children }: { icon: IconName; title: string; children: Snippet } = $props();
</script>

<div class="hint">
  <span class="glyph"><Icon name={icon} size={18} /></span>
  <strong>{title}</strong>
  <p>{@render children()}</p>
</div>

<style>
  .hint {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 22px 16px;
    border-radius: 16px;
    border: 1px dashed var(--border-strong);
    text-align: center;
    animation: hint-in 0.3s var(--ease);
  }

  .glyph {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    margin-bottom: 2px;
    border-radius: 12px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  strong {
    font-size: 13.5px;
  }

  p {
    margin: 0;
    max-width: 280px;
    font-size: 12.5px;
    color: var(--muted);
  }

  @keyframes hint-in {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
  }
</style>
