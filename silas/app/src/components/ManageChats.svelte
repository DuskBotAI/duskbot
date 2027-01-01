<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { app } from "../lib/state.svelte";
  import type { Bot } from "../lib/types";
  import ToggleRow from "./ToggleRow.svelte";

  let { bot }: { bot: Bot } = $props();
  let saving = $state(false);

  async function set(workspaceActions: boolean) {
    saving = true;
    try {
      app.upsertBot(await api.botUpdate({ botId: bot.id, connection: { ...bot.connection, workspaceActions } }));
    } catch (error) {
      app.toast(errorText(error), "warn");
    } finally {
      saving = false;
    }
  }
</script>

<ToggleRow title="Manage chats and routines" checked={bot.connection.workspaceActions} disabled={saving} onchange={set}>
  Creates and renames chats, and saves routines for you.
</ToggleRow>
