<script lang="ts">
  import { onDestroy } from "svelte";
  import { api, errorText } from "../lib/api";
  import { LM_STUDIO_URL, localModelTags, localModelWarnings, modelLabel, PROVIDERS, providerKind, providerLabel } from "../lib/format";
  import { app } from "../lib/state.svelte";
  import type { Bot, Connection, LocalModel } from "../lib/types";
  import Icon from "./Icon.svelte";

  let { bot }: { bot: Bot } = $props();

  // svelte-ignore state_referenced_locally
  let edit = $state<Connection>({ ...bot.connection });
  let touched = $state(false);
  let models = $state<string[]>([]);
  let lmModels = $state<LocalModel[]>([]);
  let modelsError = $state<string | null>(null);
  let loadingModels = $state(false);
  let error = $state<string | null>(null);
  let saving = $state(false);

  $effect(() => {
    if (edit.provider === "lm_studio") void loadLmStudio(false);
    else if (edit.provider === "ollama" || edit.provider === "open_ai" || edit.provider === "open_router") void loadModels(edit.provider);
  });

  const kind = $derived(providerKind(edit.provider));
  const status = $derived(app.providerStatus(edit.provider));
  const needsSetup = $derived(app.needsSetup(edit.provider));
  const groups = $derived(
    [
      { label: "Ready to use", providers: PROVIDERS.filter((p) => app.providerReady(p.id)) },
      { label: "Needs setting up", providers: PROVIDERS.filter((p) => !app.providerReady(p.id)) },
    ].filter((group) => group.providers.length),
  );
  const changed = $derived(
    edit.provider !== bot.connection.provider || edit.model.trim() !== bot.connection.model || edit.baseUrl.trim() !== bot.connection.baseUrl,
  );
  const valid = $derived(
    (kind !== "api" && edit.provider !== "lm_studio") || !!edit.model.trim() || (edit.provider === "open_ai" && !!app.workspace.openaiDefaultModel),
  );
  const lmPicked = $derived(lmModels.find((m) => m.id === edit.model.trim()));

  let unsaved: string | null = null;
  $effect(() => {
    unsaved = changed && touched ? `Not saved. ${bot.name} still uses ${modelLabel(bot.connection, app.workspace.openaiDefaultModel)}.` : null;
  });
  onDestroy(() => {
    if (unsaved) app.toast(unsaved, "warn");
  });

  let lastProvider = "";
  async function loadModels(provider: Connection["provider"]) {
    if (lastProvider === provider && models.length) return;
    lastProvider = provider;
    loadingModels = true;
    modelsError = null;
    try {
      models = await api.modelsList(provider, edit.baseUrl || undefined);
    } catch (problem) {
      models = [];
      modelsError = errorText(problem);
    } finally {
      loadingModels = false;
    }
  }

  let lmLoadedFor: string | null = null;
  async function loadLmStudio(force: boolean) {
    const address = edit.baseUrl.trim();
    if (!force && lmLoadedFor === address) return;
    lmLoadedFor = address;
    loadingModels = true;
    modelsError = null;
    try {
      lmModels = await api.lmStudioModels(address || undefined);
      if (!edit.model.trim() && lmModels.length) edit.model = lmModels[0].id;
    } catch (problem) {
      lmModels = [];
      modelsError = errorText(problem);
    } finally {
      loadingModels = false;
    }
  }

  function pickProvider(provider: Connection["provider"]) {
    const keepsAddress = provider === "open_ai_compatible" || provider === "lm_studio";
    const automatic = provider === "open_ai" && !!app.workspace.openaiDefaultModel;
    const model = automatic ? "" : (app.providerStatus(provider)?.defaultModel ?? "");
    edit = { ...edit, provider, model, baseUrl: keepsAddress ? edit.baseUrl : "" };
    models = [];
    lmModels = [];
    lmLoadedFor = null;
    lastProvider = "";
    error = null;
  }

  async function save() {
    saving = true;
    error = null;
    try {
      const connection = { ...edit, model: edit.model.trim(), baseUrl: edit.baseUrl.trim(), workspaceActions: bot.connection.workspaceActions };
      const updated = await api.botUpdate({ botId: bot.id, connection });
      app.upsertBot(updated);
      edit = { ...updated.connection };
      touched = false;
      app.toast(`Saved. ${updated.name} now uses ${modelLabel(updated.connection, app.workspace.openaiDefaultModel)}.`);
    } catch (problem) {
      error = errorText(problem);
    } finally {
      saving = false;
    }
  }

  function cancel() {
    edit = { ...bot.connection };
    touched = false;
    models = [];
    lmModels = [];
    lmLoadedFor = null;
    lastProvider = "";
    error = null;
  }

  function openProviders() {
    app.settingsProvider = edit.provider;
    app.openSettings("providers");
  }
</script>

<div class="model" oninput={() => (touched = true)}>
  <p class="note">The AI that {bot.name} thinks with. You can change it at any time.</p>

  <label class="field">
    <span>AI service</span>
    <select class="input" value={edit.provider} onchange={(e) => pickProvider(e.currentTarget.value as Connection["provider"])}>
      {#each groups as group (group.label)}
        <optgroup label={group.label}>
          {#each group.providers as p (p.id)}
            <option value={p.id}>{p.label}</option>
          {/each}
        </optgroup>
      {/each}
    </select>
  </label>

  {#if edit.provider === "open_ai_compatible"}
    <label class="field">
      <span>Server address</span>
      <input class="input" bind:value={edit.baseUrl} placeholder="https://host/v1" spellcheck="false" />
    </label>
  {:else if edit.provider === "lm_studio"}
    <label class="field">
      <span>Server address</span>
      <input class="input" bind:value={edit.baseUrl} placeholder={LM_STUDIO_URL} spellcheck="false" onchange={() => loadLmStudio(true)} />
    </label>
  {/if}

  <label class="field">
    <span class="label-row">
      {kind === "plan" ? "Model (optional)" : "Model"}
      {#if edit.provider === "lm_studio"}
        <button class="mini" disabled={loadingModels} onclick={() => loadLmStudio(true)}>
          <Icon name="refresh" size={12} /> Refresh
        </button>
      {:else if edit.provider === "ollama" || edit.provider === "open_ai" || edit.provider === "open_router"}
        <button class="mini" disabled={loadingModels} onclick={() => { lastProvider = ""; loadModels(edit.provider); }}>
          <Icon name="refresh" size={12} /> Refresh
        </button>
      {/if}
    </span>
    {#if edit.provider === "lm_studio" && lmModels.length}
      <select class="input" bind:value={edit.model}>
        {#each lmModels as m (m.id)}
          {@const tags = localModelTags(m)}
          <option value={m.id}>{m.id}{tags.length ? ` · ${tags.join(" · ")}` : ""}</option>
        {/each}
        {#if edit.model && !lmPicked}<option value={edit.model}>{edit.model}</option>{/if}
      </select>
    {:else if models.length && edit.provider !== "open_ai_compatible" && edit.provider !== "lm_studio"}
      <select class="input" bind:value={edit.model}>
        <option value="">{kind === "local" ? "Automatic" : edit.provider === "open_ai" ? `Automatic${app.workspace.openaiDefaultModel ? ` (${app.workspace.openaiDefaultModel})` : ""}` : "Choose a model"}</option>
        {#each models as m (m)}
          <option value={m}>{m}</option>
        {/each}
        {#if edit.model && !models.includes(edit.model)}<option value={edit.model}>{edit.model}</option>{/if}
      </select>
    {:else}
      <input
        class="input"
        bind:value={edit.model}
        placeholder={kind === "plan" ? "Automatic" : status?.defaultModel || "Model ID from your provider"}
        spellcheck="false"
        maxlength="200"
      />
    {/if}
  </label>
  {#if loadingModels}<p class="note">Loading models…</p>{/if}
  {#if modelsError}<p class="note warn-text">{modelsError}</p>{/if}
  {#if lmPicked && edit.provider === "lm_studio"}
    {#each localModelWarnings(lmPicked, edit.workspaceActions) as warning (warning)}
      <p class="note warn-text">{warning}</p>
    {/each}
    {#if !lmPicked.loaded}
      <p class="note">LM Studio loads this model on the first message if Just-in-Time loading is on in its Developer settings. That first reply can take a minute.</p>
    {/if}
  {/if}

  {#if needsSetup}
    <button class="warn-box" onclick={openProviders}>
      <Icon name="key" size={14} />
      {kind === "plan" ? `Set up ${providerLabel(edit.provider)}` : `Add your ${providerLabel(edit.provider)} key`} in Settings
    </button>
  {/if}

  {#if changed}
    <div class="row">
      <button class="btn primary" disabled={!valid || saving} onclick={save}>Save</button>
      <button class="btn ghost" disabled={saving} onclick={cancel}>Cancel</button>
    </div>
  {/if}
  {#if error}<p class="note warn-text">{error}</p>{/if}

  <p class="note">
    {#if edit.provider === "lm_studio"}
      Replies run in LM Studio{edit.baseUrl.trim() ? " on your network" : " on this computer"}. Nothing goes to the internet.
    {:else if kind === "local"}
      Replies run on this computer with Ollama.
    {:else}
      Replies send {bot.name}’s instructions and recent messages to {providerLabel(edit.provider)}.
    {/if}
  </p>
  {#if !needsSetup}<button class="link" onclick={openProviders}>Manage AI services</button>{/if}
</div>

<style>
  .model {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .row {
    display: flex;
    gap: 8px;
  }

  .link {
    align-self: flex-start;
    font-size: 12.5px;
    color: var(--accent);
    text-decoration: underline;
  }

  .label-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .mini {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11.5px;
    color: var(--muted);
    padding: 2px 6px;
    border-radius: 6px;
  }

  .mini:hover:not(:disabled) {
    color: var(--text);
    background: var(--surface-2);
  }

  .warn-box {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 12px;
    border-radius: 12px;
    background: var(--warn-soft);
    border: 1px solid var(--warn-line);
    color: var(--warn);
    font-size: 12.5px;
    text-align: left;
  }
</style>
