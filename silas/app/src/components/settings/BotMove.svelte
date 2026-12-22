<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { api, errorText } from "../../lib/api";
  import { pickFile } from "../../lib/links";
  import { remote } from "../../lib/remote";
  import { app } from "../../lib/state.svelte";
  import type { MigrationPreview } from "../../lib/types";
  import Icon from "../Icon.svelte";

  let { initial = "", inChat = false, onMoved }: { initial?: string; inChat?: boolean; onMoved?: () => void } = $props();

  let pasted = $state(untrack(() => initial));
  let prompt = $state("");
  let showPrompt = $state(false);
  let copied = $state(false);
  let preview = $state<MigrationPreview | null>(null);
  let busy = $state(false);
  let feedback = $state<{ text: string; ok: boolean } | null>(null);

  const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

  onMount(() => {
    if (initial.trim()) void read(null);
  });

  async function loadPrompt(): Promise<string> {
    if (!prompt) prompt = await api.botMovePrompt();
    return prompt;
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(await loadPrompt());
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch (error) {
      showPrompt = true;
      feedback = { text: `Couldn't copy (${errorText(error)}). Select the prompt below and copy it.`, ok: false };
    }
  }

  async function togglePrompt() {
    if (!showPrompt) await loadPrompt();
    showPrompt = !showPrompt;
  }

  async function read(path: string | null) {
    busy = true;
    feedback = null;
    preview = null;
    try {
      preview = await api.migrationPreview("bot_move", path, path ? null : pasted, null);
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function chooseFile() {
    const path = await pickFile("The export the bot wrote", ["json", "txt", "md"]);
    if (path) await read(path);
  }

  async function moveIn() {
    if (!preview) return;
    busy = true;
    try {
      const names = preview.bots.map((b) => b.name).join(", ");
      const applied = await api.migrationApply(preview.id, true, true);
      app.setWorkspace(applied.workspace);
      feedback = { text: `Moved in ${names}. You can undo this in Settings → Move in → History.`, ok: true };
      preview = null;
      pasted = "";
      onMoved?.();
      const chat = app.workspace.chats.find((c) => c.id === applied.record.chatIds[0]);
      if (chat && !inChat) app.openChat(chat);
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }
</script>

<section class="panel" class:bare={inChat}>
  {#if !inChat}
    <div class="head">
      <span class="logo"><Icon name="bot" size={18} /></span>
      <div>
        <h3>Move a bot from another app</h3>
        <p class="note">
          For a bot in ChatGPT, Claude, Grok, Gemini or Dusk Bot. It writes down its own setup and you bring it here: instructions,
          what it remembers about the work, skills and routines. Of what it knows about you, only your first name comes along.
        </p>
      </div>
    </div>

    <div class="step">
      <span class="num">1</span>
      <div class="grow">
        <strong>Ask the bot for its export</strong>
        <p class="note">Copy this prompt and send it to the bot you're moving, in its own chat.</p>
        <div class="row">
          <button class="btn" onclick={copyPrompt}><Icon name={copied ? "check" : "copy"} size={14} /> {copied ? "Copied" : "Copy the prompt"}</button>
          <button class="btn ghost" onclick={togglePrompt}>{showPrompt ? "Hide prompt" : "Show prompt"}</button>
        </div>
        {#if showPrompt}<pre class="prompt">{prompt}</pre>{/if}
      </div>
    </div>
  {/if}

  <div class="step">
    {#if !inChat}<span class="num">2</span>{/if}
    <div class="grow">
      {#if !inChat}
        <strong>Bring back its answer</strong>
        <p class="note">Paste the whole answer, or choose the file it attached. Pasting it into any chat works too.</p>
      {/if}
      {#if !preview}
        <textarea class="input" rows="6" bind:value={pasted} placeholder={'```json\n{ "format": "silas-bot-export", … }\n```'}></textarea>
        <div class="row">
          <button class="btn primary" onclick={() => read(null)} disabled={busy || !pasted.trim()}>{busy ? "Reading…" : "Read it"}</button>
          {#if !remote.active}
            <button class="btn ghost" onclick={chooseFile} disabled={busy}><Icon name="file" size={14} /> Choose a file…</button>
          {/if}
        </div>
      {/if}
    </div>
  </div>

  {#if preview}
    <div class="preview">
      {#each preview.bots as bot (bot.name)}
        <div class="who">
          <strong>{bot.name}</strong>
          {#if bot.title}<small>{bot.title}</small>{/if}
        </div>
        <pre class="instructions">{bot.instructions}</pre>
      {/each}
      <div class="stats">
        <div><b>{preview.notes}</b><span>memory notes</span></div>
        <div><b>{preview.skills}</b><span>skills</span></div>
        <div><b>{preview.routines}</b><span>routines, paused</span></div>
      </div>
      {#if preview.userName}<p class="note">Your name comes along as <strong>{preview.userName}</strong>. Change it in Settings → You.</p>{/if}
      {#each preview.warnings as warning (warning)}<p class="note">{warning}</p>{/each}
      {#if preview.redactedSecrets}<p class="note">{plural(preview.redactedSecrets, "secret")} redacted.</p>{/if}
      {#if preview.detectedApps.length}
        <p class="note">Mentions {preview.detectedApps.join(", ")}. Connect them in Connectors if the bot needs them.</p>
      {/if}
      <div class="row actions">
        <button class="btn ghost" onclick={() => (preview = null)} disabled={busy}>Back</button>
        <button class="btn primary" onclick={moveIn} disabled={busy}>Move in {preview.bots.length === 1 ? preview.bots[0].name : plural(preview.bots.length, "bot")}</button>
      </div>
    </div>
  {/if}

  {#if feedback}<p class="note" class:ok-text={feedback.ok} class:warn-text={!feedback.ok}>{feedback.text}</p>{/if}
</section>

<style>
  .bare {
    padding: 0;
    border: 0;
    background: none;
  }

  .head,
  .step {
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

  .num {
    display: grid;
    place-items: center;
    flex: none;
    width: 24px;
    height: 24px;
    margin: 0 7px;
    border-radius: 99px;
    border: 1px solid var(--border-strong);
    font-size: 12px;
    font-weight: 600;
  }

  .grow {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .actions {
    justify-content: flex-end;
  }

  .prompt,
  .instructions {
    margin: 0;
    max-height: 220px;
    overflow: auto;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--surface);
    font: inherit;
    font-size: 12px;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
  }

  .prompt {
    background: var(--bg);
    border: 1px solid var(--border);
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

  .stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .stats div {
    display: flex;
    flex-direction: column;
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--surface);
  }

  .stats b {
    font-size: 20px;
  }

  .stats span {
    font-size: 11.5px;
    color: var(--muted);
  }
</style>
