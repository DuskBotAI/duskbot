<script lang="ts">
  import { app } from "../../lib/state.svelte";
</script>

<h2>You</h2>
<p class="lede">This device’s profile and how Silas moves.</p>

<section class="panel">
  <div class="me">
    <span class="initial">{(app.profile?.displayName ?? "?").slice(0, 1).toUpperCase()}</span>
    <div>
      <strong>{app.profile?.displayName ?? "You"}</strong>
      <span class="note">Local profile on this device · no account</span>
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

<style>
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
    background: linear-gradient(140deg, #2b3a33, #1a2420);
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
