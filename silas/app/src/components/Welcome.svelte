<script lang="ts">
  import { onMount } from "svelte";
  import { api, errorText } from "../lib/api";
  import { app } from "../lib/state.svelte";
  import { TEMPLATES, type BotTemplate } from "../lib/templates";
  import BotAvatar from "./BotAvatar.svelte";
  import Brand from "./Brand.svelte";

  let {
    onStart,
    onSkip,
    finishing,
    failure,
  }: {
    onStart: (picked: BotTemplate | null) => void;
    onSkip: () => void;
    finishing: boolean;
    failure: string | null;
  } = $props();

  const TURN_MS = 4200;
  /** Where each template's bot sits, as a percentage of the scene. */
  const SEATS: Record<string, { x: number; y: number; world: number; size: number }> = {
    research: { x: 20, y: 24, world: 1, size: 84 },
    "job-hunt": { x: 80, y: 19, world: 2, size: 74 },
    inbox: { x: 17, y: 77, world: 6, size: 78 },
    planner: { x: 82, y: 73, world: 3, size: 96 },
  };
  const crew = TEMPLATES.flatMap((template) => (SEATS[template.id] ? [{ template, seat: SEATS[template.id] }] : []));

  const returning = app.profile;
  let name = $state("");
  let nameError = $state<string | null>(null);
  let busy = $state(false);

  let turn = $state(0);
  let hovered = $state<string | null>(null);
  let picked = $state<string | null>(null);

  const speaking = $derived(crew.find((c) => c.template.id === (hovered ?? picked)) ?? crew[turn % crew.length]);
  const pickedBot = $derived(crew.find((c) => c.template.id === picked)?.template ?? null);
  const validName = $derived.by(() => {
    const trimmed = name.trim();
    return trimmed.length > 0 && [...trimmed].length <= 60 && ![...trimmed].some((char) => char < " " || char === "\u007f");
  });

  onMount(() => {
    const timer = setInterval(() => {
      if (!hovered && !picked && !app.reducedMotion) turn += 1;
    }, TURN_MS);
    return () => clearInterval(timer);
  });

  async function start(event: SubmitEvent) {
    event.preventDefault();
    if (returning) return onStart(pickedBot);
    if (!validName) return;
    busy = true;
    try {
      app.profile = await api.profileCreate(name);
      onStart(pickedBot);
    } catch (error) {
      nameError = errorText(error);
    } finally {
      busy = false;
    }
  }
</script>

<main class="welcome">
  <div class="layout">
    <form class="intro" onsubmit={start}>
      <h1>{returning ? `Welcome back, ${returning.displayName}` : "Welcome to Silas"}</h1>
      <p class="lede">
        {#if returning}
          Go through setup again whenever you like. The bots and chats you have stay as they are.
        {:else}
          Your own crew of bots. They chat, remember what matters, work in their own browser, and ask you before anything risky.
        {/if}
      </p>

      {#if !returning}
        <label class="field">
          <span>What should they call you?</span>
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
        {#if nameError}<p class="problem" role="alert">{nameError}</p>{/if}
      {/if}

      <div class="actions">
        <button class="btn primary block" type="submit" disabled={busy || (!returning && !validName)}>
          {returning ? "Start setup" : "Get started"}
        </button>
        {#if returning}<button class="btn ghost block" type="button" onclick={onSkip} disabled={finishing}>Back to my bots</button>{/if}
      </div>
      {#if failure}<p class="problem" role="alert">{failure}</p>{/if}

      <p class="note" aria-live="polite">
        {#if pickedBot}
          {pickedBot.name} will be your first bot. You can change that during setup.
        {:else if returning}
          Every step can be skipped.
        {:else}
          No account needed. Setup takes about a minute, and you can skip any step.
        {/if}
      </p>
    </form>

    <section class="crew" aria-label="Bots you can start with">
      <div class="scene">
        <svg class="lines" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="48" r="26" />
          <circle cx="50" cy="48" r="41.5" />
        </svg>
        <span class="moon">
          <Brand size={148} tile={false} look={{ x: (speaking.seat.x - 50) / 32, y: (speaking.seat.y - 48) / 29 }} />
        </span>
        {#each crew as { template, seat }, i (template.id)}
          <button
            type="button"
            class="bot"
            class:active={speaking.template.id === template.id}
            aria-pressed={picked === template.id}
            style:left="{seat.x}%"
            style:top="{seat.y}%"
            style:--from-x="{(50 - seat.x) * 4}px"
            style:--from-y="{(48 - seat.y) * 4}px"
            style:--i={i}
            onclick={() => (picked = picked === template.id ? null : template.id)}
            onmouseenter={() => (hovered = template.id)}
            onmouseleave={() => (hovered = null)}
            onfocus={() => (hovered = template.id)}
            onblur={() => (hovered = null)}
          >
            <BotAvatar index={seat.world} size={seat.size} motion={speaking.template.id === template.id ? "talking" : "idle"} />
            <span class="name">{template.name}</span>
          </button>
        {/each}
      </div>
      {#key speaking.template.id}
        <div class="speech">
          <strong>{speaking.template.title}</strong>
          <p>{speaking.template.blurb}</p>
        </div>
      {/key}
    </section>
  </div>
</main>

<style>
  .welcome {
    height: 100%;
    overflow-y: auto;
    background: radial-gradient(48% 60% at 72% 44%, var(--accent-soft), transparent 75%), var(--bg);
  }

  .layout {
    min-height: 100%;
    max-width: 1180px;
    margin: 0 auto;
    padding: 32px 48px;
    display: grid;
    grid-template-columns: minmax(300px, 380px) minmax(0, 1fr);
    align-items: center;
    gap: 56px;
  }

  .intro {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  h1 {
    margin: 0;
    font-family: var(--serif);
    font-size: 46px;
    font-weight: 500;
    line-height: 1.08;
    letter-spacing: -0.015em;
    overflow-wrap: anywhere;
  }

  .lede {
    margin: 0 0 10px;
    font-size: 16px;
    line-height: 1.55;
    color: var(--soft);
  }

  .input {
    height: 46px;
    font-size: 15.5px;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .note,
  .problem {
    margin: 0;
    font-size: 13px;
    color: var(--muted);
  }

  .note {
    min-height: 3em;
  }

  .problem {
    color: var(--warn);
  }

  .crew {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
  }

  .scene {
    position: relative;
    width: min(100%, 540px, 66vh);
    aspect-ratio: 1;
  }

  .lines {
    position: absolute;
    inset: 0;
    overflow: visible;
    fill: none;
    stroke: var(--accent-hairline);
    stroke-width: 0.22;
  }

  .moon {
    position: absolute;
    left: 50%;
    top: 48%;
    translate: -50% -50%;
  }

  .bot {
    position: absolute;
    translate: -50% -50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 10px 12px 8px;
    border-radius: 20px;
    animation: launch 0.9s var(--ease) calc(var(--i) * 90ms + 120ms) backwards;
  }

  .name {
    padding: 2px 11px;
    border-radius: 99px;
    font-size: 13px;
    font-weight: 500;
    color: var(--muted);
    transition:
      color 0.2s,
      background 0.2s;
  }

  .bot.active .name {
    color: var(--text);
    background: var(--surface-2);
  }

  .bot[aria-pressed="true"] .name {
    color: var(--accent-ink);
    background: var(--accent);
  }

  .speech {
    max-width: 380px;
    min-height: 74px;
    text-align: center;
    animation: speak 0.35s ease-out;
  }

  .speech strong {
    font-size: 15px;
    font-weight: 600;
  }

  .speech p {
    margin: 3px 0 0;
    color: var(--muted);
    text-wrap: balance;
  }

  @keyframes launch {
    from {
      opacity: 0;
      transform: translate(var(--from-x), var(--from-y)) scale(0.3);
    }
  }

  @keyframes speak {
    from {
      opacity: 0;
    }
  }

  @media (max-width: 860px) {
    .layout {
      grid-template-columns: minmax(0, 440px);
      justify-content: center;
      align-content: center;
      gap: 24px;
      padding: 24px 24px calc(24px + env(safe-area-inset-bottom));
    }

    .crew {
      order: -1;
    }

    .scene {
      width: min(100%, 540px);
      aspect-ratio: auto;
      height: 250px;
    }

    .lines {
      display: none;
    }

    .moon {
      zoom: 0.6;
    }

    .bot {
      zoom: 0.74;
    }

    h1 {
      font-size: 34px;
    }

    .speech {
      min-height: 66px;
    }

    .note {
      min-height: 0;
    }
  }
</style>
