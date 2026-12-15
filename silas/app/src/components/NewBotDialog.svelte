<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { app } from "../lib/state.svelte";
  import Modal from "./Modal.svelte";

  let name = $state("");
  let title = $state("");
  let instructions = $state("");
  let error = $state<string | null>(null);
  let busy = $state(false);

  async function create(event: SubmitEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    busy = true;
    try {
      const created = await api.botCreate({ name: name.trim(), title: title.trim(), instructions: instructions.trim() });
      app.upsertBot(created.bot);
      app.upsertChat(created.chat);
      app.selectBot(created.bot.id);
      app.openChat(created.chat);
      app.newBotOpen = false;
    } catch (e) {
      error = errorText(e);
    } finally {
      busy = false;
    }
  }
</script>

<Modal title="New bot" onClose={() => (app.newBotOpen = false)}>
  <form onsubmit={create}>
    <label class="field">
      <span>Name</span>
      <!-- svelte-ignore a11y_autofocus -->
      <input class="input" bind:value={name} placeholder="e.g. Atlas" maxlength="60" autofocus />
    </label>
    <label class="field">
      <span>Role <em>optional</em></span>
      <input class="input" bind:value={title} placeholder="e.g. Research assistant" maxlength="100" />
    </label>
    <label class="field">
      <span>Instructions <em>optional</em></span>
      <textarea class="input" bind:value={instructions} rows="4" placeholder="How should this bot think, write and help?"></textarea>
    </label>
    {#if error}<p class="note warn-text">{error}</p>{/if}
    <div class="actions">
      <button type="button" class="btn ghost" onclick={() => (app.newBotOpen = false)}>Cancel</button>
      <button type="submit" class="btn primary" disabled={!name.trim() || busy}>Create bot</button>
    </div>
  </form>
</Modal>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  em {
    font-style: normal;
    font-weight: 400;
    color: var(--faint);
    margin-left: 4px;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
