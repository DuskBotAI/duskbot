<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    title,
    checked,
    disabled = false,
    onchange,
    children,
  }: { title: string; checked: boolean; disabled?: boolean; onchange: (next: boolean) => Promise<unknown>; children: Snippet } = $props();

  async function change(input: HTMLInputElement) {
    await onchange(input.checked);
    input.checked = checked;
  }
</script>

<label class="toggle">
  <span>
    <strong>{title}</strong>
    <small>{@render children()}</small>
  </span>
  <input type="checkbox" class="switch" {checked} {disabled} onchange={(e) => change(e.currentTarget)} />
</label>

<style>
  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    cursor: pointer;
  }

  .toggle span {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  strong {
    font-size: 13px;
    font-weight: 600;
  }

  small {
    font-size: 12px;
    color: var(--muted);
  }
</style>
