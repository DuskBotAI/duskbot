<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { fileName, libraryCategory, modelLabel, timeLabel, type LibraryCategory } from "../lib/format";
  import { pickFile } from "../lib/links";
  import { pages } from "../lib/pages.svelte";
  import { app, type PanelSection } from "../lib/state.svelte";
  import type { Bot, BrowserStatus, Chat } from "../lib/types";
  import BotAvatar from "./BotAvatar.svelte";
  import Icon, { type IconName } from "./Icon.svelte";
  import MemoryTab from "./MemoryTab.svelte";
  import ModelTab from "./ModelTab.svelte";
  import PermissionsTab, { AUTONOMY } from "./PermissionsTab.svelte";
  import SkillsTab from "./SkillsTab.svelte";
  import RoutinesTab from "./routines/RoutinesTab.svelte";
  import { routines } from "../lib/routines.svelte";

  let { bot, chat }: { bot: Bot; chat: Chat | null } = $props();

  let renaming = $state<string | null>(null);
  let query = $state("");
  let category = $state<"all" | LibraryCategory>("all");
  let alphabetical = $state(false);
  let expanded = $state(false);
  let libraryNote = $state<string | null>(null);

  const browser = $derived(chat ? app.browser[chat.id] : undefined);
  const pane = $derived(app.pane[bot.id]);
  const paneLabel = $derived.by((): { text: string; tone: string } => {
    if (pane?.userHasControl) return { text: "You have control", tone: "needs_you" };
    if (pane?.attention) return { text: "Needs you", tone: "needs_you" };
    if (pane?.botBusy) return { text: "Browsing", tone: "running" };
    return pane?.url ? { text: "Open", tone: "finished" } : { text: "No page open", tone: "idle" };
  });

  $effect(() => {
    if (app.panelTab === "computer" && !app.workspace.externalBrowser) void app.refreshPane(bot.id);
  });
  const browserHint = $derived.by(() => {
    if (app.workspace.externalBrowser) {
      if (browser?.state === "needs_you") return { hint: "Needs you", alert: true };
    } else if (pane?.attention || pane?.userHasControl) return { hint: paneLabel.text, alert: true };
    return { hint: "Websites it opens for you" };
  });

  const modelHint = $derived.by(() => {
    if (app.needsSetup(bot.connection.provider)) return { hint: "Needs setting up", alert: true };
    return { hint: modelLabel(bot.connection, app.workspace.openaiDefaultModel) };
  });

  $effect(() => {
    if (!routines.loaded) void routines.load();
  });
  const routinesHint = $derived.by(() => {
    const mine = routines.forBot(bot.id);
    if (mine.some((r) => r.needsYou)) return { hint: "Needs you", alert: true };
    const on = mine.filter((r) => r.enabled).length;
    if (!mine.length) return { hint: "Jobs it does on a schedule" };
    return { hint: on ? `${on} on` : "All paused" };
  });

  const sections = $derived<{ id: PanelSection; label: string; icon: IconName; hint: string; alert?: boolean }[]>([
    { id: "model", label: "AI model", icon: "cpu", ...modelHint },
    { id: "permissions", label: "Permissions", icon: "shield", hint: app.usesTools(bot.connection.provider) ? AUTONOMY[bot.autonomy].summary : "Can only chat for now" },
    { id: "memory", label: "Memory", icon: "book", hint: `What ${bot.name} remembers` },
    { id: "skills", label: "Skills", icon: "spark", hint: "Teach it how you like things done" },
    { id: "routines", label: "Routines", icon: "calendar", ...routinesHint },
    { id: "library", label: "Files and pages", icon: "folder", hint: "Things it made and files you added" },
    { id: "computer", label: "Browser", icon: "globe", ...browserHint },
  ]);
  const section = $derived(sections.find((s) => s.id === app.panelTab));

  const PAGES_SHOWN = 6;
  const FILES_SHOWN = 5;
  let allPages = $state(false);
  const botPages = $derived(pages.list.filter((p) => p.botId === bot.id));
  const shownPages = $derived(allPages ? botPages : botPages.slice(0, PAGES_SHOWN));
  const searchable = $derived(bot.library.length > FILES_SHOWN);
  const files = $derived.by(() => {
    if (!searchable) return [...bot.library].reverse();
    const q = query.trim().toLowerCase();
    const list = [...bot.library]
      .reverse()
      .filter((p) => (category === "all" || libraryCategory(p) === category) && fileName(p).toLowerCase().includes(q));
    if (alphabetical) list.sort((a, b) => fileName(a).toLowerCase().localeCompare(fileName(b).toLowerCase()));
    return list;
  });

  async function saveName() {
    if (renaming === null) return;
    const name = renaming.trim();
    renaming = null;
    if (!name || name === bot.name) return;
    try {
      app.upsertBot(await api.botRename(bot.id, name));
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  async function addFile() {
    libraryNote = null;
    try {
      const path = await pickFile("Add a file");
      if (!path) return;
      if (bot.library.includes(path)) {
        libraryNote = "Already added.";
        return;
      }
      app.upsertBot(await api.botUpdate({ botId: bot.id, library: [...bot.library, path] }));
      libraryNote = "File added.";
    } catch (error) {
      libraryNote = errorText(error);
    }
  }

  async function useFile(path: string) {
    if (!chat) return;
    try {
      const added = await api.attachmentAdd(path);
      app.draftFiles[chat.id] = [...(app.draftFiles[chat.id] ?? []), added];
      libraryNote = "Attached to your draft.";
    } catch (error) {
      libraryNote = errorText(error);
    }
  }

  async function run(command: (chatId: string) => Promise<BrowserStatus>) {
    if (!chat) return;
    try {
      app.browser[chat.id] = await command(chat.id);
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  const resume = () => run(api.browserResume);

  const stateLabel: Record<string, string> = {
    idle: "Not started",
    starting: "Starting",
    running: "Working",
    needs_you: "Needs you",
    finished: "Finished",
    failed: "Stopped",
  };
</script>

<div class="panel">
  <button class="icon-btn close" aria-label="Hide panel" title="Hide panel" onclick={() => (app.panelOpen = false)}>
    <Icon name="x" size={16} />
  </button>

  {#if section}
    <header>
      <button class="back" onclick={() => (app.panelTab = "home")}>
        <Icon name="chevron-left" size={15} /> <span>{bot.name}</span>
      </button>
      <h3>{section.label}</h3>
    </header>
  {:else}
    <div class="identity">
      {#key bot.id}
        <span class="pop"><BotAvatar index={app.avatars.get(bot.id) ?? 0} size={72} /></span>
      {/key}
      {#if renaming !== null}
        <!-- svelte-ignore a11y_autofocus -->
        <input
          class="input name-input"
          bind:value={renaming}
          maxlength="60"
          onkeydown={(e) => { if (e.key === "Enter") saveName(); if (e.key === "Escape") renaming = null; }}
          onblur={saveName}
          autofocus
        />
      {:else}
        <button class="name" title="Rename bot" onclick={() => (renaming = bot.name)}>
          {bot.name} <Icon name="edit" size={13} />
        </button>
      {/if}
      {#if bot.title}<span class="role">{bot.title}</span>{/if}
    </div>
  {/if}

  <div class="body">
    {#if !section}
      <nav aria-label="{bot.name}’s settings">
        {#each sections as item (item.id)}
          <button class="section" onclick={() => (app.panelTab = item.id)}>
            <span class="f-icon"><Icon name={item.icon} size={16} /></span>
            <span class="s-text">
              <strong>{item.label}</strong>
              <span class:alert={item.alert}>{item.hint}</span>
            </span>
            <Icon name="chevron-right" size={14} />
          </button>
        {/each}
      </nav>
    {:else if section.id === "model"}
      {#key bot.id}<ModelTab {bot} />{/key}
    {:else if section.id === "permissions"}
      <PermissionsTab {bot} />
    {:else if section.id === "memory"}
      <MemoryTab {bot} />
    {:else if section.id === "skills"}
      <SkillsTab {bot} />
    {:else if section.id === "computer"}
      {#if app.workspace.externalBrowser}
        <div class="status card">
          <div class="status-top">
            <span class="pill {browser?.state ?? 'idle'}">{stateLabel[browser?.state ?? "idle"]}</span>
            <Icon name="globe" size={16} />
          </div>
          {#if browser && browser.state !== "idle"}
            <strong class="selectable">{browser.title || "Application browser"}</strong>
            <span class="url selectable">{browser.url}</span>
            {#if browser.detail}<p class="note">{browser.detail}</p>{/if}
          {:else}
            <strong>Application browser</strong>
            <p class="note">
              Opens Chrome or Edge with {bot.name}’s own profile. It signs in with a saved vault login for that site only, fills
              your name and email, and never submits an application — you do.
            </p>
          {/if}
        </div>
        {#if browser?.state === "needs_you"}
          <div class="row">
            <button class="btn primary" onclick={resume}><Icon name="play" size={13} /> Resume</button>
            {#if browser.canApply}
              <button class="btn" onclick={() => run(api.browserApply)}>Open application form</button>
            {/if}
            <button class="btn ghost" onclick={() => chat && api.browserReadJobs(chat.id).catch((e) => app.toast(errorText(e), "warn"))}>
              Read jobs
            </button>
          </div>
          <p class="note">Finish the step in the browser, then choose Resume or type <code>done</code> in the chat.</p>
        {/if}
        <button
          class="btn"
          disabled={!chat || browser?.state === "running" || browser?.state === "starting"}
          onclick={() => chat && (app.browserDialog = { chatId: chat.id, url: browser?.url ?? "" })}
        >
          <Icon name="globe" size={14} /> Open application browser
        </button>
        {#if !chat}<p class="note">Open a conversation to start a browser session.</p>{/if}
      {:else}
        <div class="status card">
          <div class="status-top">
            <span class="pill {paneLabel.tone}">{paneLabel.text}</span>
            <Icon name="globe" size={16} />
          </div>
          {#if pane?.url}
            <strong class="selectable">{pane.title || "Untitled page"}</strong>
            <span class="url selectable">{pane.url}</span>
          {:else}
            <strong>{bot.name}’s browser</strong>
          {/if}
          <p class="note">
            {bot.name} opens websites beside the chat. Sign in to a site there once and every bot stays signed in. Clicks that
            submit, pay or send, and signing in with a saved login, wait for your approval.
          </p>
        </div>
        <div class="row">
          <button class="btn primary" onclick={() => app.openPane()}><Icon name="globe" size={14} /> Show browser</button>
          {#if pane?.userHasControl}
            <button class="btn" onclick={() => app.paneCommand(() => api.browserHandBack(bot.id))}>Hand back</button>
          {:else}
            <button class="btn ghost" onclick={() => app.paneCommand(() => api.browserTakeOver(bot.id))}>Take over</button>
          {/if}
        </div>
        <p class="note">Prefer Chrome for applications? Turn on <em>Use external Chrome for applications</em> in Settings → Connectors.</p>
      {/if}
    {:else if section.id === "routines"}
      <RoutinesTab {bot} />
    {:else if section.id === "library"}
      <h4>Pages</h4>
      {#each shownPages as page (page.id)}
        <button class="file" onclick={() => app.showPage(page.id)}>
          <span class="f-icon"><Icon name="table" size={15} /></span>
          <span class="f-name">{page.title}</span>
          <span class="when">{timeLabel(page.updatedAt)}</span>
        </button>
      {:else}
        <p class="note">Ask {bot.name} for a page, such as “make a page that tracks my job applications”. It opens beside the chat and stays here.</p>
      {/each}
      {#if botPages.length > PAGES_SHOWN}
        <button class="mini more" onclick={() => (allPages = !allPages)}>{allPages ? "Show fewer" : `Show all ${botPages.length}`}</button>
      {/if}
      <h4>Files</h4>
      {#if searchable}
        <label class="search">
          <Icon name="search" size={14} />
          <input bind:value={query} placeholder="Search files" spellcheck="false" />
        </label>
        <div class="chips">
          {#each [["all", "All"], ["notes", "Notes"], ["media", "Media"], ["files", "Files"]] as [id, label] (id)}
            <button class="chip" class:on={category === id} onclick={() => { category = id as typeof category; expanded = false; }}>{label}</button>
          {/each}
          <button class="chip sort" class:on={alphabetical} title="Sort by name" onclick={() => (alphabetical = !alphabetical)}>
            <Icon name="sort" size={13} /> A–Z
          </button>
        </div>
      {/if}
      <div class="files">
        {#if files.length === 0}
          <p class="note">{bot.library.length ? "No matching files." : "No files yet."}</p>
        {/if}
        {#each files.slice(0, expanded ? files.length : FILES_SHOWN) as path (path)}
          <button class="file" title="{path}&#10;Add to this chat’s draft" disabled={!chat} onclick={() => useFile(path)}>
            <span class="f-icon"><Icon name={libraryCategory(path) === "media" ? "image" : "file"} size={15} /></span>
            <span class="f-name">{fileName(path)}</span>
            <Icon name="plus" size={14} />
          </button>
        {/each}
        {#if files.length > FILES_SHOWN}
          <button class="mini more" onclick={() => (expanded = !expanded)}>{expanded ? "Show fewer" : `Show all ${files.length}`}</button>
        {/if}
      </div>
      <button class="btn" onclick={addFile}><Icon name="folder" size={14} /> Add a file</button>
      {#if libraryNote}<p class="note">{libraryNote}</p>{/if}
    {/if}
  </div>
</div>

<style>
  .panel {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .when {
    font-size: 11.5px;
    color: var(--faint);
  }

  .close {
    position: absolute;
    top: 12px;
    right: 12px;
  }

  .identity {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 26px 18px 14px;
    text-align: center;
  }

  .pop {
    display: grid;
    margin-bottom: 6px;
    animation: pulse 0.45s var(--ease);
  }

  .name {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 17px;
    font-weight: 600;
    padding: 0 6px;
    border-radius: 8px;
  }

  .name :global(svg) {
    position: absolute;
    right: -12px;
    color: var(--faint);
    opacity: 0;
    transition: opacity 0.15s;
  }

  .name:hover :global(svg) {
    opacity: 1;
  }

  .name-input {
    height: 32px;
    text-align: center;
    max-width: 220px;
  }

  .role {
    font-size: 12.5px;
    color: var(--muted);
  }

  header {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    padding: 14px 52px 0 12px;
  }

  .back {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    height: 28px;
    padding: 0 8px 0 4px;
    border-radius: 8px;
    font-size: 12.5px;
    color: var(--muted);
  }

  .back span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .back:hover {
    color: var(--text);
    background: var(--surface-2);
  }

  h3 {
    margin: 0;
    padding-left: 6px;
    font-size: 18px;
    font-weight: 600;
  }

  nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: -8px -6px 0;
  }

  .section {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 9px 8px;
    border-radius: 12px;
    text-align: left;
    color: var(--faint);
  }

  .section:hover {
    background: var(--surface);
  }

  .s-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .s-text strong {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--text);
  }

  .s-text span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    color: var(--muted);
  }

  .s-text .alert {
    color: var(--warn);
  }

  .body {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 20px 18px 22px;
  }

  .body > :global(*) {
    flex-shrink: 0;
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

  .status {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 14px;
  }

  .status-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: var(--muted);
    margin-bottom: 4px;
  }

  .status strong {
    font-size: 14px;
  }

  .url {
    font-family: var(--mono);
    font-size: 11.5px;
    color: var(--muted);
    word-break: break-all;
  }

  .pill {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 9px;
    border-radius: 99px;
    background: var(--surface-2);
    color: var(--muted);
  }

  .pill.running,
  .pill.starting,
  .pill.finished {
    background: var(--ok-soft);
    color: var(--ok);
  }

  .pill.needs_you {
    background: var(--warn-soft);
    color: var(--warn);
  }

  .pill.failed {
    background: var(--danger-soft);
    color: var(--danger);
  }

  code {
    font-family: var(--mono);
    font-size: 11.5px;
    padding: 0 4px;
    border-radius: 4px;
    background: var(--surface-2);
  }

  .search {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 11px;
    border-radius: 11px;
    border: 1px solid var(--border-strong);
    background: var(--bg);
    color: var(--faint);
  }

  .search input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: none;
    font-size: 13px;
    user-select: text;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 26px;
    padding: 0 10px;
    border-radius: 99px;
    border: 1px solid var(--border);
    font-size: 12px;
    color: var(--muted);
  }

  .chip.on {
    border-color: var(--accent-line);
    color: var(--accent);
    background: var(--accent-soft);
  }

  .sort {
    margin-left: auto;
  }

  .files {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .file {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 8px;
    border-radius: 10px;
    font-size: 13px;
    text-align: left;
    color: var(--soft);
  }

  .file:hover:not(:disabled) {
    background: var(--surface);
    color: var(--text);
  }

  .f-icon {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: var(--surface-2);
    color: var(--muted);
  }

  .f-name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .more {
    align-self: flex-start;
    margin-top: 4px;
  }

  h4 {
    margin: 4px 0 -4px;
    font-size: 11.5px;
    color: var(--faint);
  }

  @keyframes pulse {
    0% {
      transform: scale(0.85);
      opacity: 0;
    }
    60% {
      transform: scale(1.04);
      opacity: 1;
    }
  }
</style>
