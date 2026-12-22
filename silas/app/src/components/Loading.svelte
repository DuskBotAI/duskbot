<script lang="ts">
  import { onMount } from "svelte";
  import { fade } from "svelte/transition";
  import { app } from "../lib/state.svelte";
  import { statusWord } from "../lib/statusWords";
  import BotAvatar from "./BotAvatar.svelte";
  import Brand from "./Brand.svelte";

  let { note }: { note: string } = $props();

  const SLOW_MS = 8000;
  const startedAt = Date.now();
  let now = $state(startedAt);

  const word = $derived(statusWord(startedAt, now));
  const slow = $derived(now - startedAt >= SLOW_MS);

  const PLANETS = [
    { index: 1, size: 46, at: 0.62, orbit: "outer" },
    { index: 3, size: 54, at: 0.95, orbit: "outer" },
    { index: 2, size: 40, at: 0.28, orbit: "outer" },
    { index: 6, size: 32, at: 0.8, orbit: "inner" },
  ] as const;

  onMount(() => {
    const timer = setInterval(() => (now = Date.now()), 400);
    return () => clearInterval(timer);
  });
</script>

<div class="loading" out:fade={{ duration: app.reducedMotion ? 0 : 420 }}>
  <div class="system" aria-hidden="true">
    <svg class="lines far" viewBox="0 0 560 300">
      <path d="M37.4 210.5 A250 78 -14 0 1 522.6 89.5" />
      <path d="M119.9 189.9 A165 46 -14 0 1 440.1 110.1" />
    </svg>
    <span class="moon"><Brand size={132} tile={false} live /></span>
    <svg class="lines near" viewBox="0 0 560 300">
      <path d="M522.6 89.5 A250 78 -14 0 1 37.4 210.5" />
      <path d="M440.1 110.1 A165 46 -14 0 1 119.9 189.9" />
    </svg>
    {#each PLANETS as p (p.index)}
      <span class="planet {p.orbit}" class:near={p.at >= 0.5} style:--at={p.at}>
        <BotAvatar index={p.index} size={p.size} />
      </span>
    {/each}
  </div>

  <div class="caption">
    {#key word}<p class="word" aria-hidden="true">{word}…</p>{/key}
    <p class="note" role="status">{slow ? `Still ${note.charAt(0).toLowerCase()}${note.slice(1)}. This can take a moment.` : note}</p>
  </div>
</div>

<style>
  .loading {
    position: absolute;
    inset: 0;
    z-index: 60;
    overflow: hidden;
    background: radial-gradient(46% 42% at 50% 50%, var(--accent-soft), transparent 75%), var(--bg);
  }

  .system {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 560px;
    height: 300px;
    margin: -150px 0 0 -280px;
  }

  .lines {
    position: absolute;
    inset: 0;
    fill: none;
    stroke: var(--accent-hairline);
    stroke-width: 1.2;
    animation: appear 0.9s ease-out both;
  }

  .lines.near {
    z-index: 3;
  }

  .moon {
    position: absolute;
    inset: 0;
    z-index: 2;
    display: grid;
    place-items: center;
  }

  .planet {
    --lap: 9s;
    position: absolute;
    left: 0;
    top: 0;
    z-index: 1;
    display: grid;
    offset-path: path("M37.4 210.5 A250 78 -14 0 1 522.6 89.5 A250 78 -14 0 1 37.4 210.5");
    offset-rotate: 0deg;
    offset-distance: calc(var(--at) * 100%);
    animation:
      orbit var(--lap) linear calc(var(--at) * var(--lap) * -1) infinite,
      depth var(--lap) linear calc(var(--at) * var(--lap) * -1) infinite,
      appear 0.7s ease-out;
  }

  .planet.inner {
    --lap: 5.5s;
    offset-path: path("M119.9 189.9 A165 46 -14 0 1 440.1 110.1 A165 46 -14 0 1 119.9 189.9");
  }

  .planet.near {
    z-index: 4;
  }

  .caption {
    position: absolute;
    left: 24px;
    right: 24px;
    top: calc(50% + 168px);
    text-align: center;
  }

  .caption p {
    margin: 0;
  }

  .word {
    font-family: var(--serif);
    font-size: 21px;
    color: var(--text);
    animation: appear 0.45s ease-out;
  }

  .note {
    margin-top: 4px;
    font-size: 13px;
    color: var(--muted);
  }

  @keyframes orbit {
    from {
      offset-distance: 0%;
    }
    to {
      offset-distance: 100%;
    }
  }

  @keyframes depth {
    0% {
      z-index: 1;
      scale: 0.94;
    }
    25% {
      scale: 0.76;
    }
    49.99% {
      z-index: 1;
    }
    50% {
      z-index: 4;
      scale: 0.94;
    }
    75% {
      scale: 1.14;
    }
    100% {
      z-index: 4;
      scale: 0.94;
    }
  }

  @keyframes appear {
    from {
      opacity: 0;
    }
  }

  @media (max-width: 600px) {
    .system {
      zoom: 0.66;
    }

    .moon {
      zoom: 1.515;
    }

    .caption {
      top: calc(50% + 124px);
    }
  }
</style>
