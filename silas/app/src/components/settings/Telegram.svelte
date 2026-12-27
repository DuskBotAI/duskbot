<script lang="ts">
  import { api, errorText } from "../../lib/api";
  import { openExternal } from "../../lib/links";
  import { app } from "../../lib/state.svelte";
  import type { TelegramStatus } from "../../lib/types";
  import Icon from "../Icon.svelte";

  let status = $state<TelegramStatus | null>(null);
  let token = $state("");
  let busy = $state(false);
  let failure = $state("");

  async function run(step: () => Promise<TelegramStatus>) {
    busy = true;
    failure = "";
    try {
      status = await step();
      return true;
    } catch (error) {
      failure = errorText(error);
      return false;
    } finally {
      busy = false;
    }
  }

  async function connect(event: SubmitEvent) {
    event.preventDefault();
    if (await run(() => api.telegramConnect(token))) token = "";
  }

  $effect(() => {
    void run(api.telegramStatus);
    const tick = setInterval(async () => {
      if (busy) return;
      try {
        const next = await api.telegramStatus();
        if (next.owner && status && !status.owner) app.toast("Telegram is connected. Say hello to your bot there.");
        status = next;
      } catch {
        // The next tick tries again.
      }
    }, 3000);
    return () => clearInterval(tick);
  });
</script>

<section class="panel">
  <div class="head">
    <h3>Telegram</h3>
    {#if status?.owner && !status.problem}<span class="ready"><Icon name="check" size={13} /> Connected</span>{/if}
  </div>

  {#if !status}
    <p class="note">{failure || "Checking…"}</p>
  {:else if !status.username}
    <p class="note">Message your bots, get alerts and approve steps from anywhere, in the free Telegram app. Setup takes about two minutes.</p>
    <ol>
      <li>
        In Telegram, open <button class="link" onclick={() => openExternal("https://t.me/BotFather")}>@BotFather</button> and send <span class="mono">/newbot</span>.
      </li>
      <li>Give your bot any name, then copy the token that BotFather sends you.</li>
      <li>Paste the token here. Only you will be able to use the bot.</li>
    </ol>
    <form onsubmit={connect}>
      <input class="input" type="password" autocomplete="off" spellcheck="false" placeholder="Bot token" aria-label="Bot token" bind:value={token} />
      <button class="btn primary" disabled={busy || !token.trim()}>{busy ? "Connecting…" : "Connect"}</button>
    </form>
    {#if failure}<p class="note warn-text" role="alert">{failure}</p>{/if}
  {:else}
    {#if status.problem}<p class="note warn-text" role="status">{status.problem}</p>{/if}
    {#if status.link}
      <div class="pair">
        <div class="qr" aria-hidden="true">{#if status.qrSvg}{@html status.qrSvg}{/if}</div>
        <div class="how">
          <strong>Link your account</strong>
          <p class="note">Scan this with your phone's camera, then press Start in Telegram. The code works once, for 15 minutes.</p>
          <div class="row"><button class="btn small" onclick={() => openExternal(status!.link!)}><Icon name="external" size={13} /> Open Telegram here instead</button></div>
        </div>
      </div>
    {:else if !status.owner}
      <p class="note">@{status.username} is ready, but no Telegram account is linked to it yet.</p>
      <div class="row"><button class="btn primary" disabled={busy} onclick={() => run(api.telegramNewLink)}>Link my account</button></div>
    {/if}
    {#if status.owner}
      <p class="note">{status.owner} talks to your bots through @{status.username}. Silas has to be running on this computer.</p>
      <label class="toggle">
        <span>
          <strong>Alerts on my phone</strong>
          <small>Replies, routine results, check-ins and steps that need approval, while the Silas window isn't in front.</small>
        </span>
        <input type="checkbox" class="switch" checked={status.alerts} disabled={busy} onchange={(e) => run(() => api.telegramAlertsSet(e.currentTarget.checked))} />
      </label>
    {/if}
    <div class="row">
      {#if status.owner && !status.link}<button class="btn small" disabled={busy} onclick={() => run(api.telegramNewLink)}>Link another account instead</button>{/if}
      <button class="btn small ghost danger" disabled={busy} onclick={() => run(api.telegramDisconnect)}>Disconnect</button>
    </div>
    {#if failure}<p class="note warn-text" role="alert">{failure}</p>{/if}
  {/if}
  <p class="note small">What you and your bots write there passes through Telegram, which can read messages to bots.</p>
</section>

<style>
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .ready {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 13px;
    color: var(--ok);
  }

  .note {
    margin: 0;
    line-height: 1.55;
  }

  .small {
    font-size: 12px;
  }

  ol {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding-left: 20px;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--soft);
  }

  .link {
    color: var(--accent);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .mono {
    font-family: var(--mono);
    font-size: 12.5px;
    color: var(--text);
  }

  form {
    display: flex;
    gap: 8px;
  }

  form .input {
    flex: 1;
    min-width: 0;
  }

  .pair {
    display: flex;
    align-items: center;
    gap: 22px;
  }

  .qr {
    flex: none;
    width: 148px;
    height: 148px;
    padding: 8px;
    border-radius: 14px;
    background: #fff;
  }

  .qr :global(svg) {
    width: 100%;
    height: 100%;
  }

  .how {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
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

  @media (max-width: 719px) {
    .pair {
      flex-direction: column;
      align-items: stretch;
    }

    .qr {
      align-self: center;
    }
  }
</style>
