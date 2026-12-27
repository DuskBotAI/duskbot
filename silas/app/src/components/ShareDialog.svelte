<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { timeLabel } from "../lib/format";
  import { openExternal } from "../lib/links";
  import { pages } from "../lib/pages.svelte";
  import { remote } from "../lib/remote";
  import type { Page, Sharing } from "../lib/types";
  import Icon from "./Icon.svelte";
  import Modal from "./Modal.svelte";
  import CloudflareSetup from "./settings/CloudflareSetup.svelte";

  let { page, onClose }: { page: Page; onClose: () => void } = $props();

  let busy = $state("");
  let failure = $state("");
  let copied = $state(false);
  let made = $state(false);

  const sharing = $derived(pages.sharing);
  const share = $derived(pages.shareOf(page.id));
  const stale = $derived(share && share.pageUpdatedAt !== page.updatedAt);

  $effect(() => void pages.loadSharing());

  async function run(what: string, step: () => Promise<Sharing>): Promise<boolean> {
    busy = what;
    failure = "";
    try {
      pages.sharing = await step();
      return true;
    } catch (error) {
      failure = errorText(error);
      return false;
    } finally {
      busy = "";
    }
  }

  async function publish() {
    const first = !share;
    if (await run("publish", () => api.pageShare(page.id, page.updatedAt))) made = first;
  }

  async function copy() {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(share.link);
      copied = true;
      setTimeout(() => (copied = false), 1600);
    } catch {
      failure = "Couldn’t copy. Select the link and copy it yourself.";
    }
  }
</script>

<Modal title={share ? "Shared by link" : "Share by link"} width={480} {onClose}>
  {#if !sharing}
    <p class="note">Checking…</p>
  {:else if !sharing.account || !sharing.address}
    {#if remote.active}
      <p class="note">Shared pages live on your own free Cloudflare account. Open Silas on your computer to connect it once, then you can share from here.</p>
    {:else}
      <CloudflareSetup />
    {/if}
  {:else if share}
    <div class="link">
      <input class="input" readonly value={share.link} aria-label="Link" onfocus={(e) => e.currentTarget.select()} />
      <button class="btn primary" onclick={copy}><Icon name={copied ? "check" : "copy"} size={14} /> {copied ? "Copied" : "Copy"}</button>
      <button class="btn" title="Open the link" aria-label="Open the link" onclick={() => openExternal(share.link)}><Icon name="external" size={14} /></button>
    </div>
    <p class="note">Anyone with this link can read the page.{made ? " A new link can take a minute to start working." : ""}</p>
    {#if stale && !share.live}
      <div class="stale">
        <span class="note">The page has changed. The link still shows the version from {timeLabel(share.pageUpdatedAt)}.</span>
        <button class="btn small" disabled={Boolean(busy)} onclick={publish}>{busy === "publish" ? "Updating…" : "Update the link"}</button>
      </div>
    {/if}
    <label class="toggle">
      <span>
        <strong>Keep the link up to date</strong>
        <small>Everything your bots add to this page later goes online without asking you.</small>
      </span>
      <input
        type="checkbox"
        class="switch"
        checked={share.live}
        disabled={Boolean(busy)}
        onchange={async (e) => {
          const box = e.currentTarget;
          if (!(await run("live", () => api.pageShareLive(page.id, box.checked)))) box.checked = !box.checked;
        }}
      />
    </label>
    <div class="foot">
      <button class="btn ghost danger" disabled={Boolean(busy)} onclick={() => run("stop", () => api.pageUnshare(page.id))}>{busy === "stop" ? "Stopping…" : "Stop sharing"}</button>
      <button class="btn" onclick={onClose}>Done</button>
    </div>
  {:else}
    <p class="note">Anyone who gets the link can read “{page.title}”, without signing in. Check that it holds nothing private.</p>
    <p class="note">The link can’t be guessed, search engines are asked not to list it, and you can stop sharing at any time. Buttons stay in Silas, and visitors can’t change anything.</p>
    <div class="foot">
      <button class="btn" onclick={onClose}>Cancel</button>
      <button class="btn primary" disabled={Boolean(busy)} onclick={publish}>{busy ? "Creating…" : "Create link"}</button>
    </div>
  {/if}
  {#if failure || (share && sharing?.problem)}<p class="note warn-text" role="alert">{failure || sharing?.problem}</p>{/if}
</Modal>

<style>
  .note {
    margin: 0;
    line-height: 1.55;
  }

  .link {
    display: flex;
    gap: 8px;
  }

  .link .input {
    flex: 1;
    min-width: 0;
    font-family: var(--mono);
    font-size: 12.5px;
  }

  .stale {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--surface-2);
  }

  .stale .btn {
    flex: none;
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

  .foot {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
