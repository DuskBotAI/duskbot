<script lang="ts">
  import { app } from "../lib/state.svelte";
  import type { Bot, ProposedAction } from "../lib/types";
  import Icon, { type IconName } from "./Icon.svelte";

  let { chatId, action, bot }: { chatId: string; action: ProposedAction; bot: Bot | null } = $props();

  let busy = $state(false);

  const icon: Record<ProposedAction["kind"], IconName> = {
    create_chat: "chat",
    rename_chat: "edit",
    save_routine: "calendar",
    use_connector: "link",
  };
  const allowed = $derived(
    action.kind === "use_connector" || (!!bot && bot.connection.provider !== "ollama" && bot.connection.workspaceActions),
  );

  async function decide(approve: boolean) {
    busy = true;
    await app.resolveAction(chatId, action, approve);
    busy = false;
  }
</script>

<section class="review" aria-label="Review app action">
  <header>
    <span class="badge"><Icon name={icon[action.kind]} size={15} /></span>
    <div>
      <span class="eyebrow">Needs your approval</span>
      <h3>{action.label}</h3>
    </div>
  </header>
  <dl>
    {#if action.title}<div><dt>Title</dt><dd class="selectable">{action.title}</dd></div>{/if}
    {#if action.name}<div><dt>Routine</dt><dd class="selectable">{action.name}</dd></div>{/if}
    {#if action.schedule}<div><dt>Schedule</dt><dd class="selectable">{action.schedule}</dd></div>{/if}
    {#if action.prompt}<div><dt>Prompt</dt><dd class="selectable prompt">{action.prompt}</dd></div>{/if}
  </dl>
  {#if !allowed}
    <p class="note">App actions are turned off for this bot. Turn them on in its model settings to approve.</p>
  {:else if action.kind === "use_connector"}
    <p class="note">This runs on this computer. Results appear in this chat.</p>
  {:else if action.kind === "save_routine"}
    <p class="note">The routine is saved paused. Nothing runs until you turn it on.</p>
  {/if}
  <footer>
    <button class="btn small ghost" disabled={busy} onclick={() => decide(false)}>Decline</button>
    <button class="btn small primary" disabled={busy || !allowed} onclick={() => decide(true)}>
      <Icon name="check" size={13} stroke={2.6} /> Approve
    </button>
  </footer>
</section>

<style>
  .review {
    margin-left: 42px;
    padding: 14px 16px;
    border-radius: 16px;
    border: 1px solid rgba(91, 228, 155, 0.28);
    background: linear-gradient(180deg, rgba(91, 228, 155, 0.06), rgba(91, 228, 155, 0.015)), var(--surface);
    animation: pop 0.3s var(--ease);
  }

  header {
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .badge {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  h3 {
    margin: 1px 0 0;
    font-size: 14.5px;
  }

  .eyebrow {
    font-size: 10px;
  }

  dl {
    margin: 12px 0 0;
    display: grid;
    gap: 8px;
  }

  dl div {
    display: grid;
    grid-template-columns: 76px 1fr;
    gap: 10px;
    font-size: 13px;
  }

  dt {
    color: var(--muted);
  }

  dd {
    margin: 0;
  }

  .prompt {
    white-space: pre-wrap;
    max-height: 140px;
    overflow-y: auto;
  }

  .note {
    margin-top: 10px;
  }

  footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 12px;
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.98);
    }
  }
</style>
