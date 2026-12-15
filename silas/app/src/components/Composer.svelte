<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { providerLabel } from "../lib/format";
  import { pickFile } from "../lib/links";
  import { app } from "../lib/state.svelte";
  import type { Bot } from "../lib/types";
  import Icon from "./Icon.svelte";

  let {
    draftKey,
    placeholder,
    busy = false,
    bot = null,
    chatId = null,
    onSend,
    onStop,
  }: {
    draftKey: string;
    placeholder: string;
    busy?: boolean;
    bot?: Bot | null;
    chatId?: string | null;
    onSend: (text: string) => Promise<boolean>;
    onStop?: () => void;
  } = $props();

  let field = $state<HTMLTextAreaElement>();
  let menuOpen = $state(false);
  let sending = $state(false);

  const draft = $derived(app.drafts[draftKey] ?? "");
  const canSend = $derived(!!draft.trim() && !busy && !sending);
  const modelLabel = $derived.by(() => {
    if (!bot) return "";
    const c = bot.connection;
    const model = c.model.trim() || (c.provider === "open_ai" ? app.workspace.openaiDefaultModel : "");
    return model || providerLabel(c.provider);
  });
  const needsKey = $derived.by(() => {
    if (!bot) return false;
    const status = app.providerStatus(bot.connection.provider);
    return status?.kind === "api" && !status.keySaved && !status.sessionKey;
  });

  $effect(() => {
    void draft;
    resize();
  });

  export function focus() {
    field?.focus();
  }

  function resize() {
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, 220)}px`;
  }

  function setDraft(value: string) {
    app.drafts[draftKey] = value;
  }

  async function submit() {
    if (!canSend) return;
    sending = true;
    const text = draft;
    setDraft("");
    const ok = await onSend(text);
    if (!ok && !(app.drafts[draftKey] ?? "").trim()) setDraft(text);
    sending = false;
    field?.focus();
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      void submit();
    }
    if (event.key === "Escape") menuOpen = false;
  }

  function appendToDraft(text: string) {
    const current = app.drafts[draftKey] ?? "";
    setDraft(current.trim() ? `${current}\n\n${text}` : text);
  }

  async function attach() {
    menuOpen = false;
    try {
      const path = await pickFile("Attach a file");
      if (!path) return;
      appendToDraft(await api.attachmentRead(path));
      field?.focus();
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  function library() {
    menuOpen = false;
    app.openPanel("library");
  }

  function browser() {
    menuOpen = false;
    if (chatId) app.browserDialog = { chatId, url: "" };
  }
</script>

<svelte:window onclick={() => (menuOpen = false)} />

<div class="composer">
  <textarea
    bind:this={field}
    value={draft}
    oninput={(e) => setDraft(e.currentTarget.value)}
    onkeydown={onKey}
    {placeholder}
    rows="1"
    aria-label={placeholder}
    spellcheck="true"
  ></textarea>
  <div class="bar">
    {#if bot}
      <div class="plus-wrap">
        <button
          class="icon-btn plus"
          class:on={menuOpen}
          aria-label="Add"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onclick={(e) => { e.stopPropagation(); menuOpen = !menuOpen; }}
        >
          <Icon name="plus" size={18} />
        </button>
        {#if menuOpen}
          <div class="menu" role="menu">
            <button role="menuitem" onclick={attach}><Icon name="paperclip" size={15} /> Attach file</button>
            <button role="menuitem" onclick={library}><Icon name="book" size={15} /> Add from library</button>
            <button role="menuitem" onclick={browser} disabled={!chatId}>
              <Icon name="globe" size={15} /> Open application browser
            </button>
          </div>
        {/if}
      </div>
      <button class="model" title="Change model" onclick={() => app.openPanel("model")}>
        <Icon name="cpu" size={14} />
        <span>{modelLabel}</span>
        <Icon name="chevron-down" size={13} />
      </button>
      {#if needsKey}
        <button class="btn small key" onclick={() => { app.settingsProvider = bot!.connection.provider; app.openSettings("providers"); }}>
          <Icon name="key" size={13} /> Add API key
        </button>
      {/if}
    {/if}
    <span class="grow"></span>
    <span class="hint">Shift+Enter for a new line</span>
    {#if busy && onStop}
      <button class="send stop" aria-label="Stop reply" title="Stop" onclick={onStop}>
        <Icon name="stop" size={13} stroke={0} />
      </button>
    {:else}
      <button class="send" aria-label="Send" title="Send (Enter)" disabled={!canSend} onclick={submit}>
        <Icon name="arrow-up" size={17} stroke={2.4} />
      </button>
    {/if}
  </div>
</div>

<style>
  .composer {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px 12px 10px 16px;
    border-radius: 24px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    box-shadow: 0 10px 40px -18px var(--lift-shadow);
    transition:
      border-color 0.2s,
      box-shadow 0.2s;
  }

  .composer:focus-within {
    border-color: var(--hover-border);
    box-shadow:
      0 10px 40px -18px var(--lift-shadow),
      0 0 0 4px rgba(91, 228, 155, 0.06);
  }

  textarea {
    width: 100%;
    min-height: 26px;
    max-height: 220px;
    resize: none;
    border: 0;
    outline: none;
    background: none;
    padding: 2px 0;
    font-size: 15px;
    line-height: 1.55;
    user-select: text;
  }

  textarea:focus-visible {
    box-shadow: none;
  }

  textarea::placeholder {
    color: var(--faint);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: -6px;
  }

  .plus-wrap {
    position: relative;
  }

  .plus {
    border-radius: 50%;
    border: 1px solid var(--border-strong);
  }

  .menu {
    position: absolute;
    bottom: calc(100% + 8px);
    left: 0;
    min-width: 230px;
    padding: 6px;
    border-radius: 14px;
    border: 1px solid var(--border-strong);
    background: var(--surface-2);
    box-shadow: var(--shadow);
    z-index: 20;
    animation: pop 0.18s var(--ease);
  }

  .menu button {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    height: 36px;
    padding: 0 10px;
    border-radius: 9px;
    font-size: 13px;
    color: var(--soft);
  }

  .menu button:hover:not(:disabled) {
    background: var(--raised);
    color: var(--text);
  }

  .model {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    max-width: 240px;
    padding: 0 10px;
    border-radius: 99px;
    font-size: 12.5px;
    color: var(--muted);
    transition:
      background 0.15s,
      color 0.15s;
  }

  .model span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .model:hover {
    background: var(--surface-2);
    color: var(--text);
  }

  .key {
    color: var(--warn);
    border-color: rgba(243, 187, 121, 0.35);
  }

  .grow {
    flex: 1;
  }

  .hint {
    font-size: 11px;
    color: var(--faint);
    margin-right: 6px;
    white-space: nowrap;
  }

  .send {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--accent);
    color: var(--accent-ink);
    transition:
      transform 0.15s var(--ease),
      background 0.15s;
  }

  .send:hover:not(:disabled) {
    transform: scale(1.06);
  }

  .send:disabled {
    background: var(--raised);
    color: var(--faint);
    opacity: 1;
  }

  .send.stop {
    background: var(--text);
    color: var(--bg);
  }

  .send.stop :global(svg) {
    fill: currentColor;
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }

  @media (max-width: 1000px) {
    .hint {
      display: none;
    }
  }
</style>
