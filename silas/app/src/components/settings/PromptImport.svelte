<script lang="ts">
  import { api, errorText } from "../../lib/api";
  import { app } from "../../lib/state.svelte";
  import type { MigrationPreview } from "../../lib/types";
  import Icon from "../Icon.svelte";

  let name = $state("");
  let prompt = $state("");
  let preview = $state<MigrationPreview | null>(null);
  let busy = $state(false);
  let feedback = $state<{ text: string; ok: boolean } | null>(null);

  const bot = $derived(preview?.bots[0] ?? null);

  async function build() {
    busy = true;
    feedback = null;
    preview = null;
    try {
      preview = await api.migrationPreview("prompt", null, prompt, name.trim() || null);
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function add() {
    if (!preview) return;
    busy = true;
    try {
      const applied = await api.migrationApply(preview.id, true, true);
      app.setWorkspace(applied.workspace);
      const chat = app.workspace.chats.find((c) => c.id === applied.record.chatIds[0]);
      feedback = { text: `Added ${bot?.name ?? "the bot"}. You can undo this in History below.`, ok: true };
      preview = null;
      prompt = "";
      name = "";
      if (chat) app.openChat(chat);
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }
</script>

<section class="panel">
  <div class="head">
    <span class="logo"><Icon name="spark" size={18} /></span>
    <div>
      <h3>From a prompt</h3>
      <p class="note">
        Paste a bot's system prompt from another app (a custom GPT, a Claude project, Grok, Gemini…) or just describe the bot
        you want. Your AI turns it into a Silas bot and drops what only made sense in the other app.
      </p>
    </div>
  </div>
  <label class="field"><span>Name (optional)</span><input class="input" bind:value={name} maxlength="60" placeholder="Leave empty to let the AI pick one" /></label>
  <label class="field">
    <span>Prompt or description</span>
    <textarea class="input" rows="7" bind:value={prompt} placeholder={"e.g. You are a recruiter's assistant who keeps my job applications in order…\nor: a bot that plans weekly meals for two on a budget"}></textarea>
  </label>
  <div class="row">
    <button class="btn" onclick={build} disabled={busy || !prompt.trim()}>
      <Icon name="spark" size={14} /> {busy && !preview ? "Building…" : "Build bot"}
    </button>
  </div>

  {#if preview && bot}
    <div class="preview">
      <div class="who">
        <strong>{bot.name}</strong>
        {#if bot.title}<small>{bot.title}</small>{/if}
      </div>
      {#each preview.warnings as warning (warning)}<p class="note warn-text">{warning}</p>{/each}
      {#if preview.redactedSecrets}<p class="note">{preview.redactedSecrets} secret{preview.redactedSecrets === 1 ? "" : "s"} redacted.</p>{/if}
      {#if preview.detectedApps.length}
        <p class="note">Mentions {preview.detectedApps.join(", ")}. Connect them in Connectors if this bot needs them.</p>
      {/if}
      <pre class="instructions">{bot.instructions}</pre>
      <p class="note">You can change the instructions any time in the bot's settings.</p>
      <div class="row">
        <span class="grow"></span>
        <button class="btn ghost" onclick={() => (preview = null)} disabled={busy}>Cancel</button>
        <button class="btn ghost" onclick={build} disabled={busy}><Icon name="refresh" size={13} /> Try again</button>
        <button class="btn primary" onclick={add} disabled={busy}>Add bot</button>
      </div>
    </div>
  {/if}
  {#if feedback}<p class="note" class:ok-text={feedback.ok} class:warn-text={!feedback.ok}>{feedback.text}</p>{/if}
</section>

<style>
  .head {
    display: flex;
    gap: 12px;
  }

  .logo {
    display: grid;
    place-items: center;
    flex: none;
    width: 38px;
    height: 38px;
    border-radius: 12px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .preview {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px;
    border-radius: 14px;
    border: 1px solid var(--border-strong);
    background: var(--bg);
  }

  .who {
    display: flex;
    align-items: baseline;
    gap: 10px;
  }

  .who strong {
    font-size: 15px;
  }

  .who small {
    color: var(--muted);
    font-size: 12.5px;
  }

  .instructions {
    margin: 0;
    max-height: 260px;
    overflow: auto;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--surface);
    font: inherit;
    font-size: 12.5px;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .grow {
    flex: 1;
  }
</style>
