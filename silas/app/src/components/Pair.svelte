<script lang="ts">
  import { onMount } from "svelte";
  import { pair } from "../lib/remote";
  import Brand from "./Brand.svelte";

  let code = $state("");
  let busy = $state(false);
  let failure = $state<string | null>(null);

  async function submit(event?: Event) {
    event?.preventDefault();
    if (busy || code.replace(/\D/g, "").length !== 6) return;
    busy = true;
    failure = null;
    try {
      await pair(code);
      history.replaceState(null, "", location.pathname);
      location.reload();
    } catch (error) {
      failure = String(error);
      busy = false;
    }
  }

  onMount(() => {
    const fromLink = new URLSearchParams(location.hash.slice(1)).get("pair");
    if (fromLink) {
      code = fromLink;
      void submit();
    }
  });
</script>

<main class="pair">
  <Brand size={56} live />
  <h1>Connect to Silas</h1>
  <p class="muted">
    On your computer, open Silas, then Settings → Phones. Scan the QR code there, or type its 6-digit code here.
  </p>
  <form onsubmit={submit}>
    <!-- svelte-ignore a11y_autofocus -->
    <input
      class="input code"
      bind:value={code}
      inputmode="numeric"
      autocomplete="one-time-code"
      maxlength="7"
      placeholder="123456"
      aria-label="Pairing code"
      autofocus
    />
    <button class="btn primary" type="submit" disabled={busy || code.replace(/\D/g, "").length !== 6}>
      {busy ? "Connecting…" : "Connect"}
    </button>
  </form>
  {#if failure}<p class="failure" role="alert">{failure}</p>{/if}
  <p class="note muted">Your phone needs to be on the same Wi-Fi as your computer, and Silas has to stay open there.</p>
</main>

<style>
  .pair {
    min-height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 32px 24px calc(32px + env(safe-area-inset-bottom));
    text-align: center;
  }

  h1 {
    margin: 6px 0 0;
    font-family: var(--serif);
    font-weight: 500;
    font-size: 28px;
  }

  p {
    margin: 0;
    max-width: 360px;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: min(100%, 300px);
    margin-top: 8px;
  }

  .code {
    height: 54px;
    text-align: center;
    font-family: var(--mono, monospace);
    font-size: 26px;
    letter-spacing: 0.3em;
  }

  .btn {
    height: 44px;
    justify-content: center;
  }

  .failure {
    color: var(--danger);
  }

  .note {
    font-size: 12.5px;
  }
</style>
