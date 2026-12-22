<script lang="ts">
  import { app } from "../lib/state.svelte";
  import { statusWord } from "../lib/statusWords";
  import { toolCopy } from "../lib/tools";
  import BotAvatar from "./BotAvatar.svelte";

  let { chatId, botId }: { chatId: string; botId: string | null } = $props();

  let now = $state(Date.now());
  const startedAt = $derived(app.replies[chatId]?.startedAt ?? now);
  const seconds = $derived(Math.floor((now - startedAt) / 1000));
  const name = $derived(app.bot(botId)?.name ?? "The bot");
  const tool = $derived((app.tools[chatId] ?? []).filter((row) => row.phase === "started").at(-1));
  const step = $derived(tool ? toolCopy(tool.name, tool.arguments).running : `${name} is thinking`);
  const word = $derived(statusWord(startedAt, now));

  $effect(() => {
    const timer = setInterval(() => (now = Date.now()), 400);
    return () => clearInterval(timer);
  });
</script>

<div class="typing">
  <span class="sr-only" role="status">{tool ? `${name}: ${step}` : step}</span>
  <BotAvatar index={app.avatars.get(botId ?? "") ?? 0} size={46} motion={tool ? "working" : "thinking"} />
  <span class="lines" aria-hidden="true">
    {#key word}<span class="word">{word}…</span>{/key}
    <span class="step">{step}{#if seconds >= 5}<span class="time">{seconds}s</span>{/if}</span>
  </span>
</div>

<style>
  .typing {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-left: -5px;
    animation: arrive 0.38s var(--ease);
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .lines {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .word {
    align-self: flex-start;
    font-family: var(--serif);
    font-size: 17px;
    line-height: 1.35;
    color: transparent;
    background: linear-gradient(100deg, var(--muted) 35%, var(--text) 50%, var(--muted) 65%) 0 0 / 250% 100%;
    background-clip: text;
    animation:
      swap 0.4s var(--ease),
      gleam 2.4s linear infinite;
  }

  .step {
    font-size: 12px;
    color: var(--faint);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .time {
    margin-left: 8px;
    font-variant-numeric: tabular-nums;
  }

  @keyframes swap {
    from {
      opacity: 0;
      transform: translateY(7px);
    }
  }

  @keyframes gleam {
    from {
      background-position: 110% 0;
    }
    to {
      background-position: -60% 0;
    }
  }

  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(6px) scale(0.92);
    }
  }
</style>
