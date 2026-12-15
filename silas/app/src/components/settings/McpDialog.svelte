<script lang="ts">
  import { untrack } from "svelte";
  import { api, errorText } from "../../lib/api";
  import { commandLine, draftOf, splitCommand, transportKeys } from "../../lib/connectors";
  import type { ConnectorTest, ConnectorView, McpTransport } from "../../lib/types";
  import Icon from "../Icon.svelte";
  import Modal from "../Modal.svelte";
  import BotAccess from "./BotAccess.svelte";

  let {
    existing = null,
    onClose,
    onSaved,
  }: { existing?: ConnectorView | null; onClose: () => void; onSaved: (view: ConnectorView, test: ConnectorTest | null) => void } = $props();

  interface KeyRow {
    name: string;
    value: string;
    saved: boolean;
  }

  const start = untrack(() => existing);
  const startTransport = start?.transport ?? null;
  let name = $state(start?.name ?? "");
  let type = $state<"stdio" | "http">(startTransport?.type ?? "stdio");
  let command = $state(startTransport?.type === "stdio" ? commandLine(startTransport) : "");
  let url = $state(startTransport?.type === "http" ? startTransport.url : "");
  let botIds = $state(start?.botIds ?? []);
  const savedKeys = transportKeys(startTransport).map((key) => ({ name: key, value: "", saved: start?.savedKeys.includes(key) ?? false }));
  let envRows = $state<KeyRow[]>(startTransport?.type === "stdio" ? savedKeys : []);
  let headerRows = $state<KeyRow[]>(startTransport?.type === "http" ? savedKeys : [{ name: "Authorization", value: "", saved: false }]);
  let busy = $state(false);
  let failure = $state("");

  const rows = $derived(type === "stdio" ? envRows : headerRows);
  const KEY_NAME = /^[A-Za-z_][A-Za-z0-9_-]*$/;
  const problem = $derived.by(() => {
    if (!name.trim()) return "Give it a name.";
    if (type === "stdio" && !command.trim()) return "Type the command that starts the server.";
    if (type === "http" && !/^https?:\/\/\S+$/i.test(url.trim())) return "Type the server’s http or https address.";
    const named = rows.filter((row) => row.name.trim() || row.value);
    if (named.some((row) => !KEY_NAME.test(row.name.trim()))) return "Key names use letters, digits, - and _.";
    return "";
  });

  function addRow() {
    const row = { name: "", value: "", saved: false };
    if (type === "stdio") envRows.push(row);
    else headerRows.push(row);
  }

  function removeRow(index: number) {
    if (type === "stdio") envRows.splice(index, 1);
    else headerRows.splice(index, 1);
  }

  function transport(): McpTransport {
    const keys = rows.map((row) => row.name.trim()).filter(Boolean);
    if (type === "http") return { type, url: url.trim(), headerKeys: keys };
    const [program = "", ...args] = splitCommand(command.trim());
    return { type, command: program, args, envKeys: keys };
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (problem) return;
    busy = true;
    failure = "";
    const secrets = Object.fromEntries(rows.filter((row) => row.name.trim() && row.value).map((row) => [row.name.trim(), row.value]));
    const base = {
      id: "",
      kind: "mcp" as const,
      name: name.trim(),
      enabled: true,
      botIds,
      toolOverrides: {},
      preset: "",
      transport: transport(),
      secrets,
    };
    try {
      const view = await api.connectorSave(start ? draftOf(start, { name: base.name, botIds, transport: base.transport, secrets }) : base);
      let test: ConnectorTest | null = null;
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

<Modal title={start ? `Edit ${start.name}` : "Add an MCP server"} {onClose} width={560}>
  <form class="form" onsubmit={save}>
    {#if !start}
      <p class="note">Any Model Context Protocol server becomes tools for your bots. Start it from a command on this computer, or reach it at a URL.</p>
    {/if}
    <label class="field"><span>Name</span><input class="input" bind:value={name} placeholder="Home Assistant" /></label>

    <div class="seg" role="tablist" aria-label="How to reach the server">
      <button type="button" role="tab" aria-selected={type === "stdio"} class:on={type === "stdio"} onclick={() => (type = "stdio")}>
        <Icon name="terminal" size={14} /> Command
      </button>
      <button type="button" role="tab" aria-selected={type === "http"} class:on={type === "http"} onclick={() => (type = "http")}>
        <Icon name="globe" size={14} /> URL
      </button>
    </div>

    {#if type === "stdio"}
      <label class="field">
        <span>Command</span>
        <input class="input mono" bind:value={command} placeholder="npx -y @modelcontextprotocol/server-everything" spellcheck="false" />
        <small class="note">Runs on this computer without your other API keys in its environment.</small>
      </label>
    {:else}
      <label class="field">
        <span>Server URL</span>
        <input class="input mono" bind:value={url} placeholder="https://example.com/mcp" spellcheck="false" />
      </label>
    {/if}

    <div class="field">
      <span>{type === "stdio" ? "Environment keys" : "Headers"}</span>
      {#each rows as row, index (index)}
        <div class="key-row">
          <input class="input mono" bind:value={row.name} placeholder={type === "stdio" ? "API_TOKEN" : "Authorization"} spellcheck="false" aria-label="Key name" />
          <input
            class="input mono"
            type="password"
            bind:value={row.value}
            placeholder={row.saved ? "Saved · type to replace" : type === "http" ? "Bearer …" : "Value"}
            autocomplete="off"
            aria-label="Key value"
          />
          <button type="button" class="icon-btn" aria-label="Remove key" title="Remove" onclick={() => removeRow(index)}><Icon name="x" size={14} /></button>
        </div>
      {/each}
      <div class="row">
        <button type="button" class="btn small ghost" onclick={addRow}><Icon name="plus" size={13} /> Add {type === "stdio" ? "a key" : "a header"}</button>
        <span class="note"><Icon name="lock" size={11} /> Values go to your system keychain and are never shown again.</span>
      </div>
    </div>

    {#if !start}
      <div class="field">
        <span>Bots that may use it</span>
        <BotAccess {botIds} onChange={(ids) => (botIds = ids)} emptyMeans="all" />
      </div>
    {/if}

    {#if failure}<p class="note warn-text">{failure}</p>{/if}
    <div class="actions">
      {#if problem && (name || command || url)}<span class="note hint">{problem}</span>{/if}
      <span class="grow"></span>
      <button type="button" class="btn ghost" onclick={onClose}>Cancel</button>
      <button type="submit" class="btn primary" disabled={busy || problem !== ""}>{busy ? "Connecting…" : start ? "Save and test" : "Add and test"}</button>
    </div>
  </form>
</Modal>

<style>
  .form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .mono {
    font-family: var(--mono);
    font-size: 12.5px;
  }

  .seg {
    display: inline-flex;
    align-self: flex-start;
    gap: 2px;
    padding: 3px;
    border-radius: 11px;
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .seg button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 12px;
    border-radius: 8px;
    font-size: 12.5px;
    color: var(--muted);
  }

  .seg button.on {
    background: var(--surface-2);
    color: var(--text);
    box-shadow: inset 0 0 0 1px var(--border-strong);
  }

  .key-row {
    display: grid;
    grid-template-columns: 0.9fr 1.3fr 32px;
    gap: 6px;
    align-items: center;
  }

  .key-row .input {
    height: 36px;
  }

  .row .note {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .grow {
    flex: 1;
  }

  .hint {
    color: var(--faint);
  }
</style>
