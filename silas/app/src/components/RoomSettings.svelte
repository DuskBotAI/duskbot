<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { leadOf, rooms } from "../lib/rooms.svelte";
  import { app } from "../lib/state.svelte";
  import type { Chat } from "../lib/types";
  import BotAvatar from "./BotAvatar.svelte";

  let { chat }: { chat: Chat } = $props();

  const settings = $derived(rooms.of(chat.id));
  const lead = $derived(leadOf(chat, settings));

  async function toggle(botId: string) {
    const next = chat.memberIds.includes(botId)
      ? chat.memberIds.filter((id) => id !== botId)
      : [...chat.memberIds, botId];
    try {
      app.upsertChat(await api.chatSetMembers(chat.id, next));
      if (settings.leadBotId === botId && !next.includes(botId)) await rooms.save(chat.id, { leadBotId: null });
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }
</script>

<div class="room">
  <p class="label">Members</p>
  <ul>
    {#each app.workspace.bots as bot (bot.id)}
      {@const member = chat.memberIds.includes(bot.id)}
      <li class:member>
        <BotAvatar index={app.avatars.get(bot.id) ?? 0} size={26} motion="still" ring={false} />
        <span class="who">
          <span class="name">{bot.name}</span>
          {#if bot.title}<span class="role">{bot.title}</span>{/if}
        </span>
        {#if member}
          <button
            class="lead"
            class:on={lead === bot.id}
            aria-pressed={lead === bot.id}
            title={lead === bot.id ? "Answers messages that mention nobody" : `Make ${bot.name} the lead`}
            onclick={() => rooms.save(chat.id, { leadBotId: bot.id })}
          >
            {lead === bot.id ? "Lead" : "Make lead"}
          </button>
        {/if}
        <input
          type="checkbox"
          class="switch"
          aria-label="{bot.name} is in this room"
          checked={member}
          onchange={() => toggle(bot.id)}
        />
      </li>
    {/each}
  </ul>

  <label class="option">
    <span class="text">
      <span class="name">Bots may hand off without asking</span>
      <span class="role">
        {settings.autoHandoff
          ? "Bots pass work and questions to each other on their own."
          : "Each handoff or question between bots waits for your approval."}
      </span>
    </span>
    <input
      type="checkbox"
      class="switch"
      checked={settings.autoHandoff}
      onchange={(e) => rooms.save(chat.id, { autoHandoff: e.currentTarget.checked })}
    />
  </label>

  <p class="foot">Type <kbd>@</kbd> to address a bot. Otherwise the lead answers first. Up to 6 handoffs follow each message.</p>
</div>

<style>
  .room {
    display: flex;
    flex-direction: column;
  }

  .label {
    margin: 4px 8px 6px;
    font-size: 11.5px;
    color: var(--faint);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px;
    border-radius: 9px;
    font-size: 13px;
  }

  li:hover {
    background: var(--raised);
  }

  li:not(.member) :global(.avatar) {
    opacity: 0.55;
  }

  .who,
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .name {
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  li:not(.member) .name {
    color: var(--muted);
    font-weight: 500;
  }

  .role {
    font-size: 11.5px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .text .role {
    white-space: normal;
  }

  .lead {
    flex: none;
    height: 22px;
    padding: 0 8px;
    border-radius: 99px;
    font-size: 11px;
    font-weight: 600;
    color: var(--faint);
    border: 1px solid transparent;
  }

  li:hover .lead,
  .lead:focus-visible {
    color: var(--muted);
    border-color: var(--border-strong);
  }

  .lead.on,
  li:hover .lead.on {
    color: var(--accent);
    background: var(--accent-soft);
    border-color: transparent;
  }

  .option {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 6px;
    padding: 10px 8px 8px;
    border-top: 1px solid var(--border);
    font-size: 13px;
    cursor: pointer;
  }

  .foot {
    margin: 2px 8px 4px;
    font-size: 11.5px;
    line-height: 1.5;
    color: var(--faint);
  }

  kbd {
    padding: 0 4px;
    border-radius: 4px;
    border: 1px solid var(--border-strong);
    font-family: var(--mono);
    font-size: 10.5px;
    color: var(--soft);
  }
</style>
