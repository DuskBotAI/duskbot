<script lang="ts">
  let { rows = 3, avatar = false, label = "Loading" }: { rows?: number; avatar?: boolean; label?: string } = $props();
</script>

<div class="skeletons" role="status" aria-label={label}>
  {#each Array.from({ length: rows }, (_, i) => i) as i (i)}
    <div class="row">
      {#if avatar}<span class="skeleton dot"></span>{/if}
      <div class="lines">
        <span class="skeleton line" style:width="{58 - (i % 3) * 12}%"></span>
        <span class="skeleton line thin" style:width="{86 - (i % 2) * 18}%"></span>
      </div>
    </div>
  {/each}
</div>

<style>
  .skeletons {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 4px 0;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .lines {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .dot {
    flex: none;
    width: 34px;
    height: 34px;
    border-radius: 50%;
  }

  .line {
    height: 11px;
  }

  .line.thin {
    height: 8px;
    opacity: 0.7;
  }
</style>
