<script lang="ts">
  import { api, errorText } from "../../lib/api";
  import { openExternal, pickFile, pickFolder } from "../../lib/links";
  import { app } from "../../lib/state.svelte";
  import Icon from "../Icon.svelte";

  let mode = $state<"oauth" | "password">("oauth");
  let address = $state("");
  let password = $state("");
  let busy = $state(false);
  let gmail = $state<{ text: string; ok: boolean } | null>(null);
  let jobs = $state<{ text: string; ok: boolean } | null>(null);

  async function connectOauth() {
    busy = true;
    gmail = null;
    try {
      const clientFile = await pickFile("Google desktop client file", ["json"]);
      if (!clientFile) return;
      const outcome = await api.gmailConnect({ mode: "oauth", clientFile });
      gmail = { text: outcome.message, ok: outcome.ok };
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
      if (outcome.ok) password = "";
    } catch (error) {
      gmail = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function chooseFolder() {
    const folder = await pickFolder("Job tracker folder");
    if (!folder) return;
    try {
      app.setWorkspace(await api.settingsUpdate({ jobFolder: folder }));
    } catch (error) {
      jobs = { text: errorText(error), ok: false };
    }
  }

  async function scan() {
    busy = true;
    jobs = null;
    try {
      const outcome = await api.jobsScan(null);
      jobs = { text: outcome.message, ok: outcome.ok };
    } catch (error) {
      jobs = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }
</script>

<h2>Connectors</h2>
<p class="lede">Let bots read what they need: application confirmations in Gmail and live job boards.</p>

<section class="panel">
  <div class="head">
    <span class="logo"><Icon name="mail" size={18} /></span>
    <div>
      <h3>Gmail</h3>
      <p class="note">Bots search for application confirmations. Nothing is sent from your account.</p>
    </div>
  </div>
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
      <li>Choose Connect and pick that file. Google opens in your browser to approve read-only access.</li>
    </ol>
    <div class="row"><button class="btn primary" onclick={connectOauth} disabled={busy}>Connect with Google</button></div>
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
</section>

<section class="panel">
  <div class="head">
    <span class="logo"><Icon name="briefcase" size={18} /></span>
    <div>
      <h3>Job boards</h3>
      <p class="note">Scans Ashby, Greenhouse and Lever boards from your tracker folder, filters and removes duplicates.</p>
    </div>
  </div>
  <div class="folder">
    <Icon name="folder" size={15} />
    <span class="path">{app.workspace.jobFolder || "No tracker folder chosen"}</span>
    <button class="btn small" onclick={chooseFolder}>{app.workspace.jobFolder ? "Change" : "Choose folder"}</button>
  </div>
  <div class="row">
    <button class="btn" onclick={scan} disabled={busy || !app.workspace.jobFolder}><Icon name="search" size={14} /> Run job scan</button>
  </div>
  {#if jobs}<p class="note" class:ok-text={jobs.ok} class:warn-text={!jobs.ok}>{jobs.text}</p>{/if}
</section>

<section class="panel">
  <div class="head">
    <span class="logo"><Icon name="globe" size={18} /></span>
    <div>
      <h3>Application browser</h3>
      <p class="note">Job applications open in the bot’s browser pane beside the chat, where you can watch and take over.</p>
    </div>
  </div>
  <label class="toggle">
    <span>
      <strong>Use external Chrome for applications</strong>
      <small>Opens Chrome or Edge with the app’s own profile instead, signs in from the Vault and fills your name and email.</small>
    </span>
    <input
      type="checkbox"
      class="switch"
      checked={app.workspace.externalBrowser}
      onchange={(e) => app.setExternalBrowser(e.currentTarget.checked)}
    />
  </label>
</section>

<style>
  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    cursor: pointer;
  }

  .toggle span {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .toggle small {
    font-size: 12.5px;
    color: var(--muted);
  }

  .head {
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }

  .logo {
    display: grid;
    place-items: center;
    flex: none;
    width: 38px;
    height: 38px;
    border-radius: 12px;
    background: var(--bg);
    border: 1px solid var(--border);
    color: var(--accent);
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

  .folder {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 10px 9px 12px;
    border-radius: 12px;
    background: var(--bg);
    border: 1px solid var(--border);
    color: var(--muted);
  }

  .path {
    flex: 1;
    min-width: 0;
    font-family: var(--mono);
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: 1000px) {
    .two {
      grid-template-columns: 1fr;
    }
  }
</style>
