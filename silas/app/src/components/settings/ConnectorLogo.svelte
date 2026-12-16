<script lang="ts">
  import { tint } from "../../lib/connectors";
  import Icon, { type IconName } from "../Icon.svelte";

  let { name, preset = "", size = 38 }: { name: string; preset?: string; size?: number } = $props();

  const BUILTIN: Record<string, IconName> = { gmail: "mail", sheets: "table", drive: "folder", calendar: "calendar", jobs: "briefcase", tracker: "table", filesystem: "folder", fetch: "globe", memory: "spark" };
  const icon = $derived(BUILTIN[preset]);
  const color = $derived(tint(name));
</script>

<span class="logo" style:--size="{size}px" style:--tint={color}>
  {#if icon}
    <Icon name={icon} size={Math.round(size * 0.47)} />
  {:else}
    {name.trim().slice(0, 1).toUpperCase() || "?"}
  {/if}
</span>

<style>
  .logo {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--size);
    height: var(--size);
    border-radius: calc(var(--size) * 0.32);
    background: color-mix(in srgb, var(--tint) 12%, var(--bg));
    border: 1px solid color-mix(in srgb, var(--tint) 22%, var(--border));
    color: var(--tint);
    font-weight: 700;
    font-size: calc(var(--size) * 0.42);
  }
</style>
