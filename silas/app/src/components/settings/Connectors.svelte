<script lang="ts">
  import { onMount } from "svelte";
  import { api, errorText } from "../../lib/api";
  import { draftOf } from "../../lib/connectors";
  import { SITE_BROWSERS } from "../../lib/tools";
  import type { SiteBrowser } from "../../lib/types";
  import { app } from "../../lib/state.svelte";
  import type { CatalogEntry, ConnectorTest, ConnectorView } from "../../lib/types";
  import BotAvatar from "../BotAvatar.svelte";
  import Icon from "../Icon.svelte";
  import CatalogDialog from "./CatalogDialog.svelte";
  import ConnectorDetail from "./ConnectorDetail.svelte";
  import ConnectorLogo from "./ConnectorLogo.svelte";
  import McpDialog from "./McpDialog.svelte";
  import StatusDot from "./StatusDot.svelte";
  import Skeleton from "../Skeleton.svelte";

  let connectors = $state<ConnectorView[]>([]);
  let catalog = $state<CatalogEntry[]>([]);
  let selectedId = $state<string | null>(null);
  let firstTest = $state<ConnectorTest | null>(null);
  let adding = $state(false);
  let setup = $state<CatalogEntry | null>(null);
  let failure = $state("");
  let loaded = $state(false);

  onMount(async () => {
    try {
      [connectors, catalog] = await Promise.all([api.connectorsList(), api.catalogList()]);
    } catch (error) {
      failure = errorText(error);
    }
    loaded = true;
  });

  const selected = $derived(connectors.find((c) => c.id === selectedId) ?? null);
  const added = $derived(new Set(connectors.map((c) => c.preset).filter(Boolean)));
  const botsById = $derived(new Map(app.workspace.bots.map((b) => [b.id, b])));

  function replace(view: ConnectorView) {
    const at = connectors.findIndex((c) => c.id === view.id);
    if (at >= 0) connectors[at] = view;
    else connectors.push(view);
  }

  function open(view: ConnectorView, test: ConnectorTest | null = null) {
    replace(view);
    adding = false;
    setup = null;
    firstTest = test;
    selectedId = view.id;
  }

  async function toggle(view: ConnectorView, enabled: boolean) {
    try {
      replace(await api.connectorSave(draftOf(view, { enabled })));
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  function access(view: ConnectorView): string {
    if (view.botIds.length === 0) return "All bots";
    if (view.botIds.length === 1) return botsById.get(view.botIds[0])?.name ?? "1 bot";
    return `${view.botIds.length} bots`;
  }
</script>

{#if selected}
  {#key selected.id}
    <ConnectorDetail
      connector={selected}
      test={firstTest}
      onBack={() => (selectedId = null)}
      onChange={replace}
      onDeleted={(id) => {
        connectors = connectors.filter((c) => c.id !== id);
        selectedId = null;
      }}
    />
  {/key}
{:else}
  <div class="title">
    <div>
      <h2>Connectors</h2>
      <p class="lede">Plug apps into your bots as tools: built-in ones, a catalog of popular services, or any MCP server.</p>
    </div>
    <button class="btn primary" onclick={() => (adding = true)}><Icon name="plus" size={14} /> Add MCP server</button>
  </div>

  {#if failure}<p class="note warn-text">{failure}</p>{/if}

  <section class="panel list">
    {#if !loaded}<Skeleton rows={3} avatar label="Loading connectors" />{/if}
    {#each connectors as view (view.id)}
      <div class="item" class:off={!view.enabled}>
        <button class="open" onclick={() => open(view)} aria-label="Open {view.name}">
          <ConnectorLogo name={view.name} preset={view.preset} />
          <span class="text">
            <span class="name">
              <strong>{view.name}</strong>
              {#if view.kind === "mcp"}<span class="badge">MCP</span>{/if}
            </span>
            <span class="status"><StatusDot state={view.enabled ? view.status.state : "off"} />{view.enabled ? view.status.message || "Not tested yet" : "Turned off"}</span>
          </span>
        </button>
        <span class="meta">
          {#if view.toolCount !== null}<span><Icon name="cpu" size={13} /> {view.toolCount === 1 ? "1 tool" : `${view.toolCount} tools`}</span>{/if}
          <span class="who">
            {#if view.botIds.length > 0}
              <span class="stack">
                {#each view.botIds.slice(0, 3) as id (id)}
                  <BotAvatar index={app.avatars.get(id) ?? 0} size={18} motion="still" ring={false} />
                {/each}
              </span>
            {:else}
              <Icon name="users" size={13} />
            {/if}
            {access(view)}
          </span>
        </span>
        <input type="checkbox" class="switch" checked={view.enabled} onchange={(e) => toggle(view, e.currentTarget.checked)} aria-label="Turn {view.name} on" />
        <button class="icon-btn" onclick={() => open(view)} aria-label="Settings for {view.name}"><Icon name="chevron-right" size={16} /></button>
      </div>
    {/each}
  </section>

  <div class="section-head">
    <h3>Add from the catalog</h3>
    <span class="note">One click, then paste a key if the service needs one.</span>
  </div>
  <div class="catalog">
    {#each catalog as entry (entry.id)}
      {@const already = added.has(entry.id)}
      <article class="card">
        <div class="card-top">
          <ConnectorLogo name={entry.name} preset={entry.id} size={34} />
          <strong>{entry.name}</strong>
          {#if already}<span class="badge done"><Icon name="check" size={11} stroke={2.6} /> Added</span>{/if}
        </div>
        <p>{entry.description}</p>
        <div class="card-foot">
          <span class="needs">
            {#if entry.keys.length === 0}No key needed{:else}<Icon name="key" size={12} /> {entry.keys.length === 1 ? entry.keys[0].label : `${entry.keys.length} keys`}{/if}
          </span>
          <button class="btn small" onclick={() => (setup = entry)}>{already ? "Add another" : "Set up"}</button>
        </div>
      </article>
    {/each}
  </div>

  <section class="panel">
    <div class="head">
      <ConnectorLogo name="Application browser" preset="fetch" />
      <div>
        <h3>Application browser</h3>
        <p class="note">Job applications open in the bot’s browser pane beside the chat, where you can watch and take over.</p>
      </div>
    </div>
    <label class="toggle">
      <span>
        <strong>Use external Chrome for applications</strong>
        <small>Opens Chrome or Edge with the app’s own profile instead, signs in from the Vault and fills your name and email.</small>
      </span>
      <input type="checkbox" class="switch" checked={app.workspace.externalBrowser} onchange={(e) => app.setExternalBrowser(e.currentTarget.checked)} />
    </label>
    <label class="toggle">
      <span>
        <strong>Open LinkedIn and SEEK in</strong>
        <small>For bots on a Claude or ChatGPT plan, which can’t drive a browser. Other bots search LinkedIn and SEEK themselves in Silas’s browser beside the chat, which keeps your sign-ins for every bot.</small>
      </span>
      <select class="input site-browser" value={app.workspace.siteBrowser} onchange={(e) => app.setSiteBrowser(e.currentTarget.value as SiteBrowser)}>
        {#each SITE_BROWSERS as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
    </label>
  </section>
{/if}

{#if adding}
  <McpDialog onClose={() => (adding = false)} onSaved={open} />
{/if}
{#if setup}
  <CatalogDialog entry={setup} onClose={() => (setup = null)} onSaved={open} />
{/if}

<style>
  .title {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }

  .title h2 {
    margin-bottom: 6px;
  }

  .list {
    gap: 2px;
    padding: 8px;
  }

  .item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 6px 8px 8px;
    border-radius: 12px;
  }

  .item:hover {
    background: var(--surface-2);
  }

  .item.off .open {
    opacity: 0.6;
  }

  .open {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: left;
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .name {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .name strong {
    font-size: 14px;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 18px;
    padding: 0 6px;
    border-radius: 5px;
    background: var(--raised);
    font-size: 10.5px;
    font-weight: 650;
    letter-spacing: 0.04em;
    color: var(--muted);
  }

  .badge.done {
    margin-left: auto;
    background: var(--accent-soft);
    color: var(--accent);
    letter-spacing: 0;
  }

  .status {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12.5px;
    color: var(--muted);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .meta {
    display: flex;
    align-items: center;
    gap: 16px;
    flex: none;
    font-size: 12px;
    color: var(--muted);
  }

  .meta > span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .who {
    width: 104px;
  }

  .stack {
    display: flex;
  }

  .stack :global(.avatar + .avatar) {
    margin-left: -6px;
  }

  .section-head {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin: 6px 0 -6px;
  }

  .section-head h3 {
    margin: 0;
    font-size: 15px;
  }

  .catalog {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 14px;
  }

  .card-top {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .card-top strong {
    font-size: 13.5px;
  }

  .card p {
    flex: 1;
    margin: 0;
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--muted);
  }

  .card-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .needs {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    font-size: 11.5px;
    color: var(--faint);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .head {
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }

  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    cursor: pointer;
  }

  .toggle span {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .toggle small {
    font-size: 12.5px;
    color: var(--muted);
  }

  @media (max-width: 1000px) {
    .catalog {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .meta > span:first-child {
      display: none;
    }
  }
  .site-browser {
    width: auto;
    min-width: 220px;
  }

  @media (max-width: 719px) {
    .head {
      flex-wrap: wrap;
    }

    .catalog {
      grid-template-columns: minmax(0, 1fr);
    }

    .meta {
      display: none;
    }
  }
</style>
