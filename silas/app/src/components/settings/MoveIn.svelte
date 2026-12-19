<script lang="ts">
  import { api, errorText } from "../../lib/api";
  import { pickFile, pickFolder } from "../../lib/links";
  import { app } from "../../lib/state.svelte";
  import type { MigrationPreview, MigrationSource } from "../../lib/types";
  import Icon from "../Icon.svelte";
  import PromptImport from "./PromptImport.svelte";
  import AboutImport from "./AboutImport.svelte";

  let source = $state<Exclude<MigrationSource, "prompt">>("chatgpt");
  let pasteTitle = $state("");
  let pasteText = $state("");
  let preview = $state<MigrationPreview | null>(null);
  let includeChats = $state(true);
  let includeBots = $state(true);
  let busy = $state(false);
  let feedback = $state<{ text: string; ok: boolean } | null>(null);
  let dusk = $state<{ text: string; ok: boolean } | null>(null);

  const sources: { id: Exclude<MigrationSource, "prompt">; label: string; hint: string }[] = [
    { id: "chatgpt", label: "ChatGPT export", hint: "conversations.json from Settings → Data controls → Export" },
    { id: "claude", label: "Claude export", hint: "conversations.json from Settings → Privacy → Export data" },
    { id: "paste", label: "Paste", hint: "Any conversation or notes, pasted as text" },
  ];

  async function importDusk(choose: boolean) {
    busy = true;
    dusk = null;
    try {
      const path = choose ? await pickFolder("Dusk data folder (.duskbot)") : null;
      if (choose && !path) return;
      const summary = await api.importDusk(path);
      app.setWorkspace(summary.workspace);
      dusk = { text: `Imported ${summary.bots} bots, ${summary.chats} chats and ${summary.routines} routines (paused).`, ok: true };
    } catch (error) {
      dusk = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function makePreview() {
    busy = true;
    feedback = null;
    preview = null;
    try {
      if (source === "paste") {
        preview = await api.migrationPreview("paste", null, pasteText, pasteTitle.trim() || null);
      } else {
        const path = await pickFile(`${source === "chatgpt" ? "ChatGPT" : "Claude"} conversations.json`, ["json", "zip"]);
        if (!path) return;
        preview = await api.migrationPreview(source, path, null, null);
      }
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function apply() {
    if (!preview) return;
    busy = true;
    try {
      const applied = await api.migrationApply(preview.id, includeChats, includeBots);
      app.setWorkspace(applied.workspace);
      feedback = {
        text: `Moved in ${applied.record.chatIds.length} chats and ${applied.record.botIds.length} bots. You can undo this below.`,
        ok: true,
      };
      preview = null;
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function undo(id: string) {
    try {
      const undone = await api.migrationUndo(id);
      app.setWorkspace(undone.workspace);
      feedback = { text: `Undone: removed ${undone.chats} chats and ${undone.bots} bots.`, ok: true };
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    }
  }
</script>

<h2>Move in</h2>
<p class="lede">Bring your bots, your conversations and what other bots know about you. Secrets in imported text are redacted.</p>

<section class="panel">
  <div class="head">
    <span class="logo dusk">D</span>
    <div>
      <h3>Dusk Bot</h3>
      <p class="note">Bot instructions, conversations, groups and routine definitions. Routines arrive paused; logins and keys stay in Dusk.</p>
    </div>
  </div>
  <div class="row">
    <button class="btn primary" onclick={() => importDusk(false)} disabled={busy}>Import from Dusk</button>
    <button class="btn ghost" onclick={() => importDusk(true)} disabled={busy}>Choose folder…</button>
  </div>
  {#if dusk}<p class="note" class:ok-text={dusk.ok} class:warn-text={!dusk.ok}>{dusk.text}</p>{/if}
</section>

<AboutImport />

<PromptImport />

<section class="panel">
  <h3>ChatGPT, Claude or anything else</h3>
  <div class="sources">
    {#each sources as s (s.id)}
      <button class="source" class:on={source === s.id} onclick={() => { source = s.id; preview = null; }}>
        <strong>{s.label}</strong>
        <small>{s.hint}</small>
      </button>
    {/each}
  </div>
  {#if source === "paste"}
    <label class="field"><span>Title</span><input class="input" bind:value={pasteTitle} placeholder="e.g. Trip planning notes" /></label>
    <label class="field"><span>Text</span><textarea class="input" rows="6" bind:value={pasteText}></textarea></label>
  {/if}
  <div class="row">
    <button class="btn" onclick={makePreview} disabled={busy || (source === "paste" && !pasteText.trim())}>
      <Icon name="file" size={14} /> {source === "paste" ? "Preview" : "Choose export file…"}
    </button>
  </div>

  {#if preview}
    <div class="preview">
      <div class="stats">
        <div><b>{preview.chats.length}</b><span>chats</span></div>
        <div><b>{preview.bots.length}</b><span>bots</span></div>
        <div><b>{preview.redactedSecrets}</b><span>secrets redacted</span></div>
      </div>
      {#if preview.detectedApps.length}
        <p class="note">Mentions of {preview.detectedApps.join(", ")} — connect them in Connectors if your bots need them.</p>
      {/if}
      {#each preview.warnings as warning (warning)}<p class="note warn-text">{warning}</p>{/each}
      <ul class="sample">
        {#each preview.chats.slice(0, 5) as c, i (i)}
          <li><span>{c.title}</span><small>{c.messages} messages</small></li>
        {/each}
        {#if preview.chats.length > 5}<li class="more">and {preview.chats.length - 5} more</li>{/if}
      </ul>
      <div class="row">
        <label class="check"><input type="checkbox" bind:checked={includeChats} /> Chats</label>
        <label class="check"><input type="checkbox" bind:checked={includeBots} disabled={!preview.bots.length} /> Bots</label>
        <span class="grow"></span>
        <button class="btn ghost" onclick={() => (preview = null)}>Cancel</button>
        <button class="btn primary" onclick={apply} disabled={busy || (!includeChats && !includeBots)}>Move in</button>
      </div>
    </div>
  {/if}
  {#if feedback}<p class="note" class:ok-text={feedback.ok} class:warn-text={!feedback.ok}>{feedback.text}</p>{/if}
</section>

{#if app.workspace.migrations.length}
  <section class="panel">
    <h3>History</h3>
    <ul class="history">
      {#each app.workspace.migrations as m (m.id)}
        <li class:undone={m.undone}>
          <span class="text">
            <strong>{m.source}</strong>
            <small>
              {new Date(m.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · {m.chatIds.length} chats · {m.botIds.length} bots
              {m.redactedSecrets ? ` · ${m.redactedSecrets} redacted` : ""}
            </small>
          </span>
          {#if m.undone}
            <span class="tag">Undone</span>
          {:else}
            <button class="btn small" onclick={() => undo(m.id)}><Icon name="undo" size={13} /> Undo</button>
          {/if}
        </li>
      {/each}
    </ul>
  </section>
{/if}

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
    font-weight: 800;
  }

  .dusk {
    background: linear-gradient(140deg, #3d2a6b, #1d1636);
    color: #d6c6ff;
  }

  .sources {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .source {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 11px 12px;
    border-radius: 14px;
    border: 1px solid var(--border);
    background: var(--bg);
    text-align: left;
  }

  .source.on {
    border-color: rgba(91, 228, 155, 0.55);
    background: var(--accent-soft);
  }

  .source strong {
    font-size: 13px;
  }

  .source small {
    font-size: 11.5px;
    color: var(--muted);
    line-height: 1.35;
  }

  .preview {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px;
    border-radius: 14px;
    border: 1px solid var(--border-strong);
    background: var(--bg);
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

  .sample,
  .history {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .sample li {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    font-size: 13px;
  }

  .sample li span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sample small,
  .sample .more {
    color: var(--muted);
    font-size: 12px;
    white-space: nowrap;
  }

  .history li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 4px;
    border-bottom: 1px solid var(--border);
  }

  .history li:last-child {
    border-bottom: 0;
  }

  .history .undone {
    opacity: 0.55;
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

  .tag {
    font-size: 11.5px;
    color: var(--muted);
    padding: 2px 9px;
    border-radius: 99px;
    border: 1px solid var(--border);
  }

  .grow {
    flex: 1;
  }

  @media (max-width: 1000px) {
    .sources {
      grid-template-columns: 1fr;
    }
  }
</style>
