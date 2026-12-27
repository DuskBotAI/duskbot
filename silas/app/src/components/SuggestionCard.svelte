<script lang="ts">
  import { checkIns } from "../lib/checkIns.svelte";
  import type { Suggestion } from "../lib/types";
  import Icon from "./Icon.svelte";

  let { chatId, suggestion }: { chatId: string; suggestion: Suggestion } = $props();

  let busy = $state(false);

  async function answer(accept: boolean) {
    busy = true;
    await checkIns.answer(chatId, suggestion, accept);
    busy = false;
  }
</script>

<section class="suggestion" aria-label="Suggestion: {suggestion.title}">
  <header>
    <span class="badge"><Icon name={suggestion.kind === "routine" ? "calendar" : "spark"} size={15} /></span>
    <div>
      <span class="eyebrow">{suggestion.kind === "routine" ? "Suggested routine" : "Suggestion"}</span>
      <h3>{suggestion.title}</h3>
    </div>
  </header>
  <p>{suggestion.why}</p>
  <div class="will">
    {#if suggestion.kind === "routine"}
      <span class="eyebrow">What it does each time</span>
      <p class="selectable">{suggestion.prompt}</p>
      <p class="when"><Icon name="clock" size={13} /> {suggestion.when ?? suggestion.schedule}</p>
    {:else}
      <span class="eyebrow">Sent as your message</span>
      <p class="selectable">{suggestion.request}</p>
    {/if}
  </div>
  <footer>
    <button class="btn small ghost" disabled={busy} onclick={() => answer(false)}>Dismiss</button>
    <button class="btn small primary" disabled={busy} onclick={() => answer(true)}>
      <Icon name="check" size={13} stroke={2.6} />
      {suggestion.kind === "routine" ? "Add" : "Do it"}
    </button>
  </footer>
</section>

<style>
  .suggestion {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-left: 50px;
    padding: 14px 16px;
    border-radius: 16px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
  }

  header {
    display: flex;
    gap: 12px;
    align-items: center;
  }

  header div {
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
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  p {
    margin: 0;
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--soft);
    overflow-wrap: anywhere;
  }

  .will {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 10px 12px;
    border-radius: var(--r-md);
    background: var(--surface-2);
  }

  .will p {
    font-size: 13px;
    white-space: pre-line;
  }

  .when {
    display: flex;
    align-items: center;
    gap: 7px;
    font-weight: 600;
  }

  footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }

  @media (max-width: 719px) {
    .suggestion {
      margin-left: 0;
    }
  }
</style>
