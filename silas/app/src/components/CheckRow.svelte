<script lang="ts">
  import type { Check, CheckResult } from "../lib/types";
  import Icon from "./Icon.svelte";

  let { check }: { check: Check } = $props();

  let open = $state(false);

  const RESULT: Record<CheckResult, string> = { passed: "Passed", failed: "Failed", cant_check: "Couldn’t check" };

  const total = $derived(check.items.length);
  const count = (result: CheckResult) => check.items.filter((item) => item.result === result).length;
  const things = (n: number) => `${n} ${n === 1 ? "thing" : "things"}`;
  const tone = $derived(count("failed") ? "bad" : total && count("passed") === total ? "good" : "unsure");
  const label = $derived.by(() => {
    if (!total) return check.looked ? "Looked at the result" : "Not checked";
    if (count("failed")) return `${count("failed")} of ${total} checks failed`;
    if (!count("passed")) return "Couldn’t be checked";
    return tone === "good" ? `Checked ${things(total)}` : `Checked ${count("passed")} of ${things(total)}`;
  });
</script>

<div class="work-check">
  <button class="line {tone}" aria-expanded={open} onclick={() => (open = !open)}>
    <Icon name={tone === "good" ? "check" : tone === "bad" ? "x" : "eye"} size={13} stroke={2.4} />
    <span>{label}</span>
    <span class="chev" class:turned={open}><Icon name="chevron-right" size={13} /></span>
  </button>
  {#if open}
    {#if total}
      <ul>
        {#each check.items as item, i (i)}
          <li>
            <span class="what"><strong>{item.what}</strong> <span class="result {item.result}">{RESULT[item.result]}</span></span>
            {#if item.proof}<span class="proof selectable">{item.proof}</span>{/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="note">{check.looked ? "The bot read the result again but didn’t list what it checked." : "The bot changed something and didn’t look at the result. Have a look yourself, or ask it to check."}</p>
    {/if}
  {/if}
</div>

<style>
  .work-check {
    margin-top: 8px;
  }

  .line {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 26px;
    padding: 0 8px;
    margin-left: -8px;
    border-radius: 8px;
    font-size: 12.5px;
    color: var(--muted);
  }

  .line:hover {
    background: var(--surface);
  }

  .good {
    color: var(--ok);
  }

  .bad {
    color: var(--danger);
  }

  .chev {
    display: grid;
    color: var(--faint);
    transition: transform 0.15s var(--ease);
  }

  .chev.turned {
    transform: rotate(90deg);
  }

  ul,
  .note {
    margin: 4px 0 0;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 10px;
    list-style: none;
    font-size: 12.5px;
    line-height: 1.45;
  }

  li {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .what {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }

  strong {
    font-weight: 600;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .result {
    flex: none;
    font-size: 11.5px;
    color: var(--muted);
  }

  .result.passed {
    color: var(--ok);
  }

  .result.failed {
    color: var(--danger);
  }

  .proof {
    color: var(--muted);
    overflow-wrap: anywhere;
  }
</style>
