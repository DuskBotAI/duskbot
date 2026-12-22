<script lang="ts">
  import { onMount } from "svelte";
  import { app } from "./lib/state.svelte";
  import { loadProgress } from "./lib/onboarding";
  import { forgetToken, remote } from "./lib/remote";
  import Brand from "./components/Brand.svelte";
  import Onboarding from "./components/Onboarding.svelte";
  import Shell from "./components/Shell.svelte";

  let onboarding = $state<boolean | null>(null);

  $effect(() => {
    void app.activeChat?.id;
    app.markSeen();
  });

  onMount(async () => {
    const seen = () => app.markSeen();
    window.addEventListener("focus", seen);
    document.addEventListener("visibilitychange", seen);
    await app.boot();
    onboarding = !app.profile || loadProgress() !== null;
  });

  async function retry() {
    app.bootError = null;
    await app.boot();
    onboarding = !app.profile || loadProgress() !== null;
  }
</script>

<div class="root" class:reduced={app.reducedMotion}>
  {#if app.bootError}
    <div class="splash">
      <Brand size={56} />
      <h1>Couldn’t open your workspace</h1>
      <p class="selectable">{app.bootError}</p>
      {#if remote.active}
        <p class="muted">Check that Silas is open on your computer and that this device is on the same Wi-Fi.</p>
        <button class="btn primary" onclick={retry}>Try again</button>
        <button class="btn ghost" onclick={() => { forgetToken(); location.reload(); }}>Pair again</button>
      {:else}
        <p class="muted">Check the data folder and its permissions, then try again.</p>
        <button class="btn primary" onclick={retry}>Try again</button>
      {/if}
    </div>
  {:else if !app.booted || onboarding === null}
    <div class="booting" role="status" aria-label="Opening your workspace">
      <aside>
        <span class="skeleton" style:width="96px" style:height="22px"></span>
        <span class="skeleton" style:height="34px" style:border-radius="99px"></span>
        <span class="skeleton" style:height="38px"></span>
        {#each [0, 1, 2, 3] as i (i)}
          <div class="bot-row">
            <span class="skeleton" style:width="38px" style:height="38px" style:border-radius="50%"></span>
            <div>
              <span class="skeleton" style:width="{70 - i * 8}%" style:height="11px"></span>
              <span class="skeleton" style:width="{90 - i * 6}%" style:height="8px"></span>
            </div>
          </div>
        {/each}
      </aside>
      <section>
        <Brand size={56} live />
        <p class="muted">Opening your workspace…</p>
      </section>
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

  .booting {
    height: 100%;
    display: grid;
    grid-template-columns: var(--sidebar-w) 1fr;
  }

  .booting aside {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 22px 16px;
    background: var(--rail);
    border-right: 1px solid var(--border);
  }

  @media (max-width: 719px) {
    .booting {
      grid-template-columns: minmax(0, 1fr);
    }

    .booting section {
      display: none;
    }
  }

  .bot-row {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .bot-row div {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .booting section {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    animation: breathe 2.4s ease-in-out infinite;
  }

  .booting section p {
    margin: 0;
  }

  @keyframes breathe {
    50% {
      opacity: 0.55;
    }
  }
</style>
