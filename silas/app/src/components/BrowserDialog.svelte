<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { app } from "../lib/state.svelte";
  import Modal from "./Modal.svelte";

  let url = $state(app.browserDialog?.url ?? "");
  let error = $state<string | null>(null);
  let busy = $state(false);

  const valid = $derived(/^https?:\/\/\S+\.\S+/i.test(url.trim()));

  async function open(event: SubmitEvent) {
    event.preventDefault();
    const target = app.browserDialog;
    if (!target || !valid) return;
    busy = true;
    try {
      app.browser[target.chatId] = await api.browserOpen(target.chatId, url.trim());
      app.browserDialog = null;
      app.openPanel("computer");
    } catch (e) {
      error = errorText(e);
    } finally {
      busy = false;
    }
  }
</script>

<Modal title="Open application browser" onClose={() => (app.browserDialog = null)} width={460}>
  <form onsubmit={open}>
    <p class="note">
      Silas opens Chrome or Edge with this bot’s own profile, signs in with a vault login for that site only and fills
      your name and email. You review and submit the application yourself.
    </p>
    <label class="field">
      <span>Job listing address</span>
      <!-- svelte-ignore a11y_autofocus -->
      <input class="input" bind:value={url} placeholder="https://jobs.example.org/role/123" spellcheck="false" autofocus />
    </label>
    {#if error}<p class="note warn-text">{error}</p>{/if}
    <div class="actions">
      <button type="button" class="btn ghost" onclick={() => (app.browserDialog = null)}>Cancel</button>
      <button type="submit" class="btn primary" disabled={!valid || busy}>Open application</button>
    </div>
  </form>
</Modal>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
