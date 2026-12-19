<script lang="ts">
  import { app } from "../../lib/state.svelte";
  import { restartOnboarding } from "../../lib/onboarding";
  import { theme, type ThemeChoice } from "../../lib/theme.svelte";
  import AboutYouEditor from "./AboutYouEditor.svelte";

  const themes: { id: ThemeChoice; label: string }[] = [
    { id: "system", label: "System" },
    { id: "dark", label: "Dark" },
    { id: "light", label: "Light" },
  ];
</script>

<h2>You</h2>
<p class="lede">This device’s profile, what your bots know about you, and how Silas looks and moves.</p>

<section class="panel">
  <div class="me">
    <span class="initial">{(app.profile?.displayName ?? "?").slice(0, 1).toUpperCase()}</span>
    <div>
      <strong>{app.profile?.displayName ?? "You"}</strong>
      <span class="note">Local profile on this device · no account</span>
    </div>
  </div>
</section>

<AboutYouEditor />

<section class="panel">
  <div class="toggle">
    <span>
      <strong id="theme-label">Theme</strong>
      <small>{theme.choice === "system" ? `Follows your system, now ${theme.resolved}.` : "Saved on this device."}</small>
    </span>
    <div class="segmented" role="radiogroup" aria-labelledby="theme-label">
      {#each themes as option (option.id)}
        <button role="radio" aria-checked={theme.choice === option.id} class:on={theme.choice === option.id} onclick={() => theme.set(option.id)}>
          {option.label}
        </button>
      {/each}
    </div>
  </div>
</section>

<section class="panel">
  <label class="toggle">
    <span>
      <strong>Reduce motion</strong>
      <small>Stops floating avatars, typing bounces and slide-ins.{app.systemReducedMotion ? " Your system already asks for less motion." : ""}</small>
    </span>
    <input
      type="checkbox"
      class="switch"
      checked={app.workspace.reducedMotion}
      onchange={(e) => app.setReducedMotion(e.currentTarget.checked)}
    />
  </label>
</section>

<section class="panel">
  <div class="toggle">
    <span>
      <strong>Setup</strong>
      <small>Walk through connecting an AI, a first bot from a template and importing chats again.</small>
    </span>
    <button class="btn small" onclick={restartOnboarding}>Run setup again</button>
  </div>
</section>

<style>
  .segmented {
    display: inline-flex;
    flex: none;
    padding: 3px;
    gap: 2px;
    border-radius: 99px;
    border: 1px solid var(--border-strong);
    background: var(--bg);
  }

  .segmented button {
    height: 28px;
    padding: 0 13px;
    border-radius: 99px;
    font-size: 12.5px;
    font-weight: 550;
    color: var(--muted);
    transition:
      background 0.15s,
      color 0.15s;
  }

  .segmented button:hover {
    color: var(--text);
  }

  .segmented button.on {
    background: var(--surface-2);
    color: var(--text);
    box-shadow: inset 0 0 0 1px var(--border-strong);
  }

  .me {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .me div {
    display: flex;
    flex-direction: column;
  }

  .initial {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 700;
    font-size: 19px;
    box-shadow: inset 0 0 0 1px rgba(91, 228, 155, 0.25);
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
</style>
