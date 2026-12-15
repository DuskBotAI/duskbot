<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { timeLabel } from "../lib/format";
  import { app } from "../lib/state.svelte";
  import type { Bot, MemoryNote } from "../lib/types";
  import Icon from "./Icon.svelte";
  import EmptyHint from "./EmptyHint.svelte";
  import Skeleton from "./Skeleton.svelte";

  let { bot }: { bot: Bot } = $props();

  let query = $state("");
  let editing = $state<{ id: string; title: string; body: string } | null>(null);
  let confirming = $state<string | null>(null);
  let busy = $state(false);
  let note = $state<{ text: string; ok: boolean } | null>(null);

  $effect(() => {
    const id = bot.id;
    editing = null;
    confirming = null;
    note = null;
    query = "";
    void app.loadMemory(id);
  });

  const notes = $derived(app.memory[bot.id]);
  const shown = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = [...(notes ?? [])].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return list;
    return list.filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q));
  });

  function start(existing: MemoryNote | null) {
    confirming = null;
    note = null;
    editing = existing ? { id: existing.id, title: existing.title, body: existing.body } : { id: "", title: "", body: "" };
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (!editing || !editing.body.trim()) return;
    busy = true;
    try {
      const saved = await api.memorySave({ botId: bot.id, id: editing.id, title: editing.title.trim(), body: editing.body.trim() });
      const list = app.memory[bot.id] ?? [];
      app.memory[bot.id] = [saved, ...list.filter((n) => n.id !== saved.id)];
      note = { text: editing.id ? "Note updated." : "Note saved.", ok: true };
      editing = null;
    } catch (error) {
      note = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }

  async function remove(target: MemoryNote) {
    if (confirming !== target.id) {
      confirming = target.id;
      return;
    }
    busy = true;
    try {
      await api.memoryDelete(target.id);
      app.memory[bot.id] = (app.memory[bot.id] ?? []).filter((n) => n.id !== target.id);
      if (editing?.id === target.id) editing = null;
      note = { text: "Note deleted.", ok: true };
    } catch (error) {
      note = { text: errorText(error), ok: false };
    } finally {
      busy = false;
      confirming = null;
    }
  }
</script>

{#snippet editor()}
  {#if editing}
    <form class="editor card" onsubmit={save}>
      <!-- svelte-ignore a11y_autofocus -->
      <input class="input" bind:value={editing.title} placeholder="Title (optional)" maxlength="120" autofocus />
      <textarea class="input" bind:value={editing.body} rows="5" placeholder="What should {bot.name} remember?"></textarea>
      <div class="row">
        {#if editing.id}
          {@const target = notes?.find((n) => n.id === editing?.id)}
          {#if target}
            <button type="button" class="btn small ghost danger" disabled={busy} onclick={() => remove(target)}>
              <Icon name="trash" size={13} /> {confirming === target.id ? "Confirm delete" : "Delete"}
            </button>
          {/if}
        {/if}
        <span class="grow"></span>
        <button type="button" class="btn small ghost" onclick={() => (editing = null)}>Cancel</button>
        <button type="submit" class="btn small primary" disabled={busy || !editing.body.trim()}>Save</button>
      </div>
    </form>
  {/if}
{/snippet}

<label class="search">
  <Icon name="search" size={14} />
  <input bind:value={query} placeholder="Search memory" spellcheck="false" />
</label>

{#if editing && !editing.id}
  {@render editor()}
{:else}
  <button class="btn" onclick={() => start(null)}><Icon name="plus" size={14} /> Add a note</button>
{/if}

{#if note}<p class="note" class:ok-text={note.ok} class:warn-text={!note.ok}>{note.text}</p>{/if}

<div class="notes">
  {#if notes === undefined}
    <Skeleton rows={3} label="Loading memory" />
  {:else if notes.length === 0}
    <EmptyHint icon="book" title="Nothing remembered yet">
      {bot.name} keeps short notes here when you share something worth remembering, and you can add your own.
    </EmptyHint>
  {:else if shown.length === 0}
    <p class="note">No notes match “{query.trim()}”.</p>
  {/if}
  {#each shown as item (item.id)}
    {#if editing?.id === item.id}
      {@render editor()}
    {:else}
      <div class="item">
        <button class="open" title="Edit this note" onclick={() => start(item)}>
          <span class="title">{item.title || "Untitled note"}</span>
          <span class="body">{item.body}</span>
          <span class="when">{timeLabel(item.updatedAt)}</span>
        </button>
        <button
          class="icon-btn del"
          class:armed={confirming === item.id}
          aria-label={confirming === item.id ? "Confirm delete" : "Delete note"}
          title={confirming === item.id ? "Click again to delete" : "Delete note"}
          disabled={busy}
          onclick={() => remove(item)}
          onblur={() => confirming === item.id && (confirming = null)}
        >
          <Icon name={confirming === item.id ? "check" : "trash"} size={14} />
        </button>
      </div>
    {/if}
  {/each}
</div>

<style>
  .search {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 11px;
    border-radius: 11px;
    border: 1px solid var(--border-strong);
    background: var(--bg);
    color: var(--faint);
  }

  .search input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: none;
    font-size: 13px;
    user-select: text;
  }

  .notes {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .item {
    position: relative;
  }

  .open {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 100%;
    padding: 10px 40px 10px 12px;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: var(--surface);
    text-align: left;
    transition: border-color 0.15s;
  }

  .open:hover {
    border-color: var(--border-strong);
  }

  .title {
    font-size: 13px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .body {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--muted);
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
    white-space: pre-line;
  }

  .when {
    font-size: 11px;
    color: var(--faint);
  }

  .del {
    position: absolute;
    top: 6px;
    right: 6px;
    width: 28px;
    height: 28px;
    opacity: 0;
    transition: opacity 0.15s;
  }

  .item:hover .del,
  .del:focus-visible,
  .del.armed {
    opacity: 1;
  }

  .del.armed {
    color: var(--danger);
    background: rgba(255, 143, 126, 0.12);
  }

  .editor {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
  }

  .editor .input {
    font-size: 13px;
  }

  .editor input.input {
    height: 34px;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .grow {
    flex: 1;
  }
</style>
