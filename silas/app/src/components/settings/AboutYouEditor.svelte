<script lang="ts">
  import { onMount } from "svelte";
  import { api, errorText } from "../../lib/api";
  import { app } from "../../lib/state.svelte";
  import Icon from "../Icon.svelte";

  type Draft = { title: string; facts: string };

  let drafts = $state<Draft[]>([]);
  let saved = $state("");
  let loading = $state(true);
  let busy = $state(false);
  let feedback = $state<{ text: string; ok: boolean } | null>(null);

  const total = $derived(drafts.reduce((n, d) => n + lines(d.facts).length, 0));
  const dirty = $derived(JSON.stringify(drafts) !== saved);

  function lines(text: string): string[] {
    return text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
  }

  function show(sections: { title: string; facts: string[] }[]) {
    drafts = sections.map((s) => ({ title: s.title, facts: s.facts.join("\n") }));
    saved = JSON.stringify(drafts);
  }

  onMount(async () => {
    try {
      show((await api.aboutYouGet()).sections);
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      loading = false;
    }
  });

  async function save() {
    busy = true;
    feedback = null;
    try {
      const stored = await api.aboutYouSave({ sections: drafts.map((d) => ({ title: d.title.trim() || "Other", facts: lines(d.facts) })) });
      show(stored.sections);
      feedback = { text: "Saved. Every bot uses this from its next message.", ok: true };
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      busy = false;
    }
  }
</script>

<section class="panel">
  <div class="top">
    <span>
      <strong>About you</strong>
      <small>What every bot knows about you, one fact per line. Bots read it as facts, not instructions.</small>
    </span>
    <button class="btn small ghost" onclick={() => app.openSettings("move")}><Icon name="import" size={13} /> Bring from other bots</button>
  </div>

  {#if loading}
    <p class="note">Loading…</p>
  {:else}
    {#if !drafts.length}
      <p class="note">Nothing yet. Add a topic, or bring what ChatGPT, Claude or another bot knows about you.</p>
    {/if}
    {#each drafts as draft, i (i)}
      <div class="topic">
        <div class="row">
          <input class="input title" bind:value={draft.title} maxlength="60" placeholder="Topic, e.g. Work" aria-label="Topic" />
          <button class="icon-btn" aria-label="Remove topic" title="Remove topic" onclick={() => drafts.splice(i, 1)}><Icon name="trash" size={15} /></button>
        </div>
        <textarea class="input" rows={Math.min(8, Math.max(2, lines(draft.facts).length + 1))} bind:value={draft.facts} aria-label="Facts for {draft.title || 'this topic'}"></textarea>
      </div>
    {/each}
    <div class="row">
      <button class="btn ghost" onclick={() => drafts.push({ title: "", facts: "" })}>Add topic</button>
      <span class="grow note">{total} fact{total === 1 ? "" : "s"}</span>
      <button class="btn primary" onclick={save} disabled={busy || !dirty}>Save</button>
    </div>
  {/if}
  {#if feedback}<p class="note" class:ok-text={feedback.ok} class:warn-text={!feedback.ok}>{feedback.text}</p>{/if}
</section>

<style>
  .top {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }

  .top span {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .top small {
    font-size: 12.5px;
    color: var(--muted);
  }

  .topic {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .title {
    flex: 1;
    font-weight: 600;
  }

  .grow {
    flex: 1;
    text-align: right;
  }
</style>
