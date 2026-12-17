<script lang="ts">
  let { size = 28 }: { size?: number } = $props();
  const id = Math.random().toString(36).slice(2);
</script>

<svg class="brand" width={size} height={size} viewBox="0 0 1024 1024" aria-hidden="true">
  <defs>
    <linearGradient id="tile-{id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#15402b" />
      <stop offset="1" stop-color="#04100a" />
    </linearGradient>
    <linearGradient id="head-{id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d0fab3" />
      <stop offset="1" stop-color="#8ee37c" />
    </linearGradient>
    <linearGradient id="eye-{id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#7dffc0" />
      <stop offset="1" stop-color="#38c97f" />
    </linearGradient>
  </defs>
  <rect x="48" y="48" width="928" height="928" rx="216" fill="url(#tile-{id})" />
  <g transform="translate(0 22)">
    <path d="M507 342 V176" stroke="#b6f39b" stroke-width="32" stroke-linecap="round" />
    <path d="M531 160 C600 196 650 250 672 318 L531 318 Z" fill="#5be49b" />
    <rect x="214" y="478" width="78" height="184" rx="39" fill="#5fc985" />
    <rect x="732" y="478" width="78" height="184" rx="39" fill="#5fc985" />
    <rect x="262" y="330" width="500" height="470" rx="160" fill="url(#head-{id})" />
    <rect x="318" y="448" width="388" height="208" rx="104" fill="#071a10" />
    <rect x="392" y="498" width="70" height="108" rx="35" fill="url(#eye-{id})" />
    <rect x="562" y="498" width="70" height="108" rx="35" fill="url(#eye-{id})" />
    <path d="M454 718 Q512 748 570 718" stroke="#0b2618" stroke-width="24" fill="none" stroke-linecap="round" />
  </g>
</svg>

<style>
  .brand {
    flex: none;
    display: block;
  }
</style>
