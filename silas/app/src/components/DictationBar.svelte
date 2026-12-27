<script lang="ts">
  import { voice } from "../lib/voice.svelte";
  import Icon from "./Icon.svelte";

  const time = $derived(`${Math.floor(voice.seconds / 60)}:${String(voice.seconds % 60).padStart(2, "0")}`);
</script>

<div class="dictation">
  <button class="icon-btn" aria-label="Cancel dictation" title="Cancel (Esc)" onclick={() => voice.cancel()}><Icon name="x" size={16} /></button>
  {#if voice.phase === "listening"}
    <div class="wave" aria-hidden="true">
      {#each voice.levels as level, i (i)}<span style:height="{3 + level * 21}px"></span>{/each}
    </div>
    <span class="time" role="timer" aria-label="Listening">{time}</span>
    <button class="done" aria-label="Finish dictation" title="Finish and add the words" onclick={() => voice.finish()}><Icon name="check" size={17} stroke={2.4} /></button>
  {:else}
    <span class="state" role="status">{voice.phase === "asking" ? "Waiting for the microphone…" : "Writing down what you said…"}</span>
  {/if}
</div>

<style>
  .dictation {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 34px;
    margin-left: -6px;
  }

  .wave {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: space-between;
    height: 26px;
    min-width: 0;
    overflow: hidden;
  }

  .wave span {
    width: 3px;
    flex: none;
    border-radius: 3px;
    background: var(--accent);
    transition: height 0.09s linear;
  }

  .time {
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
    color: var(--muted);
  }

  .state {
    font-size: 13px;
    color: var(--muted);
  }

  .done {
    display: grid;
    place-items: center;
    flex: none;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--accent);
    color: var(--accent-ink);
  }
</style>
