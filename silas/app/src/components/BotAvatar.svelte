<script lang="ts">
  import { auraFor, PORTRAITS, type BotMotion } from "../lib/avatars";

  let {
    index = 0,
    size = 32,
    motion = "idle",
    ring = true,
  }: { index?: number; size?: number; motion?: BotMotion; ring?: boolean } = $props();

  const slot = $derived(index % PORTRAITS);
  const sheet = $derived(Math.floor(index / PORTRAITS));
  const aura = $derived(auraFor(index));
  const clip = `clip-${Math.random().toString(36).slice(2)}`;
  const delay = $derived(`${-((index * 1.3) % 6)}s`);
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
        <rect width="64" height="64" fill="#22304a" />
        <g class="head">
          <g class="top">
            <path d="M31.5 19 V10" stroke="#c3cfe0" stroke-width="2.4" stroke-linecap="round" />
            <path d="M33 9 C37 11 40 14.5 41.5 18.5 H33 Z" fill="#a9c4f2" />
          </g>
          <rect x="13.5" y="29" width="5" height="11" rx="2.5" fill="#8c9bb5" />
          <rect x="45.5" y="29" width="5" height="11" rx="2.5" fill="#8c9bb5" />
          <rect x="16.5" y="19" width="31" height="29" rx="10" fill="#dbe3ee" />
          <rect x="20" y="26.5" width="24" height="13" rx="6.5" fill="#0c121d" />
          <g class="eyes">
            <rect x="24.5" y="29.5" width="4.4" height="7" rx="2.2" fill="#a9c4f2" />
            <rect x="35.1" y="29.5" width="4.4" height="7" rx="2.2" fill="#a9c4f2" />
          </g>
          <g class="mouth">
            <path d="M28.5 43.5 Q32 45.5 35.5 43.5" stroke="#1b263a" stroke-width="1.6" fill="none" stroke-linecap="round" />
          </g>
        </g>
      {:else if slot === 1}
        <rect width="64" height="64" fill="#0e2c5e" />
        <g class="head">
          <g class="top">
            <path d="M32 18 V11" stroke="#a9d8ff" stroke-width="2.4" stroke-linecap="round" />
            <circle cx="32" cy="9.5" r="3.4" fill="#ffd36b" />
          </g>
          <circle cx="32" cy="35" r="17" fill="#a9d8ff" />
          <g class="eyes">
            <circle cx="25.5" cy="33" r="4.6" fill="#0a1d3f" />
            <circle cx="38.5" cy="33" r="4.6" fill="#0a1d3f" />
            <circle cx="26.6" cy="31.8" r="1.6" fill="#ffffff" />
            <circle cx="39.6" cy="31.8" r="1.6" fill="#ffffff" />
          </g>
          <g class="mouth">
            <rect x="27" y="41.5" width="10" height="2.6" rx="1.3" fill="#0a1d3f" />
          </g>
        </g>
      {:else if slot === 2}
        <rect width="64" height="64" fill="#4d0f21" />
        <g class="head">
          <g class="top">
            <path d="M22 20 L17 12" stroke="#ffb68c" stroke-width="2.4" stroke-linecap="round" />
            <path d="M42 20 L47 12" stroke="#ffb68c" stroke-width="2.4" stroke-linecap="round" />
            <circle cx="17" cy="11" r="2.6" fill="#ff6b5a" />
            <circle cx="47" cy="11" r="2.6" fill="#ff6b5a" />
          </g>
          <rect x="14" y="19" width="36" height="30" rx="13" fill="#ffb68c" />
          <circle cx="32" cy="32" r="8.5" fill="#3a0b18" />
          <g class="eyes">
            <circle cx="32" cy="32" r="4.6" fill="#ff6b5a" />
            <circle cx="33.6" cy="30.4" r="1.5" fill="#ffe2d4" />
          </g>
          <g class="mouth">
            <path d="M26 43 H38" stroke="#3a0b18" stroke-width="2" stroke-linecap="round" />
          </g>
        </g>
      {:else if slot === 3}
        <rect width="64" height="64" fill="#2a1f60" />
        <g class="head">
          <g class="top">
            <path d="M26 18 L21 11 M38 18 L43 11" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round" />
          </g>
          <rect x="12" y="18" width="40" height="30" rx="7" fill="#fbbf24" />
          <rect x="16.5" y="22.5" width="25" height="21" rx="4" fill="#1d1546" />
          <g class="eyes">
            <path d="M22 31 Q24.5 28 27 31 M31 31 Q33.5 28 36 31" stroke="#fff3c4" stroke-width="2.2" fill="none" stroke-linecap="round" />
          </g>
          <g class="mouth">
            <path d="M25.5 37 Q29 39.5 32.5 37" stroke="#fff3c4" stroke-width="1.8" fill="none" stroke-linecap="round" />
          </g>
          <circle cx="46.5" cy="27" r="2" fill="#2a1f60" />
          <circle cx="46.5" cy="33.5" r="2" fill="#2a1f60" />
          <rect x="44.5" y="38.5" width="4" height="5" rx="1" fill="#f59e0b" />
        </g>
      {:else if slot === 4}
        <rect width="64" height="64" fill="#0e2c5e" />
        <g class="head">
          <g class="top">
            <g fill="none" stroke="#7cc8ff" stroke-width="2" stroke-linecap="round" opacity=".85"><path d="M41 12 a6 6 0 0 1 4 4" /><path d="M42 7.5 a11 11 0 0 1 7.5 7.5" /></g>
          </g>
          <path d="M14 46 V32 A18 18 0 0 1 50 32 V46 Z" fill="#7cc8ff" />
          <rect x="11" y="44" width="42" height="7" rx="3.5" fill="#4f9fe0" />
          <rect x="19" y="27" width="26" height="10" rx="5" fill="#0a2145" />
          <g class="eyes">
            <circle cx="26" cy="32" r="2.6" fill="#c9ecff" />
            <circle cx="38" cy="32" r="2.6" fill="#c9ecff" />
          </g>
        </g>
      {:else if slot === 5}
        <rect width="64" height="64" fill="#36214d" />
        <g class="head">
          <g class="top">
            <path d="M32 6 L36 12 L32 18 L28 12 Z" fill="#e4d6ff" />
          </g>
          <path d="M14 26 Q14 20 20 20 H44 Q50 20 50 26 V40 Q50 50 40 50 H24 Q14 50 14 40 Z" fill="#c6a8ff" />
          <g class="eyes">
            <rect x="20" y="27" width="8" height="8" rx="2.5" fill="#2a1840" />
            <rect x="36" y="27" width="8" height="8" rx="2.5" fill="#2a1840" />
            <circle cx="25.5" cy="29.5" r="1.4" fill="#e4d6ff" />
            <circle cx="41.5" cy="29.5" r="1.4" fill="#e4d6ff" />
          </g>
          <g class="mouth">
            <path d="M26 42 H38" stroke="#2a1840" stroke-width="2" stroke-linecap="round" stroke-dasharray="2.4 1.6" />
          </g>
        </g>
      {:else if slot === 6}
        <rect width="64" height="64" fill="#173f52" />
        <g class="head">
          <rect x="19" y="18" width="26" height="34" rx="11" fill="#f8ecd4" />
          <path d="M17 20 Q32 8 47 20 Z" fill="#e2593b" />
          <g class="top">
            <rect x="30" y="8" width="4" height="5" rx="1" fill="#fbbf24" />
          </g>
          <rect x="22.5" y="26" width="19" height="10" rx="5" fill="#123241" />
          <g class="eyes">
            <circle cx="27.5" cy="31" r="2.4" fill="#4ce0d2" />
            <circle cx="36.5" cy="31" r="2.4" fill="#4ce0d2" />
          </g>
          <rect x="19" y="40" width="26" height="3.4" fill="#e2593b" />
          <g class="mouth">
            <path d="M28.5 46.5 Q32 48.5 35.5 46.5" stroke="#123241" stroke-width="1.6" fill="none" stroke-linecap="round" />
          </g>
        </g>
      {:else if slot === 7}
        <rect width="64" height="64" fill="#560f1f" />
        <g class="head">
          <g class="top">
            <path d="M35 5 L27 15 H32 L29.5 21 L38 11 H33 Z" fill="#ffd36b" />
          </g>
          <rect x="12" y="21" width="40" height="28" rx="9" fill="#ff7a4d" />
          <rect x="8.5" y="30" width="4" height="10" rx="2" fill="#d94a2a" />
          <rect x="51.5" y="30" width="4" height="10" rx="2" fill="#d94a2a" />
          <path d="M20 29.5 L27 28.5 M44 29.5 L37 28.5" stroke="#3a0912" stroke-width="2.2" stroke-linecap="round" />
          <g class="eyes">
            <rect x="20" y="32.5" width="7" height="5" rx="2.5" fill="#3a0912" />
            <rect x="37" y="32.5" width="7" height="5" rx="2.5" fill="#3a0912" />
          </g>
          <g class="mouth">
            <rect x="24" y="41.5" width="16" height="4" rx="2" fill="#3a0912" />
            <path d="M28 41.5 V45.5 M32 41.5 V45.5 M36 41.5 V45.5" stroke="#ff7a4d" stroke-width="1" />
          </g>
        </g>
      {:else}
        <rect width="64" height="64" fill="#16373f" />
        <g class="head">
          <g class="top">
            <path d="M32 19 V13" stroke="#7ee8a6" stroke-width="2.2" stroke-linecap="round" />
            <path d="M32 13 C32 8 36 5 41 6 C41 11 37 14 32 13 Z" fill="#7ee8a6" />
            <path d="M32 14 C32 10 29 8 25 8.5 C25 12 28 14.5 32 14 Z" fill="#4cc27f" />
          </g>
          <ellipse cx="32" cy="35" rx="18" ry="15.5" fill="#d7f5c4" />
          <g class="eyes">
            <circle cx="25.5" cy="34" r="3" fill="#0b2a1d" />
            <circle cx="38.5" cy="34" r="3" fill="#0b2a1d" />
          </g>
          <circle cx="21" cy="40" r="2.6" fill="#ff9fb4" opacity=".7" />
          <circle cx="43" cy="40" r="2.6" fill="#ff9fb4" opacity=".7" />
          <g class="mouth">
            <path d="M29 40.5 Q32 43 35 40.5" stroke="#0b2a1d" stroke-width="1.7" fill="none" stroke-linecap="round" />
          </g>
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
  }

  .head,
  .top,
  .eyes,
  .mouth {
    transform-box: fill-box;
    transform-origin: 50% 50%;
  }

  .head {
    transform-origin: 50% 80%;
  }

  .top {
    transform-origin: 50% 100%;
  }

  .idle .head,
  .done .head {
    animation: float 6s ease-in-out var(--delay) infinite;
  }

  .idle .eyes,
  .talking .eyes,
  .done .eyes {
    animation: blink 5.2s linear var(--delay) infinite;
  }

  .thinking .head {
    animation: ponder 3.6s ease-in-out infinite;
  }

  .thinking .eyes {
    animation: look-around 3.6s var(--ease) infinite;
  }

  .thinking .top {
    animation: sway 1.8s ease-in-out infinite;
  }

  .working .head {
    animation: bob 0.9s ease-in-out infinite;
  }

  .working .eyes {
    animation: scan 1.5s ease-in-out infinite;
  }

  .working .top {
    animation: sway 0.45s ease-in-out infinite;
  }

  .talking .head {
    animation: nod 1.3s ease-in-out infinite;
  }

  .talking .mouth {
    animation: speak 0.72s ease-in-out infinite;
  }

  .waiting .head {
    animation: call 2.4s var(--ease) infinite;
  }

  .waiting .top {
    animation: sway 0.6s ease-in-out infinite;
  }

  .done svg {
    animation: hop 0.6s var(--ease);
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

  .avatar.thinking::after,
  .avatar.working::after {
    content: "";
    position: absolute;
    inset: -4px;
    border-radius: 50%;
    padding: 2px;
    background: conic-gradient(from 0deg, transparent 35%, var(--aura));
    mask:
      linear-gradient(#000 0 0) content-box exclude,
      linear-gradient(#000 0 0);
    animation: orbit 2.2s linear infinite;
  }

  .avatar.working::after {
    animation-duration: 1.1s;
  }

  .avatar.talking::before {
    border-color: color-mix(in srgb, var(--aura) 70%, transparent);
    animation: halo 1.3s ease-in-out infinite;
  }

  .avatar.waiting::before {
    border-color: var(--warn);
    animation: halo 1.2s ease-in-out infinite;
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
    font-weight: 600;
    display: grid;
    place-items: center;
  }

  @keyframes float {
    0%,
    100% {
      transform: none;
    }
    30% {
      transform: translateY(-1.6px) rotate(-2.5deg);
    }
    65% {
      transform: translateY(0.8px) rotate(2deg);
    }
  }

  @keyframes blink {
    0%,
    46%,
    50%,
    90%,
    93%,
    96%,
    100% {
      transform: none;
    }
    48%,
    91.5%,
    94.5% {
      transform: scaleY(0.08);
    }
  }

  @keyframes ponder {
    0%,
    100% {
      transform: rotate(-5deg);
    }
    50% {
      transform: translateY(-1.5px) rotate(5deg);
    }
  }

  @keyframes look-around {
    0%,
    40% {
      transform: translate(-2.2px, -1.6px);
    }
    45% {
      transform: scaleY(0.08);
    }
    50%,
    92% {
      transform: translate(2.2px, -1.6px);
    }
    96% {
      transform: scaleY(0.08);
    }
    100% {
      transform: translate(-2.2px, -1.6px);
    }
  }

  @keyframes sway {
    0%,
    100% {
      transform: rotate(-9deg);
    }
    50% {
      transform: rotate(9deg);
    }
  }

  @keyframes bob {
    0%,
    100% {
      transform: translateY(1.4px) scale(1.02, 0.97);
    }
    50% {
      transform: translateY(-2px) scale(0.99, 1.02);
    }
  }

  @keyframes scan {
    0%,
    100% {
      transform: translate(-2px, 1px);
    }
    50% {
      transform: translate(2px, 1px);
    }
  }

  @keyframes nod {
    0%,
    100% {
      transform: none;
    }
    35% {
      transform: translateY(1.2px) rotate(-1.5deg);
    }
    70% {
      transform: translateY(-1.2px) rotate(1.5deg);
    }
  }

  @keyframes speak {
    0%,
    100% {
      transform: none;
    }
    25% {
      transform: scale(0.8, 2.3);
    }
    45% {
      transform: scale(1.05, 1.1);
    }
    70% {
      transform: scale(0.7, 1.9);
    }
  }

  @keyframes call {
    0%,
    45%,
    100% {
      transform: none;
    }
    10%,
    30% {
      transform: translateY(-4px) rotate(4deg);
    }
    20% {
      transform: translateY(0) rotate(-3deg);
    }
  }

  @keyframes hop {
    30% {
      transform: translateY(-18%) scale(0.98, 1.04);
    }
    65% {
      transform: translateY(0) scale(1.05, 0.95);
    }
  }

  @keyframes orbit {
    to {
      transform: rotate(1turn);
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
