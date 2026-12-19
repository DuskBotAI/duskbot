<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { api, errorText } from "../../lib/api";
  import { pickFile } from "../../lib/links";
  import { remote } from "../../lib/remote";
  import { app } from "../../lib/state.svelte";
  import type { AboutPreview, AboutYou } from "../../lib/types";
  import Icon from "../Icon.svelte";

  let { initial = "", inChat = false, onSaved }: { initial?: string; inChat?: boolean; onSaved?: (added: number) => void } = $props();

  let pasted = $state(untrack(() => initial));
  let prompt = $state("");
  let showPrompt = $state(false);
  let copied = $state(false);
  let preview = $state<AboutPreview | null>(null);
  let picked = $state<boolean[][]>([]);
  let busy = $state(false);
  let feedback = $state<{ text: string; ok: boolean } | null>(null);
  let undoTo = $state<AboutYou | null>(null);

  const chosen = $derived(picked.flat().filter(Boolean).length);

  onMount(() => {
    if (initial.trim()) void read(null);
  });

  async function loadPrompt(): Promise<string> {
    if (!prompt) prompt = await api.aboutYouExportPrompt();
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
    undoTo = null;
    preview = null;
    try {
      const result = await api.aboutYouPreview(path ? null : pasted, path);
      picked = result.sections.map((s) => s.facts.map((f) => !f.known));
      preview = result;
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function chooseFile() {
    const path = await pickFile("What the other bot wrote", ["txt", "md", "json"]);
    if (path) await read(path);
  }

  async function save() {
    if (!preview) return;
    busy = true;
    try {
      const sections = preview.sections
        .map((s, i) => ({ title: s.title, facts: s.facts.filter((_, j) => picked[i]?.[j]).map((f) => f.text) }))
        .filter((s) => s.facts.length);
      const result = await api.aboutYouAdd(sections);
      undoTo = result.added ? result.before : null;
      feedback = {
        text: result.added
          ? `Saved ${result.added} fact${result.added === 1 ? "" : "s"} about you. Every bot knows them from its next message.`
          : "Nothing new: Silas already knew all of that.",
        ok: true,
      };
      preview = null;
      pasted = "";
      onSaved?.(result.added);
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function undo() {
    if (!undoTo) return;
    try {
      await api.aboutYouSave(undoTo);
      undoTo = null;
      feedback = { text: "Undone. Those facts were removed.", ok: true };
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    }
  }
</script>

<section class="panel" class:bare={inChat}>
  {#if !inChat}
    <div class="head">
      <span class="logo"><Icon name="users" size={18} /></span>
      <div>
        <h3>What other bots know about you</h3>
        <p class="note">
          ChatGPT, Claude, Grok, Gemini or Dusk Bot may remember things about you. Bring them here and every Silas bot knows you
          too. You see everything before it's saved.
        </p>
      </div>
    </div>

    <div class="step">
      <span class="num">1</span>
      <div class="grow">
        <strong>Ask the other bot</strong>
        <p class="note">Copy this prompt and send it in a new chat with that bot. It answers with a list in a format Silas reads.</p>
        <div class="row">
          <button class="btn" onclick={copyPrompt}><Icon name={copied ? "check" : "copy"} size={14} /> {copied ? "Copied" : "Copy the prompt"}</button>
          <button class="btn ghost" onclick={togglePrompt}>{showPrompt ? "Hide prompt" : "Show prompt"}</button>
        </div>
        {#if showPrompt}<pre class="prompt">{prompt}</pre>{/if}
        <p class="note">ChatGPT also lists what it remembers in Settings → Personalization → Manage memories. You can paste that list too.</p>
      </div>
    </div>
  {/if}

  <div class="step">
    {#if !inChat}<span class="num">2</span>{/if}
    <div class="grow">
      {#if !inChat}
        <strong>Paste its answer</strong>
        <p class="note">Or paste it straight into any chat: Silas spots it and offers to save it here. Any notes or memory list work too.</p>
      {/if}
      {#if !preview}
        <textarea class="input" rows="6" bind:value={pasted} placeholder={"SILAS-PROFILE v1\n## Basics\n- Name: …"}></textarea>
        <div class="row">
          <button class="btn primary" onclick={() => read(null)} disabled={busy || !pasted.trim()}>
            <Icon name="spark" size={14} /> {busy ? "Reading…" : "Read it"}
          </button>
          {#if !remote.active}
            <button class="btn ghost" onclick={chooseFile} disabled={busy}><Icon name="file" size={14} /> Choose a file…</button>
          {/if}
        </div>
      {/if}
    </div>
  </div>

  {#if preview}
    <div class="preview">
      <p class="note">Untick anything you don't want every bot to know. Facts Silas already has are left out.</p>
      {#each preview.warnings as warning (warning)}<p class="note warn-text">{warning}</p>{/each}
      {#if preview.redactedSecrets}
        <p class="note">{preview.redactedSecrets} secret{preview.redactedSecrets === 1 ? " was" : "s were"} redacted.</p>
      {/if}
      <div class="sections">
        {#each preview.sections as section, i (section.title)}
          <div class="section">
            <h4>{section.title}</h4>
            {#each section.facts as fact, j (fact.text)}
              <label class="check fact" class:known={fact.known}>
                <input type="checkbox" bind:checked={picked[i][j]} disabled={fact.known} />
                <span>{fact.text}</span>
                {#if fact.known}<small>already saved</small>{/if}
              </label>
            {/each}
          </div>
        {/each}
      </div>
      <div class="row actions">
        <button class="btn ghost" onclick={() => (preview = null)} disabled={busy}>Back</button>
        <button class="btn primary" onclick={save} disabled={busy || !chosen}>Save {chosen} fact{chosen === 1 ? "" : "s"}</button>
      </div>
    </div>
  {/if}

  {#if feedback}
    <div class="row">
      <p class="note grow" class:ok-text={feedback.ok} class:warn-text={!feedback.ok}>{feedback.text}</p>
      {#if undoTo}<button class="btn small" onclick={undo}><Icon name="undo" size={13} /> Undo</button>{/if}
      {#if feedback.ok && !inChat}<button class="btn small ghost" onclick={() => app.openSettings("appearance")}>See About you</button>{/if}
    </div>
  {/if}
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
    font-weight: 700;
  }

  .grow {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .row .grow {
    display: block;
  }

  .actions {
    justify-content: flex-end;
  }

  .prompt {
    margin: 0;
    max-height: 240px;
    overflow: auto;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--bg);
    border: 1px solid var(--border);
    font: inherit;
    font-size: 12px;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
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

  .sections {
    display: flex;
    flex-direction: column;
    gap: 12px;
    max-height: 360px;
    overflow: auto;
  }

  .section h4 {
    margin: 0 0 4px;
    font-size: 12.5px;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .fact {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 3px 0;
    font-size: 13px;
  }

  .fact input {
    margin-top: 2px;
  }

  .fact span {
    flex: 1;
  }

  .fact small {
    color: var(--muted);
    font-size: 11.5px;
    white-space: nowrap;
  }

  .known {
    opacity: 0.6;
  }
</style>
