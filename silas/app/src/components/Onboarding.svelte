<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { openExternal } from "../lib/links";
  import { PROVIDERS, providerLabel } from "../lib/format";
  import { app } from "../lib/state.svelte";
  import type { CheckOutcome, ProviderId } from "../lib/types";
  import Brand from "./Brand.svelte";
  import BotAvatar from "./BotAvatar.svelte";
  import Icon from "./Icon.svelte";

  let { onDone }: { onDone: () => void } = $props();

  type Path = "plan" | "api" | "local";

  let step = $state<1 | 2 | 3>(app.profile ? 2 : 1);
  let name = $state("");
  let nameError = $state<string | null>(null);
  let path = $state<Path>("plan");
  let planProvider = $state<ProviderId>("chat_gpt_plan");
  let apiProvider = $state<ProviderId>("open_ai");
  let apiKey = $state("");
  let baseUrl = $state("");
  let remember = $state(true);
  let busy = $state(false);
  let outcome = $state<CheckOutcome | null>(null);
  let connected = $state<{ provider: ProviderId; model: string } | null>(null);
  let localModels = $state<string[] | null>(null);
  let finishing = $state(false);

  const validName = $derived.by(() => {
    const trimmed = name.trim();
    return trimmed.length > 0 && [...trimmed].length <= 60 && !/[\u0000-\u001f\u007f]/.test(trimmed);
  });
  const apiProviders = PROVIDERS.filter((p) => p.kind === "api");
  const firstBot = $derived(app.workspace.bots[0] ?? null);

  async function createProfile(event: SubmitEvent) {
    event.preventDefault();
    if (!validName) return;
    busy = true;
    try {
      app.profile = await api.profileCreate(name);
      step = 2;
    } catch (error) {
      nameError = errorText(error);
    } finally {
      busy = false;
    }
  }

  function choose(next: Path) {
    path = next;
    outcome = null;
    if (next === "local" && localModels === null) void scanLocal();
  }

  async function scanLocal() {
    busy = true;
    try {
      localModels = await api.modelsList("ollama");
      connected = { provider: "ollama", model: localModels[0] ?? "" };
      outcome = localModels.length
        ? { ok: true, message: `Found ${localModels.length} local model${localModels.length === 1 ? "" : "s"}.` }
        : { ok: false, message: "Ollama is running but has no models yet. Run `ollama pull llama3.2`, then check again." };
    } catch (error) {
      localModels = [];
      outcome = { ok: false, message: errorText(error) };
    } finally {
      busy = false;
    }
  }

  async function checkPlan() {
    busy = true;
    outcome = null;
    try {
      outcome = await api.subscriptionCheck(planProvider);
      if (outcome.ok) connected = { provider: planProvider, model: "" };
    } catch (error) {
      outcome = { ok: false, message: errorText(error) };
    } finally {
      busy = false;
    }
  }

  async function signInPlan() {
    busy = true;
    outcome = null;
    try {
      outcome = await api.subscriptionSignIn(planProvider);
      if (outcome.ok) connected = { provider: planProvider, model: "" };
    } catch (error) {
      outcome = { ok: false, message: errorText(error) };
    } finally {
      busy = false;
    }
  }

  async function testKey() {
    busy = true;
    outcome = null;
    const url = apiProvider === "open_ai_compatible" ? baseUrl.trim() : undefined;
    try {
      const check = await api.keyVerify(apiProvider, apiKey.trim(), url);
      if (check.ok) {
        let note = check.message;
        try {
          await api.keySave(apiProvider, apiKey.trim(), remember);
        } catch (error) {
          await api.keySave(apiProvider, apiKey.trim(), false);
          note = `${check.message} Saved for this session only: ${errorText(error)}`;
        }
        apiKey = "";
        const status = (await api.providersStatus()).find((p) => p.provider === apiProvider);
        connected = { provider: apiProvider, model: status?.defaultModel ?? "" };
        outcome = { ok: true, message: note };
      } else {
        outcome = check;
      }
    } catch (error) {
      outcome = { ok: false, message: errorText(error) };
    } finally {
      busy = false;
    }
  }

  async function finish() {
    finishing = true;
    try {
      if (connected) {
        let bot = app.workspace.bots[0];
        if (!bot) {
          const created = await api.botCreate({ name: "Silas", title: "Assistant", instructions: "" });
          app.upsertBot(created.bot);
          app.upsertChat(created.chat);
          bot = created.bot;
        }
        const updated = await api.botUpdate({
          botId: bot.id,
          connection: {
            provider: connected.provider,
            model: connected.model,
            workspaceActions: false,
            baseUrl: connected.provider === "open_ai_compatible" ? baseUrl.trim() : "",
          },
        });
        app.upsertBot(updated);
        app.selectedBotId = updated.id;
      }
      await app.refreshProviders();
      onDone();
    } catch (error) {
      outcome = { ok: false, message: errorText(error) };
      finishing = false;
    }
  }
</script>

<div class="stage">
  <div class="orbit" aria-hidden="true">
    {#each Array.from({ length: 9 }, (_, i) => i) as i (i)}
      <span class="planet" style:--i={i}><BotAvatar index={i} size={46} ring={false} /></span>
    {/each}
  </div>

  <main class="card" aria-live="polite">
    <ol class="steps" aria-label="Setup progress">
      {#each ["Hello", "Connect an AI", "Chat"] as label, i (label)}
        <li class:done={step > i + 1} class:current={step === i + 1}>
          <span class="dot">{#if step > i + 1}<Icon name="check" size={12} stroke={3} />{:else}{i + 1}{/if}</span>
          {label}
        </li>
      {/each}
    </ol>

    {#if step === 1}
      <form class="body" onsubmit={createProfile}>
        <Brand size={52} />
        <h1>Welcome to Silas</h1>
        <p class="lede">Your bots, living on your desktop. No account required — choose a display name for this device.</p>
        <label class="field">
          <span>Display name</span>
          <!-- svelte-ignore a11y_autofocus -->
          <input
            class="input"
            bind:value={name}
            oninput={() => (nameError = null)}
            maxlength="60"
            placeholder="Your name"
            autocomplete="nickname"
            autofocus
          />
        </label>
        {#if nameError}<p class="note warn-text">{nameError}</p>{/if}
        <button class="btn primary block" type="submit" disabled={!validName || busy}>Continue</button>
      </form>
    {:else if step === 2}
      <section class="body">
        <h1>Connect an AI</h1>
        <p class="lede">Use a subscription you already pay for, paste an API key, or keep everything on this computer.</p>

        <div class="paths" role="radiogroup" aria-label="How to power Silas">
          {#each [{ id: "plan", title: "Subscription", sub: "ChatGPT or Claude plan", icon: "spark" }, { id: "api", title: "API key", sub: "OpenAI, Anthropic, Gemini, more", icon: "key" }, { id: "local", title: "Local Ollama", sub: "Private, free, offline", icon: "cpu" }] as const as option (option.id)}
            <button
              class="path"
              class:on={path === option.id}
              role="radio"
              aria-checked={path === option.id}
              onclick={() => choose(option.id)}
            >
              <span class="path-icon"><Icon name={option.icon} size={17} /></span>
              <strong>{option.title}</strong>
              <small>{option.sub}</small>
            </button>
          {/each}
        </div>

        <div class="detail">
          {#if path === "plan"}
            <div class="chips">
              {#each ["chat_gpt_plan", "claude_plan"] as const as id (id)}
                <button class="chip" class:on={planProvider === id} onclick={() => { planProvider = id; outcome = null; }}>
                  {providerLabel(id)}
                </button>
              {/each}
            </div>
            <p class="note">
              {planProvider === "chat_gpt_plan" ? "Silas talks to ChatGPT through the official Codex CLI." : "Silas talks to Claude through the official Claude Code CLI."}
              Your provider controls eligible plans and usage limits.
            </p>
            <div class="row">
              <button class="btn" onclick={checkPlan} disabled={busy}>Check connection</button>
              <button class="btn ghost" onclick={signInPlan} disabled={busy}>Sign in</button>
              {#if busy}<span class="spinner"></span>{/if}
            </div>
          {:else if path === "api"}
            <div class="chips">
              {#each apiProviders as p (p.id)}
                <button class="chip" class:on={apiProvider === p.id} onclick={() => { apiProvider = p.id; outcome = null; }}>
                  {p.label}
                </button>
              {/each}
            </div>
            {#if apiProvider === "open_ai_compatible"}
              <label class="field">
                <span>Base URL</span>
                <input class="input" bind:value={baseUrl} placeholder="https://my-server.example/v1" spellcheck="false" />
              </label>
            {/if}
            <label class="field">
              <span class="label-row">
                {providerLabel(apiProvider)} API key
                {#if app.providerStatus(apiProvider)?.keyPage}
                  <button class="link" onclick={() => openExternal(app.providerStatus(apiProvider)!.keyPage)}>
                    Get a key <Icon name="external" size={12} />
                  </button>
                {/if}
              </span>
              <input
                class="input"
                type="password"
                bind:value={apiKey}
                placeholder="Paste your key"
                spellcheck="false"
                autocomplete="off"
              />
            </label>
            <div class="row">
              <label class="check"><input type="checkbox" bind:checked={remember} /> Remember on this device</label>
              <span class="grow"></span>
              {#if busy}<span class="spinner"></span>{/if}
              <button
                class="btn"
                onclick={testKey}
                disabled={busy || !apiKey.trim() || (apiProvider === "open_ai_compatible" && !baseUrl.trim())}
              >
                Test &amp; connect
              </button>
            </div>
          {:else}
            <p class="note">Ollama runs models privately on this computer — nothing leaves your machine and no key is needed.</p>
            {#if localModels && localModels.length}
              <div class="chips">
                {#each localModels.slice(0, 6) as model (model)}
                  <button class="chip" class:on={connected?.model === model} onclick={() => (connected = { provider: "ollama", model })}>
                    {model}
                  </button>
                {/each}
              </div>
            {/if}
            <div class="row">
              <button class="btn" onclick={scanLocal} disabled={busy}><Icon name="refresh" size={14} /> Check again</button>
              <button class="btn ghost" onclick={() => openExternal("https://ollama.com/download")}>Get Ollama</button>
              {#if busy}<span class="spinner"></span>{/if}
            </div>
          {/if}
          {#if outcome}
            <p class="outcome" class:ok={outcome.ok}>
              <Icon name={outcome.ok ? "check" : "x"} size={14} stroke={2.4} />
              <span class="selectable">{outcome.message}</span>
            </p>
          {/if}
        </div>

        <div class="footer">
          <button class="btn ghost" onclick={() => { connected = null; step = 3; }}>Skip for now</button>
          <button class="btn primary" disabled={!connected} onclick={() => (step = 3)}>
            Continue <Icon name="chevron-right" size={15} />
          </button>
        </div>
      </section>
    {:else}
      <section class="body ready">
        <div class="hero-avatar"><BotAvatar index={firstBot ? (app.avatars.get(firstBot.id) ?? 0) : 0} size={76} /></div>
        <h1>You’re all set{app.profile ? `, ${app.profile.displayName}` : ""}</h1>
        <p class="lede">
          {#if connected}
            {firstBot ? firstBot.name : "Silas"} will answer with <strong>{providerLabel(connected.provider)}</strong>{connected.model ? ` · ${connected.model}` : ""}.
            Change it any time from the chat’s model button.
          {:else}
            You can connect an AI later in <strong>Settings → Providers</strong>. Opening an application browser works without one.
          {/if}
        </p>
        <ul class="tips">
          <li><kbd>Enter</kbd> sends, <kbd>Shift</kbd>+<kbd>Enter</kbd> adds a line</li>
          <li><strong>New bot</strong> gives a bot its own name, role and instructions</li>
          <li><strong>Settings → Move in</strong> brings chats from Dusk, ChatGPT or Claude</li>
        </ul>
        {#if outcome && !outcome.ok}<p class="note warn-text">{outcome.message}</p>{/if}
        <button class="btn primary block" onclick={finish} disabled={finishing}>Start chatting</button>
        <button class="btn ghost small back" onclick={() => (step = 2)}>Back</button>
      </section>
    {/if}
  </main>
</div>

<style>
  .stage {
    position: relative;
    height: 100%;
    display: grid;
    place-items: center;
    overflow: hidden;
    padding: 20px;
    background:
      radial-gradient(60% 55% at 50% 45%, rgba(91, 228, 155, 0.07), transparent 70%),
      radial-gradient(40% 40% at 85% 10%, rgba(96, 185, 255, 0.06), transparent 70%), var(--bg);
  }

  .orbit {
    position: absolute;
    left: 50%;
    top: 50%;
    width: min(1040px, 128vw);
    aspect-ratio: 1;
    translate: -50% -50%;
    animation: turn 140s linear infinite;
    opacity: 0.5;
  }

  .planet {
    position: absolute;
    left: 50%;
    top: 50%;
    --angle: calc(var(--i) * 40deg);
    transform: rotate(var(--angle)) translateY(calc(min(1040px, 128vw) * -0.42)) rotate(calc(-1 * var(--angle)));
    margin: -23px 0 0 -23px;
    filter: saturate(0.85);
  }

  .card {
    position: relative;
    width: min(520px, 100%);
    max-height: calc(100vh - 40px);
    overflow-y: auto;
    padding: 26px 30px 28px;
    border-radius: 26px;
    border: 1px solid var(--border);
    background: linear-gradient(180deg, rgba(27, 31, 39, 0.92), rgba(18, 21, 27, 0.94));
    backdrop-filter: blur(18px);
    box-shadow: var(--shadow);
    animation: rise 0.5s var(--ease);
  }

  .steps {
    display: flex;
    gap: 6px;
    list-style: none;
    margin: 0 0 22px;
    padding: 0;
    font-size: 12px;
    color: var(--faint);
  }

  .steps li {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 4px 10px 4px 4px;
    border-radius: 99px;
  }

  .steps li.current {
    color: var(--text);
    background: var(--surface-2);
  }

  .steps li.done {
    color: var(--muted);
  }

  .dot {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 11px;
    font-weight: 700;
    border: 1px solid var(--border-strong);
  }

  .current .dot {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
  }

  .done .dot {
    background: var(--accent-soft);
    border-color: transparent;
    color: var(--accent);
  }

  .body {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  h1 {
    margin: 2px 0 0;
    font-size: 26px;
    letter-spacing: -0.02em;
    line-height: 1.15;
  }

  .lede {
    margin: -4px 0 4px;
    color: var(--muted);
    font-size: 14px;
  }

  .lede strong {
    color: var(--text);
    font-weight: 600;
  }

  .paths {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
  }

  .path {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    padding: 12px 12px 13px;
    border-radius: 16px;
    border: 1px solid var(--border);
    background: var(--surface);
    text-align: left;
    transition:
      border-color 0.15s,
      background 0.15s,
      transform 0.2s var(--ease);
  }

  .path:hover {
    border-color: var(--border-strong);
    transform: translateY(-1px);
  }

  .path.on {
    border-color: rgba(91, 228, 155, 0.65);
    background: linear-gradient(180deg, rgba(91, 228, 155, 0.09), rgba(91, 228, 155, 0.02));
  }

  .path-icon {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 10px;
    margin-bottom: 6px;
    background: var(--surface-2);
    color: var(--muted);
  }

  .path.on .path-icon {
    background: var(--accent);
    color: var(--accent-ink);
  }

  .path strong {
    font-size: 13.5px;
  }

  .path small {
    font-size: 11.5px;
    color: var(--muted);
    line-height: 1.35;
  }

  .detail {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px;
    border-radius: 16px;
    background: rgba(11, 12, 15, 0.55);
    border: 1px solid var(--border);
    min-height: 148px;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .chip {
    height: 30px;
    padding: 0 12px;
    border-radius: 99px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    font-size: 12.5px;
    transition:
      background 0.15s,
      border-color 0.15s;
  }

  .chip:hover {
    border-color: #3d4353;
  }

  .chip.on {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
    font-weight: 600;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .grow {
    flex: 1;
  }

  .label-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--accent);
    font-size: 12px;
    font-weight: 500;
  }

  .outcome {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    margin: 0;
    font-size: 12.5px;
    color: var(--warn);
  }

  .outcome :global(svg) {
    flex: none;
    margin-top: 2px;
  }

  .outcome.ok {
    color: var(--accent);
  }

  .footer {
    display: flex;
    justify-content: space-between;
    margin-top: 4px;
  }

  .ready {
    align-items: center;
    text-align: center;
  }

  .hero-avatar {
    padding: 8px;
  }

  .tips {
    list-style: none;
    padding: 0;
    margin: 0 0 6px;
    display: grid;
    gap: 8px;
    width: 100%;
    text-align: left;
  }

  .tips li {
    padding: 10px 14px;
    border-radius: 12px;
    background: var(--surface);
    border: 1px solid var(--border);
    font-size: 13px;
    color: var(--soft);
  }

  kbd {
    font-family: var(--mono);
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 6px;
    border: 1px solid var(--border-strong);
    background: var(--bg);
    color: var(--text);
  }

  .back {
    margin-top: -6px;
  }

  .spinner {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 2px solid var(--border-strong);
    border-top-color: var(--accent);
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  @keyframes turn {
    to {
      rotate: 360deg;
    }
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(10px) scale(0.99);
    }
  }

  @media (max-width: 560px) {
    .paths {
      grid-template-columns: 1fr;
    }
  }
</style>
