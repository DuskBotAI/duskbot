<script lang="ts">
  import { api, errorText } from "../../lib/api";
  import { routines } from "../../lib/routines.svelte";
  import { app } from "../../lib/state.svelte";
  import type { ApprovalRequest, SchedulePreview } from "../../lib/types";
  import Icon from "../Icon.svelte";
  import SchedulePreviewBox from "./SchedulePreviewBox.svelte";

  let { request }: { request: ApprovalRequest } = $props();

  const text = (key: string) => {
    const value = request.arguments[key];
    return typeof value === "string" ? value.trim() : "";
  };
  const name = $derived(text("name"));
  const prompt = $derived(text("prompt"));
  const words = $derived(text("schedule"));

  let preview = $state<SchedulePreview | null>(null);
  let busy = $state(false);
  let failure = $state("");

  $effect(() => {
    const said = words;
    if (!said) {
      preview = { schedule: null, summary: "", next: [], error: "No schedule given. Save it paused and set one in Routines." };
      return;
    }
    api
      .schedulePreview(said, null)
      .then((result) => (preview = result))
      .catch((error) => (preview = { schedule: null, summary: "", next: [], error: errorText(error) }));
  });

  const canEnable = $derived(!!preview && !preview.error && preview.next.length > 0);

  function done() {
    app.approvals[request.chatId] = (app.approvals[request.chatId] ?? []).filter((r) => r.requestId !== request.requestId);
  }

  async function save(enable: boolean) {
    busy = true;
    failure = "";
    try {
      await api.routineSaveApprove(request.requestId, request.callId, enable);
      done();
      void routines.load();
    } catch (error) {
      failure = errorText(error);
      busy = false;
    }
  }

  async function decline() {
    busy = true;
    await app.resolveApproval(request, false);
    busy = false;
  }
</script>

<section class="review" aria-label="Approve a routine">
  <header>
    <span class="badge"><Icon name="calendar" size={15} /></span>
    <div class="head">
      <span class="eyebrow">{app.bot(request.botId)?.name ?? "The bot"} wants to save a routine</span>
      <h3>{name || "Untitled routine"}</h3>
    </div>
  </header>
  {#if prompt}
    <p class="prompt selectable">{prompt}</p>
  {/if}
  {#if words}<p class="said">“{words}”</p>{/if}
  <SchedulePreviewBox {preview} pending={!preview} compact />
  {#if failure}<p class="note warn-text">{failure}</p>{/if}
  <footer>
    <code title="Tool name">save_routine</code>
    <span class="grow"></span>
    <button class="btn small ghost" disabled={busy} onclick={decline}>Decline</button>
    <button class="btn small" disabled={busy} onclick={() => save(false)}>Save paused</button>
    <button class="btn small primary" disabled={busy || !canEnable} onclick={() => save(true)}>
      <Icon name="check" size={13} stroke={2.6} /> Enable
    </button>
  </footer>
</section>

<style>
  .review {
    display: flex;
    flex-direction: column;
    gap: 12px;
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

  .head {
    flex: 1;
    min-width: 0;
  }

  .badge {
    display: grid;
    place-items: center;
    flex: none;
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  h3 {
    margin: 2px 0 0;
    font-size: 14.5px;
    font-weight: 650;
  }

  .eyebrow {
    letter-spacing: 0.08em;
  }

  .prompt {
    margin: 0;
    font-size: 13.5px;
    color: var(--soft);
    line-height: 1.55;
  }

  .said {
    margin: -4px 0 0;
    font-size: 12.5px;
    color: var(--muted);
    font-style: italic;
  }

  footer {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  code {
    font-family: var(--mono);
    font-size: 11.5px;
    color: var(--faint);
  }

  .grow {
    flex: 1;
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(6px) scale(0.99);
    }
  }
</style>
