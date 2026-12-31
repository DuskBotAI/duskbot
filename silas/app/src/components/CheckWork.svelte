<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { app } from "../lib/state.svelte";
  import type { Bot } from "../lib/types";

  let { bot }: { bot: Bot } = $props();
  let saving = $state(false);

  async function set(input: HTMLInputElement) {
    saving = true;
    try {
      app.upsertBot(await api.botUpdate({ botId: bot.id, skipsChecks: !input.checked }));
    } catch (error) {
      input.checked = !bot.skipsChecks;
      app.toast(errorText(error), "warn");
    } finally {
      saving = false;
    }
  }
</script>

<label class="toggle">
  <span>
    <strong>Check its work</strong>
    <small>
      After {bot.name} changes something, it looks at the result before it says the task is done. You see what it checked under
      its reply. Replies that change something take a little longer.
    </small>
  </span>
  <input type="checkbox" class="switch" checked={!bot.skipsChecks} disabled={saving} onchange={(e) => set(e.currentTarget)} />
</label>

<style>
  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    cursor: pointer;
  }

  .toggle span {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  strong {
    font-size: 13px;
    font-weight: 600;
  }

  small {
    font-size: 12px;
    color: var(--muted);
  }
</style>
