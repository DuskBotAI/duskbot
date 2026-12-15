<script lang="ts">
  let { size = 28 }: { size?: number } = $props();
</script>

<svg class="brand" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
  <rect width="64" height="64" rx="16" fill="#0b1f15" />
  <path d="M31 14 L31 37 L45 37 Z" fill="#a8f08a" />
  <path d="M29 20 L29 37 L21 37 Z" fill="#a8f08a" opacity=".7" />
  <path d="M18 40 H48 L44 45 H22 Z" fill="#a8f08a" />
  <path d="M10 47 H54 A22 22 0 0 1 10 47 Z" fill="#5be49b" />
</svg>

<style>
  .brand {
    flex: none;
    display: block;
  }
</style>
