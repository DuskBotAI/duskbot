<script lang="ts">
  import { untrack } from "svelte";
  import { api, errorText } from "../lib/api";
  import { app } from "../lib/state.svelte";
  import type { Bot, Skill } from "../lib/types";
  import Icon from "./Icon.svelte";
  import Markdown from "./Markdown.svelte";
  import Modal from "./Modal.svelte";

  let { bot, skill, onClose }: { bot: Bot; skill: Skill; onClose: () => void } = $props();

  const original = untrack(() => $state.snapshot(skill));
  let draft = $state<Skill>({ ...original });
  let busy = $state(false);
  let confirming = $state(false);
  let error = $state<string | null>(null);

  const isNew = !original.slug;
  const changed = $derived(
    draft.name !== original.name || draft.description !== original.description || draft.body !== original.body,
  );
  const valid = $derived(!!draft.name.trim() && !!draft.body.trim());

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (!valid) return;
    busy = true;
    error = null;
    try {
      const saved = await api.skillSave(
        bot.id,
        { ...draft, name: draft.name.trim(), description: draft.description.trim() },
        original.slug,
      );
      const rest = (app.skills[bot.id] ?? []).filter((s) => s.slug !== original.slug && s.slug !== saved.slug);
      app.skills[bot.id] = [...rest, saved].sort((a, b) => a.name.localeCompare(b.name));
      app.toast(isNew ? `Skill “${saved.name}” added.` : `Skill “${saved.name}” saved.`);
      onClose();
    } catch (e) {
      error = errorText(e);
    } finally {
      busy = false;
    }
  }

  async function remove() {
    if (!confirming) {
      confirming = true;
      return;
    }
    busy = true;
    try {
      await api.skillDelete(bot.id, original.slug);
      app.skills[bot.id] = (app.skills[bot.id] ?? []).filter((s) => s.slug !== original.slug);
      app.toast(`Skill “${original.name}” deleted.`);
      onClose();
    } catch (e) {
      error = errorText(e);
      confirming = false;
    } finally {
      busy = false;
    }
  }
</script>

<Modal title={isNew ? `New skill for ${bot.name}` : original.name} {onClose} width={940}>
  <form onsubmit={save}>
    <div class="meta">
      <label class="field">
        <span>Name</span>
        <!-- svelte-ignore a11y_autofocus -->
        <input class="input" bind:value={draft.name} placeholder="e.g. Weekly status report" maxlength="80" autofocus={isNew} />
      </label>
      <label class="field">
        <span>When to use it</span>
        <input
          class="input"
          bind:value={draft.description}
          placeholder="One line the bot reads to decide when this skill helps"
          maxlength="240"
        />
      </label>
    </div>

    <div class="split">
      <label class="pane">
        <span class="pane-head"><Icon name="pen" size={13} /> Markdown</span>
        <textarea
          class="source selectable"
          bind:value={draft.body}
          spellcheck="false"
          placeholder={"## Steps\n\n1. …\n2. …"}
        ></textarea>
      </label>
      <div class="pane">
        <span class="pane-head"><Icon name="book" size={13} /> Preview</span>
        <div class="preview">
          {#if draft.body.trim()}
            <Markdown text={draft.body} />
          {:else}
            <p class="note">The formatted skill appears here as you write.</p>
          {/if}
        </div>
      </div>
    </div>

    {#if !isNew}<p class="note path">Saved as <code>{original.slug}.md</code> in {bot.name}’s skills folder.</p>{/if}
    {#if error}<p class="note warn-text">{error}</p>{/if}

    <div class="actions">
      {#if !isNew}
        <button type="button" class="btn ghost danger" disabled={busy} onclick={remove} onblur={() => (confirming = false)}>
          <Icon name="trash" size={14} /> {confirming ? "Confirm delete" : "Delete skill"}
        </button>
      {/if}
      <span class="grow"></span>
      <button type="button" class="btn ghost" onclick={onClose}>Cancel</button>
      <button type="submit" class="btn primary" disabled={busy || !valid || (!isNew && !changed)}>
        {isNew ? "Add skill" : "Save skill"}
      </button>
    </div>
  </form>
</Modal>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .meta {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
    gap: 12px;
  }

  .split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 12px;
    height: min(420px, calc(100vh - 330px));
    min-height: 220px;
  }

  .pane {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-radius: var(--r-md);
    border: 1px solid var(--border-strong);
    background: var(--bg);
    overflow: hidden;
  }

  .pane:focus-within {
    border-color: rgba(91, 228, 155, 0.6);
  }

  .pane-head {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--muted);
    border-bottom: 1px solid var(--border);
    background: var(--rail);
  }

  .source {
    flex: 1;
    min-height: 0;
    padding: 12px 14px;
    border: 0;
    outline: none;
    resize: none;
    background: none;
    font-family: var(--mono);
    font-size: 12.5px;
    line-height: 1.6;
  }

  .source::placeholder {
    color: var(--faint);
  }

  .preview {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 12px 16px;
  }

  .preview :global(.md) {
    font-size: 13.5px;
  }

  code {
    font-family: var(--mono);
    font-size: 11.5px;
    padding: 0 4px;
    border-radius: 4px;
    background: var(--surface-2);
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .grow {
    flex: 1;
  }
</style>
