<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { displayChatTitle, isConversationMessage } from "../lib/format";
  import { app } from "../lib/state.svelte";
  import type { AttachmentView, Chat } from "../lib/types";
  import BotAvatar from "./BotAvatar.svelte";
  import Composer from "./Composer.svelte";
  import GroupAvatar from "./GroupAvatar.svelte";
  import Icon from "./Icon.svelte";
  import MentionMenu from "./MentionMenu.svelte";
  import MessageList from "./MessageList.svelte";
  import RoomBar from "./RoomBar.svelte";
  import RoomSettings from "./RoomSettings.svelte";
  import { leadOf, rooms } from "../lib/rooms.svelte";

  let { chat }: { chat: Chat } = $props();

  let membersOpen = $state(false);
  let renaming = $state<string | null>(null);

  const members = $derived(chat.memberIds.map((id) => app.bot(id)).filter((b) => b !== null));
  const busy = $derived(!!app.replies[chat.id]);
  const empty = $derived(!chat.messages.some(isConversationMessage));
  const replying = $derived(app.replies[chat.id]?.botId ?? null);
  const lead = $derived(app.bot(leadOf(chat, rooms.of(chat.id))));
  const placeholder = $derived(busy ? "Message the room (read when it finishes)" : "Message the room · type @ to mention a bot");

  let heroHost = $state<HTMLDivElement>();
  let dockHost = $state<HTMLElement>();

  $effect(() => {
    void rooms.load(chat.id);
  });

  function stop() {
    if (rooms.status[chat.id]) void rooms.stop(chat.id);
    else void app.stop(chat.id);
  }

  async function send(text: string, files: AttachmentView[]): Promise<boolean> {
    if (!members.length) {
      app.errors[chat.id] = "Add at least one bot under Members to chat in this group.";
      return false;
    }
    return app.send(chat, text, files);
  }

  async function saveTitle() {
    if (renaming === null) return;
    const title = renaming.trim();
    renaming = null;
    if (!title || title === chat.title) return;
    try {
      app.upsertChat(await api.chatRename(chat.id, title));
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  async function retry() {
    if (busy) return;
    delete app.errors[chat.id];
    delete app.failed[chat.id];
    app.replies[chat.id] ??= { botId: null, partial: "", startedAt: Date.now() };
    try {
      await api.groupSend(chat.id, "");
    } catch (error) {
      delete app.replies[chat.id];
      app.errors[chat.id] = errorText(error);
    }
  }
</script>

<svelte:window onclick={() => (membersOpen = false)} />

<section class="view">
  <header class="head">
    {#if app.compact}
      <button class="icon-btn back" aria-label="Back to chat list" title="Back to chat list" onclick={() => (app.listOpen = true)}>
        <Icon name="chevron-left" size={20} />
      </button>
    {/if}
    <GroupAvatar memberIds={chat.memberIds} size={36} />
    <div class="who">
      {#if renaming !== null}
        <!-- svelte-ignore a11y_autofocus -->
        <input
          class="rename"
          bind:value={renaming}
          onkeydown={(e) => { if (e.key === "Enter") saveTitle(); if (e.key === "Escape") renaming = null; }}
          onblur={saveTitle}
          maxlength="120"
          autofocus
        />
      {:else}
        <button class="title" title="Rename group" onclick={() => (renaming = chat.title)}>{displayChatTitle(chat)}</button>
      {/if}
      <span class="sub">
        {#if replying}
          <span class="live">{app.bot(replying)?.name} is replying…</span>
        {:else}
          {members.length ? members.map((m) => m.name).join(", ") : "No members yet"}
        {/if}
      </span>
    </div>
    <span class="grow"></span>
    {#if !empty}
      <button class="icon-btn" title="Find in chat" aria-label="Find in chat" onclick={() => (app.finding = true)}><Icon name="search" size={16} /></button>
    {/if}
    <div class="members-wrap">
      <button
        class="btn small"
        aria-haspopup="menu"
        aria-expanded={membersOpen}
        onclick={(e) => { e.stopPropagation(); membersOpen = !membersOpen; }}
      >
        <Icon name="users" size={14} /> Room · {members.length}
      </button>
      {#if membersOpen}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div class="menu" role="menu" tabindex="-1" onclick={(e) => e.stopPropagation()}>
          <RoomSettings {chat} />
        </div>
      {/if}
    </div>
  </header>

  {#if empty}
    <div class="hero">
      <div class="hero-inner">
        <div class="cast">
          {#each members.slice(0, 5) as bot, i (bot.id)}
            <span style:--i={i}><BotAvatar index={app.avatars.get(bot.id) ?? 0} size={52} /></span>
          {/each}
        </div>
        <h1>Message the group</h1>
        <p class="line">
          {#if lead}Type @ to address a bot. Otherwise {lead.name} answers first and hands work to the others when it helps.{:else}Add bots to this room under Room.{/if}
        </p>
        <div class="hero-composer" bind:this={heroHost}>
          <MentionMenu host={heroHost} {members} draftKey={chat.id} />
          <Composer draftKey={chat.id} {placeholder} {busy} onSend={send} onStop={stop} />
        </div>
        {#if app.errors[chat.id]}<p class="note warn-text">{app.errors[chat.id]}</p>{/if}
      </div>
    </div>
  {:else}
    <MessageList {chat} onRetry={retry} />
    <footer class="dock" bind:this={dockHost}>
      <RoomBar chatId={chat.id} />
      <MentionMenu host={dockHost} {members} draftKey={chat.id} />
      <Composer draftKey={chat.id} {placeholder} {busy} onSend={send} onStop={stop} />
    </footer>
  {/if}
</section>

<style>
  .view {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    --composer-h: 100px;
  }

  .head {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 64px;
    padding: 0 14px 0 20px;
    border-bottom: 1px solid var(--border);
    background: var(--header-glass);
    backdrop-filter: blur(12px);
    z-index: 10;
  }

  .who {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
  }

  .title {
    font-size: 15.5px;
    font-weight: 600;
    margin-left: -6px;
    padding: 0 6px;
    border-radius: 7px;
    max-width: 360px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .title:hover {
    background: var(--surface-2);
  }

  .rename {
    width: 260px;
    height: 26px;
    padding: 0 6px;
    margin-left: -6px;
    border-radius: 7px;
    border: 1px solid var(--border-strong);
    background: var(--bg);
    outline: none;
    font-weight: 600;
    user-select: text;
  }

  .sub {
    font-size: 12px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 420px;
  }

  .live {
    color: var(--accent);
  }

  .grow {
    flex: 1;
  }

  .members-wrap {
    position: relative;
  }

  .menu {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    width: 320px;
    max-height: min(520px, calc(100vh - 90px));
    overflow-y: auto;
    padding: 6px;
    border-radius: 14px;
    border: 1px solid var(--border-strong);
    background: var(--surface-2);
    box-shadow: var(--shadow);
    z-index: 40;
  }

  .hero {
    flex: 1;
    overflow-y: auto;
    display: flex;
    padding: 24px 28px;
  }

  .hero-inner {
    margin: auto;
    width: min(680px, 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding-bottom: 6vh;
  }

  .cast {
    display: flex;
  }

  .cast span {
    margin-left: -10px;
    border-radius: 50%;
    box-shadow: 0 0 0 4px var(--bg);
  }

  .cast span:first-child {
    margin-left: 0;
  }

  h1 {
    margin: 18px 0 4px;
    font-family: var(--serif);
    font-size: 31px;
    font-weight: 500;
    letter-spacing: -0.005em;
  }

  .line {
    margin: 0 0 22px;
    font-size: 13px;
    color: var(--muted);
  }

  .hero-composer {
    position: relative;
    width: 100%;
    text-align: left;
  }

  .dock {
    position: relative;
    width: min(760px, 100%);
    margin: 0 auto;
    padding: 0 28px 18px;
  }

  @media (max-width: 1000px) {
    .dock {
      padding: 0 16px 14px;
    }
  }
  @media (max-width: 719px) {
    .head {
      gap: 8px;
      padding: 0 6px 0 4px;
    }

    .back {
      margin-right: -4px;
    }

    .title {
      max-width: none;
    }
  }
</style>
