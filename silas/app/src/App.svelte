<script lang="ts">
  import { onMount } from "svelte";
  import { app } from "./lib/state.svelte";
  import Brand from "./components/Brand.svelte";
  import Onboarding from "./components/Onboarding.svelte";
  import Shell from "./components/Shell.svelte";

  let onboarding = $state<boolean | null>(null);

  onMount(async () => {
    await app.boot();
    onboarding = !app.profile;
  });

  async function retry() {
    app.bootError = null;
    await app.boot();
    onboarding = !app.profile;
  }
</script>

<div class="root" class:reduced={app.reducedMotion}>
  {#if app.bootError}
    <div class="splash">
      <Brand size={56} />
      <h1>Couldn’t open your workspace</h1>
      <p class="selectable">{app.bootError}</p>
      <p class="muted">Check the data folder and its permissions, then try again.</p>
      <button class="btn primary" onclick={retry}>Try again</button>
    </div>
  {:else if !app.booted || onboarding === null}
    <div class="splash">
      <Brand size={64} />
      <span class="spinner" aria-hidden="true"></span>
      <p class="muted">Opening your workspace…</p>
    </div>
  {:else if onboarding}
    <Onboarding onDone={() => (onboarding = false)} />
  {:else}
    <Shell />
  {/if}
</div>

<style>
  .root {
    height: 100%;
  }

  .splash {
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    text-align: center;
    padding: 24px;
  }

  .splash h1 {
    margin: 6px 0 0;
    font-size: 22px;
  }

  .splash p {
    margin: 0;
    max-width: 440px;
  }

  .spinner {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 2px solid var(--border-strong);
    border-top-color: var(--accent);
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
