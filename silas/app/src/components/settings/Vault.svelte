<script lang="ts">
  import { onMount } from "svelte";
  import { api, errorText } from "../../lib/api";
  import type { VaultLogin } from "../../lib/types";
  import Icon from "../Icon.svelte";

  let logins = $state<VaultLogin[]>([]);
  let host = $state("");
  let username = $state("");
  let password = $state("");
  let feedback = $state<{ text: string; ok: boolean } | null>(null);
  let busy = $state(false);

  onMount(async () => {
    try {
      logins = await api.vaultList();
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    }
  });

  async function save(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    try {
      logins = await api.vaultSave(host.trim(), username.trim(), password);
      feedback = { text: `Saved a login for ${host.trim()}.`, ok: true };
      host = username = password = "";
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function remove(login: VaultLogin) {
    try {
      logins = await api.vaultRemove(login.host, login.username);
      feedback = { text: `Removed the login for ${login.host}.`, ok: true };
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    }
  }
</script>

<h2>Vault</h2>
<p class="lede">Site logins the application browser may use. Each login only ever opens its own site.</p>

<section class="panel">
  <div class="guard">
    <Icon name="shield" size={18} />
    <p>Passwords stay in your system keychain and never enter a model prompt.</p>
  </div>
  {#if logins.length === 0}
    <p class="note">No saved logins.</p>
  {:else}
    <ul class="list">
      {#each logins as login (login.host + login.username)}
        <li>
          <span class="site"><Icon name="globe" size={15} /></span>
          <span class="text"><strong>{login.host}</strong><small>{login.username}</small></span>
          <button class="btn small ghost danger" onclick={() => remove(login)}>Remove</button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<form class="panel" onsubmit={save}>
  <h3>Add a login</h3>
  <label class="field"><span>Site</span><input class="input" bind:value={host} placeholder="jobs.example.org" spellcheck="false" /></label>
  <div class="two">
    <label class="field"><span>Username or email</span><input class="input" bind:value={username} autocomplete="off" spellcheck="false" /></label>
    <label class="field"><span>Password</span><input class="input" type="password" bind:value={password} autocomplete="new-password" /></label>
  </div>
  <div class="row">
    <button class="btn primary" type="submit" disabled={busy || !host.trim() || !username.trim() || !password}>Save login</button>
    {#if feedback}<span class="note" class:ok-text={feedback.ok} class:warn-text={!feedback.ok}>{feedback.text}</span>{/if}
  </div>
</form>

<style>
  .guard {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .guard p {
    margin: 0;
    font-size: 13px;
    color: var(--soft);
  }

  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .list li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 6px 8px 8px;
    border-radius: 12px;
  }

  .list li:hover {
    background: var(--surface-2);
  }

  .site {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: var(--bg);
    color: var(--muted);
  }

  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .text strong {
    font-size: 13.5px;
  }

  .text small {
    font-size: 12px;
    color: var(--muted);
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
