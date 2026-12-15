<script lang="ts">
  import { tick } from "svelte";
  import { dayDivider, isConversationMessage } from "../lib/format";
  import { app } from "../lib/state.svelte";
  import type { Chat, Message } from "../lib/types";
  import ActionReview from "./ActionReview.svelte";
  import BotAvatar from "./BotAvatar.svelte";
  import Icon from "./Icon.svelte";
  import Markdown from "./Markdown.svelte";
  import TypingRow from "./TypingRow.svelte";

  let { chat, onRetry }: { chat: Chat; onRetry: () => void } = $props();

  const PAGE = 100;
  const openedAt = Date.now();

  let scroller = $state<HTMLDivElement>();
  let stuck = true;
  let showLatest = $state(false);
  let pages = $state(1);

  const visible = $derived(chat.messages.filter(isConversationMessage));
  const start = $derived(Math.max(0, visible.length - PAGE * pages));
  const shown = $derived(visible.slice(start));
  const reply = $derived(app.replies[chat.id]);
  const actions = $derived(app.actions[chat.id] ?? []);
  const error = $derived(app.errors[chat.id]);

  function speakerOf(message: Message): string | null {
    return message.speakerBotId ?? (chat.isGroup ? null : chat.botId);
  }

  function avatarFor(botId: string | null): number {
    return app.avatars.get(botId ?? "") ?? 0;
  }

  function onScroll() {
    if (!scroller) return;
    const distance = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    stuck = distance < 48;
    showLatest = distance > scroller.clientHeight * 0.75;
  }

  function toLatest(smooth = true) {
    scroller?.scrollTo({ top: scroller.scrollHeight, behavior: smooth && !app.reducedMotion ? "smooth" : "auto" });
  }

  async function older() {
    if (!scroller) return;
    const before = scroller.scrollHeight;
    pages += 1;
    await tick();
    scroller.scrollTop += scroller.scrollHeight - before;
  }

  $effect(() => {
    void shown.length;
    void reply?.partial;
    void actions.length;
    void error;
    if (stuck) tick().then(() => toLatest(false));
  });
</script>

<div class="scroller" bind:this={scroller} onscroll={onScroll}>
  <div class="column">
    {#if start > 0}
      <button class="btn small older" onclick={older}>Show older messages ({start})</button>
    {/if}

    {#each shown as message, i (message.id)}
      {@const divider = dayDivider(shown[i - 1], message)}
      {#if divider}<div class="divider"><span>{divider}</span></div>{/if}
      {#if message.role === "user"}
        <div class="user" class:enter={message.at > openedAt}>
          <div class="bubble"><Markdown text={message.text} plain /></div>
        </div>
      {:else}
        {@const speaker = speakerOf(message)}
        <div class="bot" class:enter={message.at > openedAt}>
          <span class="gutter">
            {#if speaker}<BotAvatar index={avatarFor(speaker)} size={28} motion="still" />{/if}
          </span>
          <div class="content">
            {#if chat.isGroup && speaker}<span class="speaker">{app.bot(speaker)?.name ?? "Bot"}</span>{/if}
            <Markdown text={message.text} />
          </div>
        </div>
      {/if}
    {/each}

    {#if reply}
      {#if reply.partial}
        <div class="bot enter">
          <span class="gutter"><BotAvatar index={avatarFor(reply.botId)} size={28} motion="working" /></span>
          <div class="content streaming">
            {#if chat.isGroup && reply.botId}<span class="speaker">{app.bot(reply.botId)?.name}</span>{/if}
            <Markdown text={reply.partial} />
          </div>
        </div>
      {:else}
        <TypingRow botId={reply.botId ?? (chat.isGroup ? (chat.memberIds[0] ?? null) : chat.botId)} />
      {/if}
    {/if}

    {#each actions as action (action.id)}
      <ActionReview chatId={chat.id} {action} bot={app.bot(chat.botId)} />
    {/each}

    {#if error && !reply}
      <div class="error" role="alert">
        <Icon name="x" size={14} stroke={2.4} />
        <span class="selectable">{error}</span>
        <span class="grow"></span>
        {#if app.failed[chat.id]}
          <button class="btn small" onclick={onRetry}>Retry reply</button>
        {/if}
        <button class="btn small ghost" onclick={() => { delete app.errors[chat.id]; delete app.failed[chat.id]; }}>
          Dismiss
        </button>
      </div>
    {/if}
  </div>
</div>

{#if showLatest}
  <button class="latest" onclick={() => toLatest()}>
    <Icon name="arrow-down" size={14} /> Go to latest
  </button>
{/if}

<style>
  .scroller {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-anchor: none;
  }

  .column {
    display: flex;
    flex-direction: column;
    gap: 18px;
    width: min(760px, 100%);
    margin: 0 auto;
    padding: 22px 28px 28px;
  }

  .older {
    align-self: center;
  }

  .divider {
    display: flex;
    justify-content: center;
    margin: 6px 0 -4px;
  }

  .divider span {
    font-size: 11.5px;
    color: var(--faint);
    padding: 2px 10px;
    border-radius: 99px;
    background: var(--rail);
    border: 1px solid var(--border);
  }

  .user {
    display: flex;
    justify-content: flex-end;
    padding-left: 18%;
  }

  .bubble {
    max-width: 100%;
    padding: 10px 16px;
    border-radius: 20px 20px 6px 20px;
    background: var(--user);
    border: 1px solid var(--border-strong);
  }

  .bubble :global(.md) {
    font-size: 14.5px;
    color: var(--text);
  }

  .bot {
    display: grid;
    grid-template-columns: 28px minmax(0, 1fr);
    gap: 14px;
  }

  .gutter {
    padding-top: 1px;
  }

  .content {
    min-width: 0;
  }

  .speaker {
    display: block;
    margin-bottom: 3px;
    font-size: 12.5px;
    font-weight: 650;
    color: var(--soft);
  }

  .streaming :global(.md > :last-child)::after {
    content: "";
    display: inline-block;
    width: 7px;
    height: 1.05em;
    margin-left: 3px;
    vertical-align: -0.15em;
    border-radius: 2px;
    background: var(--accent);
    animation: caret 1s steps(2) infinite;
  }

  .enter {
    animation: enter 0.26s var(--ease);
  }

  .error {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px 10px 14px;
    border-radius: 14px;
    background: var(--warn-soft);
    border: 1px solid rgba(243, 187, 121, 0.25);
    color: var(--warn);
    font-size: 13px;
  }

  .grow {
    flex: 1;
  }

  .latest {
    position: absolute;
    left: 50%;
    bottom: calc(var(--composer-h, 120px) + 14px);
    translate: -50% 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 30px;
    padding: 0 14px;
    border-radius: 99px;
    background: var(--raised);
    border: 1px solid var(--border-strong);
    font-size: 12.5px;
    box-shadow: var(--shadow);
    z-index: 5;
    animation: enter 0.2s var(--ease);
  }

  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(12px);
    }
  }

  @keyframes caret {
    50% {
      opacity: 0;
    }
  }
</style>
