<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { app } from "../lib/state.svelte";
  import { ruleText } from "../lib/tools";
  import type { Bot } from "../lib/types";
  import Icon from "./Icon.svelte";

  let { bot }: { bot: Bot } = $props();

  const rules = $derived(app.rules[bot.id] ?? []);

  $effect(() => {
    void app.loadRules(bot.id);
  });

  async function remove(id: number) {
    try {
      await api.ruleRemove(id);
      await app.loadRules(bot.id);
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }
</script>

{#if rules.length}
  <h4>Always allowed</h4>
  <ul>
    {#each rules as rule (rule.id)}
      <li>
        <span class="selectable">{ruleText(rule)}</span>
        <button class="icon-btn" title="Ask again" aria-label="Ask again before: {ruleText(rule)}" onclick={() => remove(rule.id)}><Icon name="x" size={13} /></button>
      </li>
    {/each}
  </ul>
  <p class="note">Runs started by an email or webhook still ask.</p>
{/if}

<style>
  h4 {
    margin: 6px 0 0;
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 4px 4px 12px;
    border: 1px solid var(--border);
    border-radius: 10px;
    font-size: 12.5px;
  }

  li span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
