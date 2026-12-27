<script lang="ts">
  import { api, errorText } from "../../lib/api";
  import { openExternal } from "../../lib/links";
  import { pages } from "../../lib/pages.svelte";
  import type { CloudflareAccount } from "../../lib/types";

  let { newToken = false, onDone = () => {} }: { newToken?: boolean; onDone?: () => void } = $props();

  /** Opens Cloudflare's form with these permissions filled in. */
  const PERMISSIONS = [
    { key: "workers_scripts", type: "edit" },
    { key: "account_settings", type: "read" },
  ];
  const TOKEN_PAGE = `https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=${encodeURIComponent(JSON.stringify(PERMISSIONS))}&accountId=*&zoneId=all&name=Silas`;

  let token = $state("");
  let name = $state("");
  let accounts = $state<CloudflareAccount[]>([]);
  let busy = $state(false);
  let failure = $state("");

  const connected = $derived(Boolean(pages.sharing?.account) && !newToken);

  async function run(step: () => Promise<void>) {
    busy = true;
    failure = "";
    try {
      await step();
    } catch (error) {
      failure = errorText(error);
    }
    busy = false;
  }

  const connect = (account: string | null) =>
    run(async () => {
      accounts = await api.cloudflareConnect(token, account);
      if (accounts.length) return;
      token = "";
      await pages.loadSharing();
      onDone();
    });

  const setAddress = () =>
    run(async () => {
      pages.sharing = await api.cloudflareAddressSet(name);
    });
</script>

{#if connected}
  <p class="note">Your Cloudflare account has no web address yet. Choose one; it will be part of every link and is hard to change later.</p>
  <form onsubmit={(e) => { e.preventDefault(); void setAddress(); }}>
    <label class="address input">
      <input bind:value={name} placeholder="your-name" aria-label="Address" autocomplete="off" spellcheck="false" maxlength="63" />
      <span>.workers.dev</span>
    </label>
    <button class="btn primary" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Use this address"}</button>
  </form>
{:else if accounts.length}
  <p class="note">This token can use more than one account. Which one should hold your pages?</p>
  <div class="choices">
    {#each accounts as account (account.id)}
      <button class="btn" disabled={busy} onclick={() => connect(account.id)}>{account.name}</button>
    {/each}
  </div>
{:else}
  <p class="note">Shared pages live on your own free Cloudflare account. You set it up once, in about three minutes.</p>
  <ol>
    <li>Sign in to Cloudflare, or <button class="link" onclick={() => openExternal("https://dash.cloudflare.com/sign-up")}>make a free account</button>.</li>
    <li>
      Open <button class="link" onclick={() => openExternal(TOKEN_PAGE)}>this token form</button>, which is already filled in. Press “Continue to summary”, then “Create Token”.
    </li>
    <li>Copy the token and paste it here. It stays in this computer’s keychain.</li>
  </ol>
  <form onsubmit={(e) => { e.preventDefault(); void connect(null); }}>
    <input class="input" type="password" autocomplete="off" spellcheck="false" placeholder="Cloudflare token" aria-label="Cloudflare token" bind:value={token} />
    <button class="btn primary" disabled={busy || !token.trim()}>{busy ? "Connecting…" : "Connect"}</button>
  </form>
{/if}
{#if failure}<p class="note warn-text" role="alert">{failure}</p>{/if}

<style>
  .note {
    margin: 0;
    line-height: 1.55;
  }

  ol {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding-left: 20px;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--soft);
  }

  .link {
    color: var(--accent);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  form,
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  form .input {
    flex: 1 1 200px;
    min-width: 0;
  }

  .address {
    display: flex;
    align-items: center;
  }

  .address input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: none;
    font: inherit;
    color: var(--text);
  }

  .address span {
    color: var(--muted);
  }
</style>
