<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { remote } from "../lib/remote";
  import { app } from "../lib/state.svelte";
  import type { ApprovalRequest, SignInRequest } from "../lib/types";
  import Icon from "./Icon.svelte";

  let { request, signIn, botName }: { request: ApprovalRequest; signIn: SignInRequest; botName: string } = $props();

  // svelte-ignore state_referenced_locally
  let username = $state(signIn.user);
  let password = $state("");
  let shown = $state(false);
  let save = $state(true);
  let busy = $state(false);
  let failure = $state<string | null>(null);

  const byHand = $derived(!!app.pane[request.botId]?.userHasControl);
  const paneHere = $derived(app.panelBot?.id === request.botId);
  const ready = $derived(username.trim() !== "" && password !== "");

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!ready || busy) return;
    busy = true;
    failure = null;
    try {
      await api.signInSubmit(request.requestId, username.trim(), password, save);
      password = "";
      app.dropApproval(request);
    } catch (error) {
      failure = errorText(error);
    } finally {
      busy = false;
    }
  }

  function openScreen() {
    app.openPane();
    void app.paneCommand(() => api.browserTakeOver(request.botId));
  }

  const done = () => app.paneCommand(() => api.browserHandBack(request.botId));
  const cancel = () => app.resolveApproval(request, false);
</script>

<section class="signin" aria-label="Sign in to {signIn.site}">
  <header>
    <span class="badge"><Icon name="lock" size={15} /></span>
    <div class="head">
      <span class="eyebrow">{botName} needs you to sign in</span>
      <h3>Sign in to {signIn.site}</h3>
    </div>
    {#if !byHand}<button class="btn small ghost" disabled={busy} onclick={cancel}>Cancel</button>{/if}
  </header>

  {#if remote.active}
    <p class="note">Open Silas on your computer to sign in. Passwords can't be typed on a phone, because the connection to it isn't encrypted.</p>
  {:else if byHand}
    <p class="note">Sign in on the page in the browser beside this chat. {botName} waits until you press Done.</p>
    <button class="btn block primary" onclick={done}>Done</button>
  {:else}
    {#if signIn.rejected}
      <p class="note warn-text">{botName} says {signIn.site} didn't accept the last login. Check it and try again.</p>
    {/if}
    <form onsubmit={submit}>
      <label class="field">
        <span>Email or username</span>
        <input class="input" bind:value={username} autocomplete="off" autocapitalize="off" spellcheck="false" required />
      </label>
      <div class="field">
        <span>Password</span>
        <div class="secret">
          <input class="input" type={shown ? "text" : "password"} bind:value={password} autocomplete="off" spellcheck="false" aria-label="Password" required />
          <button type="button" class="icon-btn" title={shown ? "Hide" : "Show"} aria-label={shown ? "Hide password" : "Show password"} onclick={() => (shown = !shown)}>
            <Icon name={shown ? "eye-off" : "eye"} size={16} />
          </button>
        </div>
      </div>
      <label class="keep">
        <input type="checkbox" class="switch" bind:checked={save} />
        <span>Securely save to the vault</span>
      </label>
      <p class="note guard">
        <Icon name="shield" size={14} />
        <span>
          Only filled on {signIn.site}. Never shown to {botName}.
          {save ? `Other bots can't use it unless you allow them in Settings > Vault.` : "Used for this sign-in, then forgotten."}
        </span>
      </p>
      {#if failure}<p class="note warn-text" role="alert">{failure}</p>{/if}
      <button class="btn block primary" type="submit" disabled={!ready || busy}>{save ? "Save and sign in" : "Sign in"}</button>
      {#if paneHere}
        <button class="btn block" type="button" disabled={busy} onclick={openScreen}><Icon name="monitor" size={16} /> Open the screen</button>
      {/if}
    </form>
  {/if}
</section>

<style>
  .signin {
    max-width: 460px;
    margin-left: 50px;
    padding: 16px;
    border-radius: 16px;
    border: 1px solid var(--accent-hairline);
    background: linear-gradient(180deg, var(--accent-soft), transparent), var(--surface);
    animation: pop 0.3s var(--ease);
  }

  header {
    display: flex;
    gap: 12px;
    align-items: center;
    margin-bottom: 14px;
  }

  .head {
    flex: 1;
    min-width: 0;
  }

  .badge {
    display: grid;
    place-items: center;
    flex: none;
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  h3 {
    margin: 1px 0 0;
    font-size: 14.5px;
    overflow-wrap: anywhere;
  }

  .eyebrow {
    font-size: 11.5px;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .secret {
    position: relative;
  }

  .secret .input {
    padding-right: 44px;
  }

  .secret .icon-btn {
    position: absolute;
    top: 4px;
    right: 5px;
  }

  .keep {
    display: flex;
    align-items: center;
    gap: 11px;
    font-size: 13.5px;
    cursor: pointer;
  }

  .guard {
    display: grid;
    grid-template-columns: 14px minmax(0, 1fr);
    gap: 8px;
  }

  .note + .btn {
    margin-top: 12px;
  }

  .note + form {
    margin-top: 12px;
  }

  form .note + .btn {
    margin-top: 0;
  }

  @media (max-width: 720px) {
    .signin {
      margin-left: 0;
    }
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.98);
    }
  }
</style>
