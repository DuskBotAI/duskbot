<script lang="ts">
  import { api, errorText } from "../../lib/api";
  import { providerLabel } from "../../lib/format";
  import { app } from "../../lib/state.svelte";
  import BotAvatar from "../BotAvatar.svelte";
  import Icon from "../Icon.svelte";

  const bot = $derived(app.bot(app.settingsBotId) ?? app.workspace.bots[0] ?? null);

  let name = $state("");
  let title = $state("");
  let description = $state("");
  let instructions = $state("");
  let loadedFor = $state<string | null>(null);
  let feedback = $state<{ text: string; ok: boolean } | null>(null);
  let saving = $state(false);

  $effect(() => {
    if (bot && loadedFor !== bot.id) {
      loadedFor = bot.id;
      name = bot.name;
      title = bot.title;
      description = bot.description;
      instructions = bot.instructions;
      feedback = null;
    }
  });

  const dirty = $derived(
    !!bot &&
      (name.trim() !== bot.name || title !== bot.title || description !== bot.description || instructions !== bot.instructions),
  );

  async function save() {
    if (!bot) return;
    saving = true;
    try {
      if (name.trim() && name.trim() !== bot.name) app.upsertBot(await api.botRename(bot.id, name.trim()));
      app.upsertBot(await api.botUpdate({ botId: bot.id, title, description, instructions }));
      feedback = { text: "Profile saved.", ok: true };
    } catch (error) {
      feedback = { text: errorText(error), ok: false };
    } finally {
      saving = false;
    }
  }

  function openChats() {
    if (!bot) return;
    app.selectBot(bot.id);
  }

  function changeModel() {
    if (!bot) return;
    app.selectBot(bot.id);
    app.openPanel("model");
  }
</script>

<h2>Bot profiles</h2>
<p class="lede">Names, roles and instructions. Each bot keeps its own model connection.</p>

{#if app.workspace.bots.length === 0}
  <section class="panel">
    <p class="note">No bots yet.</p>
    <div class="row"><button class="btn primary" onclick={() => (app.newBotOpen = true)}>New bot</button></div>
  </section>
{:else}
  <div class="picker" role="listbox" aria-label="Bots">
    {#each app.workspace.bots as b (b.id)}
      <button role="option" aria-selected={bot?.id === b.id} class:on={bot?.id === b.id} onclick={() => (app.settingsBotId = b.id)}>
        <BotAvatar index={app.avatars.get(b.id) ?? 0} size={26} motion="still" ring={false} />
        <span>{b.name}</span>
      </button>
    {/each}
    <button class="add" onclick={() => (app.newBotOpen = true)} aria-label="New bot"><Icon name="plus" size={15} /></button>
  </div>

  {#if bot}
    <section class="panel">
      <div class="who">
        <BotAvatar index={app.avatars.get(bot.id) ?? 0} size={52} />
        <div>
          <span class="eyebrow">Bot profile</span>
          <h3 class="big">{bot.name}</h3>
        </div>
        <span class="grow"></span>
        <button class="btn small" onclick={openChats}><Icon name="chat" size={13} /> Open chats</button>
      </div>

      <div class="two">
        <label class="field"><span>Name</span><input class="input" bind:value={name} maxlength="60" /></label>
        <label class="field"><span>Role</span><input class="input" bind:value={title} maxlength="100" placeholder="e.g. Research assistant" /></label>
      </div>
      <label class="field"><span>Description</span><input class="input" bind:value={description} maxlength="300" /></label>
      <label class="field"><span>Instructions</span><textarea class="input" rows="7" bind:value={instructions}></textarea></label>
      <div class="row">
        <button class="btn primary" disabled={!dirty || saving || !name.trim()} onclick={save}>Save profile</button>
        {#if feedback}<span class="note" class:ok-text={feedback.ok} class:warn-text={!feedback.ok}>{feedback.text}</span>{/if}
      </div>
    </section>

    <section class="panel">
      <h3>Model connection</h3>
      <div class="conn">
        <div>
          <strong>{providerLabel(bot.connection.provider)}</strong>
          <span class="note">{bot.connection.model || "Provider default"}{bot.connection.workspaceActions ? " · may propose app actions" : ""}</span>
        </div>
        <button class="btn small" onclick={changeModel}>Change model</button>
      </div>
      {#if bot.originalModel}
        <p class="note">Before moving in, this bot used <code>{bot.originalModel}</code>.</p>
      {/if}
    </section>
  {/if}
{/if}

<style>
  .picker {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .picker button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 12px 0 5px;
    border-radius: 99px;
    border: 1px solid var(--border);
    background: var(--surface);
    font-size: 13px;
  }

  .picker button.on {
    border-color: rgba(91, 228, 155, 0.55);
    background: var(--accent-soft);
  }

  .picker .add {
    width: 36px;
    padding: 0;
    justify-content: center;
    color: var(--muted);
  }

  .who {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .big {
    font-size: 20px !important;
  }

  .grow {
    flex: 1;
  }

  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  .conn {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .conn div {
    display: flex;
    flex-direction: column;
  }

  code {
    font-family: var(--mono);
    font-size: 12px;
  }

  @media (max-width: 1000px) {
    .two {
      grid-template-columns: 1fr;
    }
  }
</style>
