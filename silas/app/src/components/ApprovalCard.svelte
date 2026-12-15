<script lang="ts">
  import { argumentFields, toolCopy } from "../lib/tools";
  import type { Risk } from "../lib/types";
  import Icon from "./Icon.svelte";

  let {
    tool,
    args,
    risk,
    botName,
    title,
    note,
    blocked = null,
    choice = null,
    onDecide,
  }: {
    tool: string;
    args: Record<string, unknown>;
    risk: Risk | null;
    botName: string | null;
    /** Replaces the summary written from the tool and its arguments. */
    title?: string;
    note?: string;
    /** Why Approve is unavailable. */
    blocked?: string | null;
    /** A pick shown above the buttons; its value goes to onDecide. */
    choice?: { label: string; options: { value: string; label: string }[]; value: string } | null;
    onDecide: (approve: boolean, choice?: string) => Promise<void>;
  } = $props();

  let picked = $derived(choice?.value ?? "");

  let busy = $state(false);

  const copy = $derived(toolCopy(tool, args));
  const fields = $derived(argumentFields(args));

  async function decide(approve: boolean) {
    busy = true;
    try {
      await onDecide(approve, choice ? picked : undefined);
    } finally {
      busy = false;
    }
  }
</script>

<section class="review" class:risky={risk === "risky"} aria-label="Approve a step">
  <header>
    <span class="badge"><Icon name={copy.icon} size={15} /></span>
    <div class="head">
      <span class="eyebrow">{botName ? `${botName} needs your approval` : "Needs your approval"}</span>
      <h3>{title ?? copy.ask}</h3>
    </div>
    {#if risk}
      <span class="risk" title={risk === "risky" ? "This step changes something" : "This step only reads"}>
        {risk === "risky" ? "Makes a change" : "Read only"}
      </span>
    {/if}
  </header>
  {#if fields.length}
    <dl>
      {#each fields as field (field.label)}
        <div>
          <dt>{field.label}</dt>
          <dd class="selectable" class:long={field.long}>{field.value}</dd>
        </div>
      {/each}
    </dl>
  {/if}
  {#if blocked}
    <p class="note warn-text">{blocked}</p>
  {:else if note ?? copy.note}
    <p class="note">{note ?? copy.note}</p>
  {/if}
  {#if choice}
    <label class="choice">
      <span>{choice.label}</span>
      <select class="input" bind:value={picked} disabled={busy}>
        {#each choice.options as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
    </label>
  {/if}
  <footer>
    {#if tool !== "use_connector"}<code title="Tool name">{tool}</code>{/if}
    <span class="grow"></span>
    <button class="btn small ghost" disabled={busy} onclick={() => decide(false)}>Decline</button>
    <button class="btn small primary" disabled={busy || !!blocked} onclick={() => decide(true)}>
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

  .review.risky {
    border-color: rgba(243, 187, 121, 0.32);
    background: linear-gradient(180deg, rgba(243, 187, 121, 0.07), rgba(243, 187, 121, 0.015)), var(--surface);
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

  .risky .badge {
    background: var(--warn-soft);
    color: var(--warn);
  }

  h3 {
    margin: 1px 0 0;
    font-size: 14.5px;
    overflow-wrap: anywhere;
  }

  .eyebrow {
    font-size: 10px;
  }

  .risk {
    flex: none;
    align-self: flex-start;
    font-size: 11px;
    font-weight: 650;
    padding: 2px 9px;
    border-radius: 99px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .risky .risk {
    background: var(--warn-soft);
    color: var(--warn);
  }

  dl {
    margin: 12px 0 0;
    display: grid;
    gap: 8px;
  }

  dl div {
    display: grid;
    grid-template-columns: 76px minmax(0, 1fr);
    gap: 10px;
    font-size: 13px;
  }

  dt {
    color: var(--muted);
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }

  dd.long {
    white-space: pre-wrap;
    max-height: 140px;
    overflow-y: auto;
    padding: 6px 9px;
    border-radius: 9px;
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .note {
    margin-top: 10px;
  }

  footer {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
  }

  code {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--faint);
  }

  .grow {
    flex: 1;
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.98);
    }
  }
  .choice {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 10px;
    font-size: 13px;
  }
  .choice select {
    flex: 1;
    max-width: 280px;
  }
</style>
