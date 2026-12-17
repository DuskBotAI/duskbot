<script lang="ts">
  import { api, errorText } from "../../lib/api";
  import { openExternal, pickFile } from "../../lib/links";

  let { onConnected, upgrade = null }: { onConnected: () => void; upgrade?: string | null } = $props();

  const GOOGLE_APIS = [
    { id: "gmail.googleapis.com", name: "Gmail" },
    { id: "drive.googleapis.com", name: "Google Drive" },
    { id: "sheets.googleapis.com", name: "Google Sheets" },
    { id: "calendar-json.googleapis.com", name: "Google Calendar" },
  ];

  let mode = $state<"oauth" | "password">("oauth");
  let address = $state("");
  let password = $state("");
  let busy = $state(false);
  let gmail = $state<{ text: string; ok: boolean } | null>(null);
  /** "saved" once Silas has the Google client, a found client file's path, or null when it must ask. */
  let clientSource = $state<string | null>(null);

  $effect(() => {
    api.googleClientSource().then((source) => (clientSource = source), () => (clientSource = null));
  });

  /** Asks for the client file only when Silas has none saved and found none in Downloads, Desktop or Documents. */
  async function connectOauth(chooseFile = false) {
    busy = true;
    gmail = null;
    try {
      const clientFile = chooseFile || !clientSource ? await pickFile("Google desktop client file", ["json"]) : null;
      if ((chooseFile || !clientSource) && !clientFile) return;
      const outcome = await api.gmailConnect({ mode: "oauth", clientFile: clientFile ?? undefined });
      gmail = { text: outcome.message, ok: outcome.ok };
      if (outcome.ok) {
        clientSource = "saved";
        onConnected();
      }
    } catch (error) {
      gmail = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function connectPassword(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    gmail = null;
    try {
      const outcome = await api.gmailConnect({ mode: "password", address: address.trim(), password });
      gmail = { text: outcome.message, ok: outcome.ok };
      if (outcome.ok) {
        password = "";
        onConnected();
      }
    } catch (error) {
      gmail = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }
</script>

{#if upgrade}
  <div class="upgrade">
    <p class="note warn-text">{upgrade}</p>
    <button class="btn small" onclick={() => connectOauth()} disabled={busy}>Reconnect with Google</button>
  </div>
{/if}
<div class="seg" role="tablist">
  <button role="tab" aria-selected={mode === "oauth"} class:on={mode === "oauth"} onclick={() => (mode = "oauth")}>Connect with Google</button>
  <button role="tab" aria-selected={mode === "password"} class:on={mode === "password"} onclick={() => (mode = "password")}>App password</button>
</div>
{#if mode === "oauth"}
  <ol class="steps">
    <li>
      In
      <button class="link" onclick={() => openExternal("https://console.cloud.google.com/apis/credentials")}>Google Cloud Console</button>,
      create an OAuth client ID of type <em>Desktop app</em> and download its JSON file.
    </li>
    <li>
      In the same project, turn on the
      {#each GOOGLE_APIS as api, i (api.id)}<button class="link" onclick={() => openExternal(`https://console.cloud.google.com/apis/library/${api.id}`)}>{api.name}</button>{i < GOOGLE_APIS.length - 2 ? ", " : i === GOOGLE_APIS.length - 2 ? " and " : ""}{/each}
      APIs.
    </li>
    <li>
      On the
      <button class="link" onclick={() => openExternal("https://console.cloud.google.com/auth/audience")}>OAuth audience page</button>,
      choose <em>Publish app</em>. While it stays in testing, Google signs Silas out every 7 days.
    </li>
    <li>Choose Connect. One Google sign-in opens Gmail, Drive, Docs, Sheets and Calendar; tick every box.</li>
  </ol>
  {#if clientSource === "saved"}
    <p class="note ok-text">Silas already has your Google client, so Connect goes straight to Google’s sign-in.</p>
  {:else if clientSource}
    <p class="note ok-text">Found your Google client file: {clientSource.split(/[\\/]/).pop()}. Connect uses it and remembers it.</p>
  {:else}
    <p class="note">Connect asks for the downloaded JSON file once. Silas remembers it after that.</p>
  {/if}
  <div class="row">
    <button class="btn primary" onclick={() => connectOauth()} disabled={busy}>Connect with Google</button>
    {#if clientSource}<button class="btn ghost" onclick={() => connectOauth(true)} disabled={busy}>Use a different client file</button>{/if}
  </div>
{:else}
  <form class="form" onsubmit={connectPassword}>
    <p class="note">
      Create a 16-character
      <button type="button" class="link" onclick={() => openExternal("https://myaccount.google.com/apppasswords")}>app password</button>
      (Google asks for 2-Step Verification first). Silas reads mail over IMAP.
    </p>
    <div class="two">
      <label class="field"><span>Gmail address</span><input class="input" bind:value={address} placeholder="you@gmail.com" spellcheck="false" /></label>
      <label class="field"><span>App password</span><input class="input" type="password" bind:value={password} autocomplete="off" /></label>
    </div>
    <div class="row"><button class="btn primary" type="submit" disabled={busy || !address.trim() || !password}>Connect</button></div>
  </form>
{/if}
{#if gmail}<p class="note" class:ok-text={gmail.ok} class:warn-text={!gmail.ok}>{gmail.text}</p>{/if}

<style>
  .upgrade {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--warn-soft);
  }

  .seg {
    display: inline-flex;
    align-self: flex-start;
    gap: 2px;
    padding: 3px;
    border-radius: 11px;
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .seg button {
    height: 28px;
    padding: 0 12px;
    border-radius: 8px;
    font-size: 12.5px;
    color: var(--muted);
  }

  .seg button.on {
    background: var(--surface-2);
    color: var(--text);
    box-shadow: inset 0 0 0 1px var(--border-strong);
  }

  .steps {
    margin: 0;
    padding-left: 18px;
    display: grid;
    gap: 6px;
    font-size: 13px;
    color: var(--soft);
  }

  .link {
    color: var(--accent);
    font-size: inherit;
  }

  .form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  @media (max-width: 1000px) {
    .two {
      grid-template-columns: 1fr;
    }
  }
</style>
