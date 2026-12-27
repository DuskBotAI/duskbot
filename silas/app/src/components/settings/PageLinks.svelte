<script lang="ts">
  import { onMount } from "svelte";
  import { api, errorText } from "../../lib/api";
  import { openExternal } from "../../lib/links";
  import { pages } from "../../lib/pages.svelte";
  import { remote } from "../../lib/remote";
  import { app } from "../../lib/state.svelte";
  import CloudflareSetup from "./CloudflareSetup.svelte";

  let confirming = $state(false);
  let replacing = $state(false);
  let busy = $state(false);
  let left = $state<string | null>(null);

  const sharing = $derived(pages.sharing);
  const count = $derived(sharing?.shares.length ?? 0);

  onMount(() => void pages.loadSharing());

  async function disconnect() {
    confirming = false;
    busy = true;
    try {
      left = await api.cloudflareDisconnect();
      replacing = false;
      await pages.loadSharing();
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
    busy = false;
  }
</script>

<section class="panel">
  <div>
    <h3>Page links</h3>
    <p class="note">Share a page your bots made with people who don’t have Silas.</p>
  </div>
  {#if left}
    <p class="note warn-text" role="alert">
      Cloudflare no longer accepted the token, so your shared pages may still be online. Delete “{left}” under Workers in
      <button class="link" onclick={() => openExternal("https://dash.cloudflare.com/?to=/:account/workers-and-pages")}>your Cloudflare dashboard</button>.
    </p>
  {/if}
  {#if remote.active}
    {#if !sharing?.account}<p class="note">Open Silas on your computer to connect Cloudflare.</p>{/if}
  {:else if sharing && (!sharing.account || !sharing.address || replacing)}
    <CloudflareSetup newToken={replacing} onDone={() => (replacing = false)} />
  {/if}
  {#if sharing?.account}
    {#if sharing.problem}<p class="note warn-text" role="status">{sharing.problem}</p>{/if}
    <p class="note">Connected to {sharing.account}. {count === 0 ? "No pages are shared." : count === 1 ? "1 page is shared." : `${count} pages are shared.`}</p>
    {#if !remote.active}
      <div class="row">
        {#if confirming}
          <span class="note">{count ? "Every shared link will stop working. " : ""}Disconnect?</span>
          <button class="btn small danger" onclick={disconnect}>Disconnect</button>
          <button class="btn small" onclick={() => (confirming = false)}>Cancel</button>
        {:else}
          {#if sharing.problem && !replacing}<button class="btn small" onclick={() => (replacing = true)}>Paste a new token</button>{/if}
          <button class="btn small ghost danger" disabled={busy} onclick={() => (confirming = true)}>{busy ? "Disconnecting…" : "Disconnect"}</button>
        {/if}
      </div>
    {/if}
  {/if}
</section>

<style>
  .note {
    margin: 0;
    line-height: 1.55;
  }

  .row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .link {
    color: var(--accent);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
