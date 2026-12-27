<script lang="ts">
  import { tick } from "svelte";
  import { api } from "../lib/api";
  import { timeLabel } from "../lib/format";
  import { pages } from "../lib/pages.svelte";
  import { app } from "../lib/state.svelte";
  import type { Chat, PageBlock } from "../lib/types";
  import Icon from "./Icon.svelte";
  import Modal from "./Modal.svelte";
  import PageBlockView from "./PageBlock.svelte";
  import ShareDialog from "./ShareDialog.svelte";

  let { id, chat, drawer }: { id: string; chat: Chat | null; drawer: boolean } = $props();

  let menuOpen = $state(false);
  let deleting = $state(false);
  let sharing = $state(false);
  let problem = $state<string | null>(null);

  const page = $derived(pages.open[id]);
  const maker = $derived(app.bot(page?.botId));
  const share = $derived(pages.shareOf(id));
  const draftKey = $derived(chat?.id ?? (app.selectedBot ? `new:${app.selectedBot.id}` : null));

  $effect(() => {
    void pages.read(id).then((error) => (problem = error));
  });

  function named(block: PageBlock, number: number): string {
    if (block.type === "heading") return `“${block.text}”`;
    if ("title" in block && block.title) return `“${block.title}”`;
    return `block ${number} (${block.type})`;
  }

  async function comment(block: PageBlock, number: number) {
    if (!draftKey || !page) return;
    const about = `About ${named(block, number)} on the page “${page.title}”: `;
    const draft = app.drafts[draftKey] ?? "";
    app.drafts[draftKey] = draft.trim() ? `${draft.trimEnd()}\n${about}` : about;
    if (drawer) app.pageOpen = null;
    await tick();
    const field = document.querySelector<HTMLTextAreaElement>(".main .composer textarea");
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }
</script>

<svelte:window onclick={() => (menuOpen = false)} />

<section class="pane" class:drawer aria-label={page ? `Page: ${page.title}` : "Page"}>
  <header>
    <div class="who">
      <h2 title={page?.title}>{page?.title ?? "Page"}</h2>
      {#if page}<span class="sub">{maker ? `By ${maker.name}` : "By a removed bot"} · updated {timeLabel(page.updatedAt)}</span>{/if}
    </div>
    {#if page}
      {#if share}
        <button class="btn small" title="Anyone with the link can read this page" onclick={() => (sharing = true)}><Icon name="link" size={13} /> Shared</button>
      {/if}
      <div class="menu-wrap">
        <button
          class="icon-btn"
          aria-label="Page menu"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onclick={(e) => { e.stopPropagation(); menuOpen = !menuOpen; }}
        >
          <Icon name="more" size={20} stroke={3} />
        </button>
        {#if menuOpen}
          <div class="menu" role="menu">
            <button role="menuitem" onclick={() => (sharing = true)}><Icon name="link" size={14} /> {share ? "Shared by link" : "Share by link"}</button>
            <button role="menuitem" disabled={!page.canUndo} onclick={() => void pages.run(() => api.pageUndo(id))}>
              <Icon name="undo" size={14} /> Undo the last change
            </button>
            <button role="menuitem" class="danger" onclick={() => (deleting = true)}><Icon name="trash" size={14} /> Delete page</button>
          </div>
        {/if}
      </div>
    {/if}
    <button class="icon-btn" title="Close page" aria-label="Close page" onclick={() => (app.pageOpen = null)}>
      <Icon name="x" size={16} />
    </button>
  </header>

  <div class="scroll">
    {#if page}
      <article>
        {#each page.blocks as block, i (i)}
          <div class="block {block.type}">
            <PageBlockView
              {block}
              botId={page.botId}
              onTick={(item, done) => pages.run(() => api.pageTick(id, { block: i, item, text: block.type === "checklist" ? block.items[item].text : "", done }))}
            />
            {#if draftKey && block.type !== "button"}
              <button class="comment" title="Ask for a change to this part" aria-label="Comment on {named(block, i + 1)}" onclick={() => comment(block, i + 1)}>
                <Icon name="chat" size={14} />
              </button>
            {/if}
          </div>
        {/each}
      </article>
    {:else if problem}
      <p class="note empty">{problem}</p>
    {:else}
      <article aria-label="Loading">
        <span class="skeleton" style:height="26px" style:width="50%"></span>
        <span class="skeleton" style:height="160px"></span>
      </article>
    {/if}
  </div>
</section>

{#if sharing && page}
  <ShareDialog {page} onClose={() => (sharing = false)} />
{/if}

{#if deleting && page}
  <Modal title="Delete this page?" onClose={() => (deleting = false)}>
    <p class="note">“{page.title}” and its earlier versions will be deleted{share ? ", and its link will stop working" : ""}. This can’t be undone.</p>
    <div class="foot">
      <button class="btn" onclick={() => (deleting = false)}>Cancel</button>
      <button class="btn danger" onclick={() => { deleting = false; void pages.remove(id); }}>Delete page</button>
    </div>
  </Modal>
{/if}

<style>
  .pane {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-width: 0;
    border-left: 1px solid var(--border);
    background: var(--bg);
  }

  .pane.drawer {
    position: absolute;
    inset: 0 0 0 auto;
    width: min(680px, calc(100% - 48px));
    z-index: 30;
    border-left: 1px solid var(--border-strong);
    box-shadow: var(--shadow);
  }

  @media (max-width: 719px) {
    .pane.drawer {
      width: 100%;
      border-left: 0;
    }
  }

  header {
    display: flex;
    align-items: center;
    gap: 4px;
    flex: none;
    height: 64px;
    padding: 0 12px 0 24px;
    border-bottom: 1px solid var(--border);
  }

  .who {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  h2 {
    margin: 0;
    overflow: hidden;
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.01em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sub {
    font-size: 12px;
    color: var(--muted);
  }

  .menu-wrap {
    position: relative;
  }

  .menu {
    position: absolute;
    top: 38px;
    right: 0;
    z-index: 10;
    display: flex;
    flex-direction: column;
    width: 210px;
    padding: 6px;
    border: 1px solid var(--border-strong);
    border-radius: 14px;
    background: var(--glass);
    box-shadow: var(--shadow);
  }

  .menu button {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 8px 10px;
    border-radius: 9px;
    font-size: 13px;
    color: var(--soft);
  }

  .menu button:hover:not(:disabled) {
    background: var(--raised);
    color: var(--text);
  }

  .menu .danger {
    color: var(--danger);
  }

  .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  article {
    display: flex;
    flex-direction: column;
    gap: 22px;
    max-width: 860px;
    margin: 0 auto;
    padding: 24px 40px 56px 24px;
  }

  .block {
    position: relative;
    min-width: 0;
  }

  .block.heading {
    margin-bottom: -10px;
  }

  .comment {
    position: absolute;
    top: 0;
    right: -32px;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 8px;
    color: var(--muted);
    opacity: 0;
    transition: opacity 0.12s;
  }

  .block:hover .comment,
  .comment:focus-visible {
    opacity: 1;
  }

  @media (hover: none) {
    .comment {
      opacity: 0.7;
    }
  }

  .comment:hover {
    background: var(--surface-2);
    color: var(--text);
  }

  .empty {
    padding: 40px 24px;
    text-align: center;
  }

  .foot {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
