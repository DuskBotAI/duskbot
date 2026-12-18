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
        <rect width="64" height="64" fill="#0d3828" />
        <path d="M31.5 19 V10" stroke="#b6f39b" stroke-width="2.4" stroke-linecap="round" />
        <path d="M33 9 C37 11 40 14.5 41.5 18.5 H33 Z" fill="#5be49b" />
        <rect x="13.5" y="29" width="5" height="11" rx="2.5" fill="#5fc985" />
        <rect x="45.5" y="29" width="5" height="11" rx="2.5" fill="#5fc985" />
        <rect x="16.5" y="19" width="31" height="29" rx="10" fill="#b9f39d" />
        <rect x="20" y="26.5" width="24" height="13" rx="6.5" fill="#071a10" />
        <rect x="24.5" y="29.5" width="4.4" height="7" rx="2.2" fill="#5be49b" />
        <rect x="35.1" y="29.5" width="4.4" height="7" rx="2.2" fill="#5be49b" />
        <path d="M28.5 43.5 Q32 45.5 35.5 43.5" stroke="#0b2618" stroke-width="1.6" fill="none" stroke-linecap="round" />
      {:else if slot === 1}
        <rect width="64" height="64" fill="#0e2c5e" />
        <path d="M32 18 V11" stroke="#a9d8ff" stroke-width="2.4" stroke-linecap="round" />
        <circle cx="32" cy="9.5" r="3.4" fill="#ffd36b" />
        <circle cx="32" cy="35" r="17" fill="#a9d8ff" />
        <circle cx="25.5" cy="33" r="4.6" fill="#0a1d3f" />
        <circle cx="38.5" cy="33" r="4.6" fill="#0a1d3f" />
        <circle cx="26.6" cy="31.8" r="1.6" fill="#ffffff" />
        <circle cx="39.6" cy="31.8" r="1.6" fill="#ffffff" />
        <rect x="27" y="41.5" width="10" height="2.6" rx="1.3" fill="#0a1d3f" />
      {:else if slot === 2}
        <rect width="64" height="64" fill="#4d0f21" />
        <path d="M22 20 L17 12" stroke="#ffb68c" stroke-width="2.4" stroke-linecap="round" />
        <path d="M42 20 L47 12" stroke="#ffb68c" stroke-width="2.4" stroke-linecap="round" />
        <circle cx="17" cy="11" r="2.6" fill="#ff6b5a" />
        <circle cx="47" cy="11" r="2.6" fill="#ff6b5a" />
        <rect x="14" y="19" width="36" height="30" rx="13" fill="#ffb68c" />
        <circle cx="32" cy="32" r="8.5" fill="#3a0b18" />
        <circle cx="32" cy="32" r="4.6" fill="#ff6b5a" />
        <circle cx="33.6" cy="30.4" r="1.5" fill="#ffe2d4" />
        <path d="M26 43 H38" stroke="#3a0b18" stroke-width="2" stroke-linecap="round" />
      {:else if slot === 3}
        <rect width="64" height="64" fill="#2a1f60" />
        <path d="M26 18 L21 11 M38 18 L43 11" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round" />
        <rect x="12" y="18" width="40" height="30" rx="7" fill="#fbbf24" />
        <rect x="16.5" y="22.5" width="25" height="21" rx="4" fill="#1d1546" />
        <path d="M22 31 Q24.5 28 27 31 M31 31 Q33.5 28 36 31" stroke="#fff3c4" stroke-width="2.2" fill="none" stroke-linecap="round" />
        <path d="M25.5 37 Q29 39.5 32.5 37" stroke="#fff3c4" stroke-width="1.8" fill="none" stroke-linecap="round" />
        <circle cx="46.5" cy="27" r="2" fill="#2a1f60" />
        <circle cx="46.5" cy="33.5" r="2" fill="#2a1f60" />
        <rect x="44.5" y="38.5" width="4" height="5" rx="1" fill="#f59e0b" />
      {:else if slot === 4}
        <rect width="64" height="64" fill="#0e2c5e" />
        <g fill="none" stroke="#7cc8ff" stroke-width="2" stroke-linecap="round" opacity=".85">
        <path d="M41 12 a6 6 0 0 1 4 4" /><path d="M42 7.5 a11 11 0 0 1 7.5 7.5" />
        </g>
        <path d="M14 46 V32 A18 18 0 0 1 50 32 V46 Z" fill="#7cc8ff" />
        <rect x="11" y="44" width="42" height="7" rx="3.5" fill="#4f9fe0" />
        <rect x="19" y="27" width="26" height="10" rx="5" fill="#0a2145" />
        <circle cx="26" cy="32" r="2.6" fill="#c9ecff" />
        <circle cx="38" cy="32" r="2.6" fill="#c9ecff" />
      {:else if slot === 5}
        <rect width="64" height="64" fill="#36214d" />
        <path d="M32 6 L36 12 L32 18 L28 12 Z" fill="#e4d6ff" />
        <path d="M14 26 Q14 20 20 20 H44 Q50 20 50 26 V40 Q50 50 40 50 H24 Q14 50 14 40 Z" fill="#c6a8ff" />
        <rect x="20" y="27" width="8" height="8" rx="2.5" fill="#2a1840" />
        <rect x="36" y="27" width="8" height="8" rx="2.5" fill="#2a1840" />
        <circle cx="25.5" cy="29.5" r="1.4" fill="#e4d6ff" />
        <circle cx="41.5" cy="29.5" r="1.4" fill="#e4d6ff" />
        <path d="M26 42 H38" stroke="#2a1840" stroke-width="2" stroke-linecap="round" stroke-dasharray="2.4 1.6" />
      {:else if slot === 6}
        <rect width="64" height="64" fill="#173f52" />
        <rect x="19" y="18" width="26" height="34" rx="11" fill="#f8ecd4" />
        <path d="M17 20 Q32 8 47 20 Z" fill="#e2593b" />
        <rect x="30" y="8" width="4" height="5" rx="1" fill="#fbbf24" />
        <rect x="22.5" y="26" width="19" height="10" rx="5" fill="#123241" />
        <circle cx="27.5" cy="31" r="2.4" fill="#4ce0d2" />
        <circle cx="36.5" cy="31" r="2.4" fill="#4ce0d2" />
        <rect x="19" y="40" width="26" height="3.4" fill="#e2593b" />
        <path d="M28.5 46.5 Q32 48.5 35.5 46.5" stroke="#123241" stroke-width="1.6" fill="none" stroke-linecap="round" />
      {:else if slot === 7}
        <rect width="64" height="64" fill="#560f1f" />
        <path d="M35 5 L27 15 H32 L29.5 21 L38 11 H33 Z" fill="#ffd36b" />
        <rect x="12" y="21" width="40" height="28" rx="9" fill="#ff7a4d" />
        <rect x="8.5" y="30" width="4" height="10" rx="2" fill="#d94a2a" />
        <rect x="51.5" y="30" width="4" height="10" rx="2" fill="#d94a2a" />
        <path d="M20 29.5 L27 28.5 M44 29.5 L37 28.5" stroke="#3a0912" stroke-width="2.2" stroke-linecap="round" />
        <rect x="20" y="32.5" width="7" height="5" rx="2.5" fill="#3a0912" />
        <rect x="37" y="32.5" width="7" height="5" rx="2.5" fill="#3a0912" />
        <rect x="24" y="41.5" width="16" height="4" rx="2" fill="#3a0912" />
        <path d="M28 41.5 V45.5 M32 41.5 V45.5 M36 41.5 V45.5" stroke="#ff7a4d" stroke-width="1" />
      {:else}
        <rect width="64" height="64" fill="#0d3828" />
        <path d="M32 19 V13" stroke="#7ee8a6" stroke-width="2.2" stroke-linecap="round" />
        <path d="M32 13 C32 8 36 5 41 6 C41 11 37 14 32 13 Z" fill="#7ee8a6" />
        <path d="M32 14 C32 10 29 8 25 8.5 C25 12 28 14.5 32 14 Z" fill="#4cc27f" />
        <ellipse cx="32" cy="35" rx="18" ry="15.5" fill="#d7f5c4" />
        <circle cx="25.5" cy="34" r="3" fill="#0b2a1d" />
        <circle cx="38.5" cy="34" r="3" fill="#0b2a1d" />
        <circle cx="21" cy="40" r="2.6" fill="#ff9fb4" opacity=".7" />
        <circle cx="43" cy="40" r="2.6" fill="#ff9fb4" opacity=".7" />
        <path d="M29 40.5 Q32 43 35 40.5" stroke="#0b2a1d" stroke-width="1.7" fill="none" stroke-linecap="round" />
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
