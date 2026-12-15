<script lang="ts">
  import { untrack } from "svelte";
  import { api, errorText } from "../../lib/api";
  import { commandLine } from "../../lib/connectors";
  import { openExternal, pickFolder } from "../../lib/links";
  import type { CatalogEntry, ConnectorTest, ConnectorView } from "../../lib/types";
  import Icon from "../Icon.svelte";
  import Modal from "../Modal.svelte";
  import BotAccess from "./BotAccess.svelte";
  import ConnectorLogo from "./ConnectorLogo.svelte";

  let {
    entry,
    onClose,
    onSaved,
  }: { entry: CatalogEntry; onClose: () => void; onSaved: (view: ConnectorView, test: ConnectorTest | null) => void } = $props();

  const preset = untrack(() => entry);
  let values = $state<Record<string, string>>(Object.fromEntries(preset.keys.map((key) => [key.name, ""])));
  let botIds = $state<string[]>([]);
  let busy = $state(false);
  let failure = $state("");

  const secrets = preset.keys.some((key) => key.secret);

  async function choose(name: string) {
    const folder = await pickFolder(`Folder for ${preset.name}`);
    if (folder) values[name] = folder;
  }

  const missing = $derived(preset.keys.filter((key) => !values[key.name]?.trim()));

  async function save(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    failure = "";
    try {
      const view = await api.connectorSave({
        id: "",
        kind: "mcp",
        name: preset.name,
        enabled: true,
        botIds,
        toolOverrides: {},
        preset: preset.id,
        transport: null,
        secrets: Object.fromEntries(Object.entries(values).map(([name, value]) => [name, value.trim()])),
      });
      let test: ConnectorTest | null;
      try {
        test = await api.connectorTest(view.id);
      } catch (error) {
        test = { ok: false, message: errorText(error), tools: 0 };
      }
      onSaved(view, test);
    } catch (error) {
      failure = errorText(error);
      busy = false;
    }
  }
</script>

<Modal title="Connect {preset.name}" {onClose} width={520}>
  <form class="form" onsubmit={save}>
    <div class="intro">
      <ConnectorLogo name={preset.name} preset={preset.id} size={44} />
      <div>
        <p>{preset.description}</p>
        <code>{commandLine(preset.transport)}</code>
      </div>
    </div>

    {#each preset.keys as key (key.name)}
      <div class="field">
        <span>{key.label}</span>
        <div class="value">
          <input
            class="input mono"
            type={key.secret ? "password" : "text"}
            bind:value={values[key.name]}
            autocomplete="off"
            spellcheck="false"
            aria-label={key.label}
          />
          {#if !key.secret}
            <button type="button" class="btn small" onclick={() => choose(key.name)}><Icon name="folder" size={13} /> Choose</button>
          {:else if key.helpUrl}
            <button type="button" class="btn small ghost" onclick={() => openExternal(key.helpUrl)}><Icon name="external" size={13} /> Get one</button>
          {/if}
        </div>
      </div>
    {/each}
    {#if secrets}
      <p class="note lock"><Icon name="lock" size={11} /> Keys go to your system keychain and are never shown again.</p>
    {:else if preset.keys.length === 0}
      <p class="note">No keys needed.</p>
    {/if}
    {#if preset.requires}
      <p class="note">Needs {preset.requires} on this computer.</p>
    {/if}

    <div class="field">
      <span>Bots that may use it</span>
      <BotAccess {botIds} onChange={(ids) => (botIds = ids)} emptyMeans="all" />
    </div>

    {#if failure}<p class="note warn-text">{failure}</p>{/if}
    <div class="actions">
      <button type="button" class="btn ghost" onclick={onClose}>Cancel</button>
      <button type="submit" class="btn primary" disabled={busy || missing.length > 0}>{busy ? "Connecting…" : "Connect"}</button>
    </div>
  </form>
</Modal>

<style>
  .form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .intro {
    display: flex;
    gap: 14px;
    align-items: flex-start;
  }

  .intro p {
    margin: 0 0 6px;
    font-size: 13.5px;
    color: var(--soft);
  }

  code {
    display: inline-block;
    padding: 3px 8px;
    border-radius: 7px;
    background: var(--bg);
    border: 1px solid var(--border);
    font-family: var(--mono);
    font-size: 11.5px;
    color: var(--muted);
    word-break: break-all;
  }

  .mono {
    font-family: var(--mono);
    font-size: 12.5px;
  }

  .value {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .lock {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
