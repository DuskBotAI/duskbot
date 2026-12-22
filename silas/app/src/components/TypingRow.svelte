<script lang="ts">
  import { app } from "../lib/state.svelte";
  import BotAvatar from "./BotAvatar.svelte";

  let { chatId, botId }: { chatId: string; botId: string | null } = $props();
  const name = $derived(app.bot(botId)?.name ?? "The bot");
  const working = $derived(app.chatMotion(chatId) === "working");
  const doing = $derived(working ? "working" : "thinking");
</script>

<div class="typing" role="status" aria-label="{name} is {doing}">
  <BotAvatar index={app.avatars.get(botId ?? "") ?? 0} size={46} motion={doing} />
  <span class="bubble">
    <i></i><i></i><i></i>
  </span>
  <span class="label">{name} is {doing}…</span>
</div>

<style>
  .typing {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-left: -2px;
    animation: arrive 0.38s var(--ease);
  }

  .bubble {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 32px;
    padding: 0 14px;
    border-radius: 16px 16px 16px 6px;
    background: var(--surface-2);
    border: 1px solid var(--border);
  }

  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--muted);
    animation: dot 1.2s ease-in-out infinite;
  }

  i:nth-child(2) {
    animation-delay: 0.16s;
  }

  i:nth-child(3) {
    animation-delay: 0.32s;
  }

  .label {
    font-size: 12px;
    color: var(--faint);
  }

  @keyframes dot {
    0%,
    60%,
    100% {
      transform: translateY(0);
      opacity: 0.45;
    }
    25% {
      transform: translateY(-4px);
      opacity: 1;
    }
  }

  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(6px) scale(0.92);
    }
  }
</style>
