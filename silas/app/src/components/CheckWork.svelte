<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { app } from "../lib/state.svelte";
  import type { Bot } from "../lib/types";
  import ToggleRow from "./ToggleRow.svelte";

  let { bot }: { bot: Bot } = $props();
  let saving = $state(false);

  async function set(next: boolean) {
    saving = true;
    try {
      app.upsertBot(await api.botUpdate({ botId: bot.id, skipsChecks: !next }));
    } catch (error) {
      app.toast(errorText(error), "warn");
    } finally {
      saving = false;
    }
  }
</script>

<ToggleRow title="Check its work" checked={!bot.skipsChecks} disabled={saving} onchange={set}>
  After it changes something, {bot.name} looks at the result before saying it’s done. Those replies take a little longer.
</ToggleRow>
