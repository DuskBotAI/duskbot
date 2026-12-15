<script lang="ts">
  import { auraFor, PORTRAITS } from "../lib/avatars";

  let {
    index = 0,
    size = 32,
    motion = "idle",
    ring = true,
  }: { index?: number; size?: number; motion?: "idle" | "working" | "still"; ring?: boolean } = $props();

  const slot = $derived(index % PORTRAITS);
  const sheet = $derived(Math.floor(index / PORTRAITS));
  const aura = $derived(auraFor(index));
  const clip = `clip-${Math.random().toString(36).slice(2)}`;
  const delay = $derived(`${-(index * 1.3) % 6}s`);
</script>

<span
  class="avatar {motion}"
  style:--size="{size}px"
  style:--aura={aura}
  style:--delay={delay}
  class:ring
  aria-hidden="true"
>
  <svg viewBox="0 0 64 64" width={size} height={size}>
    <defs>
      <clipPath id={clip}><circle cx="32" cy="32" r="32" /></clipPath>
    </defs>
    <g clip-path="url(#{clip})">
      {#if slot === 0}
        <rect width="64" height="64" fill="#101c4e" />
        <circle cx="32" cy="32" r="22" fill="#16256a" />
        <path d="M32 9 L36.5 27.5 L55 32 L36.5 36.5 L32 55 L27.5 36.5 L9 32 L27.5 27.5 Z" fill="#fbe9cf" />
        <circle cx="32" cy="32" r="5" fill="#f07b1d" />
      {:else if slot === 1}
        <rect width="64" height="64" fill="#0e4741" />
        <g fill="none" stroke="#83dcbd" stroke-width="5" stroke-linecap="round">
          <path d="M10 24c5-5 9-5 14 0s9 5 14 0 9-5 14 0" />
          <path d="M10 34c5-5 9-5 14 0s9 5 14 0 9-5 14 0" opacity=".85" />
          <path d="M10 44c5-5 9-5 14 0s9 5 14 0 9-5 14 0" opacity=".65" />
        </g>
      {:else if slot === 2}
        <rect width="64" height="64" fill="#4d0f21" />
        <circle cx="32" cy="32" r="18" fill="none" stroke="#ff6b5a" stroke-width="5" />
        <circle cx="32" cy="32" r="10" fill="#ffb68c" />
      {:else if slot === 3}
        <rect width="64" height="64" fill="#2a1f60" />
        <path d="M8 48 L22 26 L30 38 L40 18 L56 48 Z" fill="#fbbf24" />
        <path d="M40 18 L44.5 26.5 L40 24 L35.8 26 Z" fill="#fff3c4" />
        <path d="M8 48 L16 36 L20 42 Z" fill="#f59e0b" />
      {:else if slot === 4}
        <rect width="64" height="64" fill="#0e2c5e" />
        <g fill="none" stroke="#7cc8ff" stroke-width="5" stroke-linecap="round">
          <path d="M18 34a12 12 0 0 1 12 12" />
          <path d="M18 24a22 22 0 0 1 22 22" />
          <path d="M18 14a32 32 0 0 1 32 32" opacity=".7" />
        </g>
        <circle cx="19" cy="45" r="4" fill="#7cc8ff" />
      {:else if slot === 5}
        <rect width="64" height="64" fill="#36214d" />
        <path d="M32 8 L46 30 L32 56 L18 30 Z" fill="#c6a8ff" />
        <path d="M32 8 L38 30 L32 56 L26 30 Z" fill="#e4d6ff" />
        <path d="M18 30 H46" stroke="#36214d" stroke-width="2" />
      {:else if slot === 6}
        <rect width="64" height="64" fill="#173f52" />
        <path d="M36 20 L60 12 V30 Z" fill="#fbbf24" opacity=".9" />
        <path d="M26 54 L28 24 H36 L38 54 Z" fill="#f8ecd4" />
        <rect x="26" y="34" width="12" height="4" fill="#e2593b" />
        <rect x="26" y="44" width="12" height="4" fill="#e2593b" />
        <rect x="27" y="16" width="10" height="8" rx="1" fill="#f8ecd4" />
        <path d="M25 16 L32 10 L39 16 Z" fill="#e2593b" />
      {:else if slot === 7}
        <rect width="64" height="64" fill="#560f1f" />
        <path d="M36 8 L18 36 H30 L26 56 L46 26 H34 Z" fill="#ff5a36" />
      {:else}
        <rect width="64" height="64" fill="#0d3828" />
        <g fill="none" stroke="#7ee8a6" stroke-width="4">
          <circle cx="32" cy="25" r="11" />
          <circle cx="24" cy="38" r="11" />
          <circle cx="40" cy="38" r="11" />
        </g>
      {/if}
    </g>
  </svg>
  {#if sheet > 0}
    <span class="sheet">{sheet + 1}</span>
  {/if}
</span>

<style>
  .avatar {
    position: relative;
    display: inline-grid;
    place-items: center;
    flex: none;
    width: var(--size);
    height: var(--size);
    border-radius: 50%;
  }

  .avatar svg {
    display: block;
    border-radius: 50%;
    animation: float 6s ease-in-out infinite;
    animation-delay: var(--delay);
    transform-origin: 50% 60%;
  }

  .avatar.ring::before {
    content: "";
    position: absolute;
    inset: -3px;
    border-radius: 50%;
    border: 1px solid color-mix(in srgb, var(--aura) 38%, transparent);
    transition:
      border-color 0.25s,
      transform 0.25s var(--ease);
  }

  :global(.lift:hover) .avatar.ring::before,
  .avatar.ring:hover::before {
    border-color: color-mix(in srgb, var(--aura) 75%, transparent);
    transform: scale(1.04);
  }

  .avatar.working svg {
    animation: bob 1.15s ease-in-out infinite;
  }

  .avatar.working::before {
    border-color: color-mix(in srgb, var(--aura) 70%, transparent);
    animation: halo 1.15s ease-in-out infinite;
  }

  .avatar.still svg {
    animation: none;
  }

  .sheet {
    position: absolute;
    right: -2px;
    bottom: -2px;
    min-width: calc(var(--size) * 0.42);
    height: calc(var(--size) * 0.42);
    border-radius: 99px;
    background: var(--bg);
    color: var(--text);
    font-size: calc(var(--size) * 0.28);
    font-weight: 700;
    display: grid;
    place-items: center;
  }

  @keyframes float {
    0%,
    100% {
      transform: translateY(0) rotate(0deg) scale(1);
    }
    30% {
      transform: translateY(-3.5%) rotate(-2.5deg) scale(1.02);
    }
    65% {
      transform: translateY(2%) rotate(2deg) scale(0.99);
    }
  }

  @keyframes bob {
    0%,
    100% {
      transform: translateY(0) rotate(-2deg) scale(0.98);
    }
    50% {
      transform: translateY(-8%) rotate(3deg) scale(1.03);
    }
  }

  @keyframes halo {
    0%,
    100% {
      transform: scale(1);
      opacity: 0.6;
    }
    50% {
      transform: scale(1.12);
      opacity: 1;
    }
  }
</style>
