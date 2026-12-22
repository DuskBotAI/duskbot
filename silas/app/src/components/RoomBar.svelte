<script lang="ts">
  import { rooms } from "../lib/rooms.svelte";
  import { app } from "../lib/state.svelte";
  import BotAvatar from "./BotAvatar.svelte";
  import Icon from "./Icon.svelte";

  let { chatId }: { chatId: string } = $props();

  const status = $derived(rooms.status[chatId]);
  const bot = $derived(app.bot(status?.botId));
  let stopping = $state(false);

  async function stop() {
    stopping = true;
    await rooms.stop(chatId);
    stopping = false;
  }
</script>

{#if status}
  <div class="bar" role="status">
    {#if bot}<BotAvatar index={app.avatars.get(bot.id) ?? 0} size={22} motion={app.chatMotion(chatId, bot.id)} ring={false} />{/if}
    <span class="who">{bot ? `${bot.name} is on it` : "The room is working"}</span>
    <span class="steps" aria-label="{status.handoffs} of {status.limit} handoffs used">
      {#each { length: status.limit } as _, i (i)}<i class:used={i < status.handoffs}></i>{/each}
      <span class="count">{status.handoffs} of {status.limit} handoffs</span>
    </span>
    <span class="grow"></span>
    <button class="btn small stop" onclick={stop} disabled={stopping}>
      <Icon name="stop" size={11} stroke={0} /> Stop room
    </button>
  </div>
{/if}

<style>
  .bar {
    display: flex;
    align-items: center;
    gap: 9px;
    height: 38px;
    padding: 0 6px 0 10px;
    margin: 0 10px 8px;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: var(--glass);
    font-size: 12.5px;
    color: var(--soft);
    animation: rise 0.22s var(--ease);
  }

  .who {
    font-weight: 600;
    color: var(--text);
    white-space: nowrap;
  }

  .steps {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: var(--muted);
  }

  .steps i {
    width: 6px;
    height: 6px;
    border-radius: 99px;
    background: var(--raised);
  }

  .steps i.used {
    background: var(--accent);
  }

  .count {
    margin-left: 6px;
    white-space: nowrap;
  }

  .grow {
    flex: 1;
  }

  .stop :global(svg) {
    fill: currentColor;
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }

  @media (max-width: 760px) {
    .count {
      display: none;
    }
  }
</style>
