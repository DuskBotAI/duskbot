<script lang="ts">
  import { untrack } from "svelte";
  import { api, errorText } from "../../lib/api";
  import { strength } from "../../lib/password";
  import type { TotpCode, VaultLogin } from "../../lib/types";
  import Icon from "../Icon.svelte";
  import Modal from "../Modal.svelte";
  import BotAccess from "./BotAccess.svelte";
  import TotpCodeView from "./TotpCode.svelte";

  let {
    login,
    botIds: grantedIds,
    onClose,
    onSaved,
  }: { login: VaultLogin | null; botIds: string[]; onClose: () => void; onSaved: (logins: VaultLogin[], removed?: boolean) => void } = $props();

  const start = untrack(() => ({ login, botIds: grantedIds }));
  const editing = start.login !== null;
  let host = $state(start.login?.host ?? "");
  let username = $state(start.login?.username ?? "");
  let password = $state("");
  let shown = $state(false);
  let length = $state(20);
  let symbols = $state(true);
  let totpText = $state("");
  let totp = $state<TotpCode | null>(null);
  let hasTotp = $state(start.login?.hasTotp ?? false);
  let botIds = $state([...start.botIds]);
  let busy = $state(false);
  let failure = $state("");
  let confirmRemove = $state(false);

  const meter = $derived(strength(password));
  const ready = $derived(host.trim() !== "" && username.trim() !== "" && (editing || password !== ""));

  async function generate() {
    try {
      password = await api.vaultGenerate(length, symbols);
      shown = true;
    } catch (error) {
      failure = errorText(error);
    }
  }

  async function reveal() {
    if (shown) {
      shown = false;
      return;
    }
    if (editing && !password && login) {
      try {
        password = await api.vaultReveal(login.host, login.username);
      } catch (error) {
        failure = errorText(error);
        return;
      }
    }
    shown = true;
  }

  async function addTotp() {
    failure = "";
    try {
      totp = await api.vaultTotpSave(host.trim(), username.trim(), totpText.trim());
      hasTotp = true;
      totpText = "";
    } catch (error) {
      failure = errorText(error);
    }
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    failure = "";
    const site = host.trim();
    const user = username.trim();
    try {
      let logins = password ? await api.vaultSave(site, user, password) : null;
      if (totpText.trim()) await api.vaultTotpSave(site, user, totpText.trim());
      await api.vaultGrantSave({ site, user, botIds });
      logins ??= await api.vaultList();
      onSaved(logins);
    } catch (error) {
      failure = errorText(error);
    } finally {
      busy = false;
    }
  }

  async function remove() {
    if (!login) return;
    busy = true;
    try {
      onSaved(await api.vaultRemove(login.host, login.username), true);
    } catch (error) {
      failure = errorText(error);
      busy = false;
    }
  }
</script>

<Modal title={editing ? login?.host ?? "" : "Add a login"} {onClose} width={540}>
  <form class="editor" onsubmit={save}>
    <div class="two">
      <label class="field">
        <span>Site</span>
        <input class="input" bind:value={host} placeholder="jobs.example.org" spellcheck="false" readonly={editing} />
      </label>
      <label class="field">
        <span>Username or email</span>
        <input class="input" bind:value={username} autocomplete="off" spellcheck="false" readonly={editing} />
      </label>
    </div>

    <div class="field">
      <span>Password</span>
      <div class="secret">
        <input
          class="input mono"
          type={shown ? "text" : "password"}
          bind:value={password}
          autocomplete="new-password"
          placeholder={editing ? "Saved · type to replace" : ""}
          aria-label="Password"
        />
        <button type="button" class="icon-btn" title={shown ? "Hide" : "Show"} aria-label={shown ? "Hide password" : "Show password"} onclick={reveal}>
          <Icon name={shown ? "eye-off" : "eye"} size={16} />
        </button>
      </div>
      {#if password}
        <div class="meter s{meter.score}">
          <span class="bars"><i></i><i></i><i></i><i></i></span>
          <span class="label">{meter.label}</span>
          <span class="bits">about {meter.bits} bits</span>
        </div>
      {/if}
    </div>

    <div class="generator">
      <Icon name="dice" size={15} />
      <label class="len">
        <span>{length} characters</span>
        <input type="range" min="12" max="64" bind:value={length} aria-label="Length" />
      </label>
      <label class="check small"><input type="checkbox" bind:checked={symbols} /> Symbols</label>
      <button type="button" class="btn small" onclick={generate}>Generate</button>
    </div>

    <div class="field">
      <span>One-time codes</span>
      {#if hasTotp}
        <div class="totp-row">
          <TotpCodeView host={host.trim()} username={username.trim()} initial={totp} />
          <span class="note">Bots with access fill this code after the password.</span>
        </div>
      {/if}
      <div class="secret">
        <input
          class="input mono"
          bind:value={totpText}
          placeholder={hasTotp ? "Paste a new otpauth:// link to replace it" : "otpauth://totp/… or the base32 setup key"}
          spellcheck="false"
          autocomplete="off"
          aria-label="Authenticator setup key"
        />
        {#if editing}
          <button type="button" class="btn small" disabled={!totpText.trim()} onclick={addTotp}>{hasTotp ? "Replace" : "Add"}</button>
        {/if}
      </div>
      <small class="note">From the site’s “set up authenticator app” page: copy the link under the QR code, or the setup key.</small>
    </div>

    <div class="field">
      <span>Bots that may use this login</span>
      <BotAccess {botIds} onChange={(ids) => (botIds = ids)} emptyMeans="none" />
      <small class="note">
        {botIds.length === 0 ? "No bot can sign in with it. You can still use it yourself." : "Each use is written to the usage log."}
      </small>
    </div>

    {#if failure}<p class="note warn-text">{failure}</p>{/if}

    <div class="actions">
      {#if editing}
        {#if confirmRemove}
          <button type="button" class="btn small danger" disabled={busy} onclick={remove}>Remove for good</button>
          <button type="button" class="btn small ghost" onclick={() => (confirmRemove = false)}>Keep</button>
        {:else}
          <button type="button" class="btn small ghost danger" onclick={() => (confirmRemove = true)}><Icon name="trash" size={14} /> Remove</button>
        {/if}
      {/if}
      <span class="grow"></span>
      <button type="button" class="btn ghost" onclick={onClose}>Cancel</button>
      <button type="submit" class="btn primary" disabled={busy || !ready}>{editing ? "Save" : "Save login"}</button>
    </div>
  </form>
</Modal>

<style>
  .editor {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  .input[readonly] {
    color: var(--muted);
    background: var(--surface-2);
  }

  .mono {
    font-family: var(--mono);
    font-size: 13px;
  }

  .secret {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .secret .icon-btn {
    flex: none;
    width: 40px;
    height: 40px;
    border: 1px solid var(--border-strong);
    border-radius: var(--r-md);
  }

  .meter {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 12px;
  }

  .bars {
    display: grid;
    grid-template-columns: repeat(4, 28px);
    gap: 4px;
  }

  .bars i {
    height: 4px;
    border-radius: 4px;
    background: var(--raised);
  }

  .s1 .bars i:nth-child(-n + 1) {
    background: var(--danger);
  }

  .s2 .bars i:nth-child(-n + 2) {
    background: var(--warn);
  }

  .s3 .bars i:nth-child(-n + 3),
  .s4 .bars i {
    background: var(--accent);
  }

  .label {
    font-weight: 600;
    color: var(--soft);
  }

  .bits {
    color: var(--faint);
  }

  .generator {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 8px 8px 12px;
    margin-top: -6px;
    border-radius: var(--r-md);
    background: var(--bg);
    border: 1px solid var(--border);
    color: var(--muted);
  }

  .len {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 12.5px;
  }

  .len span {
    min-width: 92px;
    color: var(--soft);
  }

  .len input {
    flex: 1;
    accent-color: var(--accent);
  }

  .check.small {
    font-size: 12.5px;
    gap: 7px;
  }

  .totp-row {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .grow {
    flex: 1;
  }

  @media (max-width: 640px) {
    .two {
      grid-template-columns: 1fr;
    }
  }
</style>
