<script lang="ts">
  import { app } from "../lib/state.svelte";
  import BotAvatar from "./BotAvatar.svelte";

  let { memberIds, size = 32 }: { memberIds: string[]; size?: number } = $props();

  const shown = $derived(memberIds.slice(0, 3).map((id) => app.avatars.get(id) ?? 0));
  const small = $derived(Math.round(size * (shown.length === 3 ? 0.56 : 0.64)));
</script>

<span class="group" style:--size="{size}px" style:--small="{small}px" aria-hidden="true">
  {#if shown.length === 0}
    <span class="empty"></span>
  {:else}
    {#each shown as index, i (i)}
      <span class="slot s{i} n{shown.length}">
        <BotAvatar {index} size={shown.length === 1 ? size : small} motion="still" ring={false} />
      </span>
    {/each}
  {/if}
</span>

<style>
  .group {
    position: relative;
    display: inline-block;
    flex: none;
    width: var(--size);
    height: var(--size);
  }

  .slot {
    position: absolute;
    display: grid;
    border-radius: 50%;
    box-shadow: 0 0 0 2px var(--rail);
  }

  .slot.n1 {
    inset: 0;
  }

  .slot.n2.s0,
  .slot.n3.s0 {
    left: 0;
    top: 0;
  }

  .slot.n2.s1 {
    right: 0;
    bottom: 0;
  }

  .slot.n3.s1 {
    right: 0;
    top: 0;
  }

  .slot.n3.s2 {
    left: calc((var(--size) - var(--small)) / 2);
    bottom: 0;
  }

  .empty {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--user);
  }
</style>
