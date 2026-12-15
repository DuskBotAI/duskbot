<script lang="ts">
  import { api, errorText } from "../../lib/api";
  import type { ExportFormat, VaultImportReport } from "../../lib/types";
  import Icon from "../Icon.svelte";
  import Modal from "../Modal.svelte";

  let { onClose, onImported }: { onClose: () => void; onImported: () => void } = $props();

  const FORMATS: Record<ExportFormat, string> = { chrome: "Chrome or Edge", firefox: "Firefox", bitwarden: "Bitwarden", one_password: "1Password" };

  let fileName = $state("");
  let text = $state("");
  let replace = $state(false);
  let busy = $state(false);
  let failure = $state("");
  let report = $state<VaultImportReport | null>(null);
  let input = $state<HTMLInputElement>();

  async function choose(event: Event) {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    fileName = file.name;
    text = await file.text();
    failure = "";
  }

  async function run() {
    busy = true;
    failure = "";
    try {
      report = await api.vaultImportCsv(text, replace);
      text = "";
      onImported();
    } catch (error) {
      failure = errorText(error);
    } finally {
      busy = false;
    }
  }

  const rows = $derived(text ? text.trim().split(/\r?\n/).length - 1 : 0);
</script>

<Modal title={report ? "Import finished" : "Import logins"} {onClose} width={500}>
  {#if report}
    <div class="report">
      <p class="note">
        From a {FORMATS[report.format]} export.
        {#if report.replaced}{report.replaced} saved passwords were replaced.{/if}
        {#if report.withTotp}{report.withTotp === 1 ? "One login brought" : `${report.withTotp} logins brought`} its one-time code.{/if}
      </p>
      <div class="tally">
        <div class="stat ok"><strong>{report.added}</strong><span>added</span></div>
        <div class="stat"><strong>{report.duplicates}</strong><span>already saved</span></div>
        <div class="stat" class:warn={report.skipped > 0}><strong>{report.skipped}</strong><span>skipped</span></div>
      </div>
      {#if report.skipped > 0}
        <p class="skipped"><Icon name="x" size={12} stroke={2.4} /> Skipped rows were app logins, local pages, or lacked a website, user name or password.</p>
      {/if}
      <div class="guard">
        <Icon name="shield" size={16} />
        <p>New logins start with no bot access. Choose which bots may use each one. Then delete the export file: it holds your passwords in plain text.</p>
      </div>
      <div class="actions"><button class="btn primary" onclick={onClose}>Done</button></div>
    </div>
  {:else}
    <p class="note">Export your passwords as CSV from Chrome, Edge, Firefox, Bitwarden or 1Password, then choose the file. Silas recognises the format by its columns.</p>
    <input bind:this={input} type="file" accept=".csv,text/csv" hidden onchange={choose} />
    <button class="drop" onclick={() => input?.click()}>
      <Icon name={fileName ? "file" : "upload"} size={20} />
      {#if fileName}
        <strong>{fileName}</strong>
        <small>{rows} rows · choose another file</small>
      {:else}
        <strong>Choose a CSV export</strong>
        <small>Nothing leaves this computer</small>
      {/if}
    </button>
    <label class="check"><input type="checkbox" bind:checked={replace} /> Replace saved passwords for logins already in the vault</label>
    {#if failure}<p class="note warn-text">{failure}</p>{/if}
    <div class="actions">
      <button class="btn ghost" onclick={onClose}>Cancel</button>
      <button class="btn primary" disabled={!text || busy} onclick={run}>{busy ? "Importing…" : "Import"}</button>
    </div>
  {/if}
</Modal>

<style>
  .drop {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 22px;
    border-radius: var(--r-lg);
    border: 1.5px dashed var(--border-strong);
    background: var(--bg);
    color: var(--accent);
    transition: border-color 0.15s;
  }

  .drop:hover {
    border-color: rgba(91, 228, 155, 0.5);
  }

  .drop strong {
    margin-top: 4px;
    font-size: 13.5px;
    color: var(--text);
  }

  .drop small {
    font-size: 12px;
    color: var(--muted);
  }

  .check {
    font-size: 13px;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }

  .report {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .tally {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .stat {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 12px 14px;
    border-radius: var(--r-md);
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .stat strong {
    font-size: 24px;
    letter-spacing: -0.02em;
  }

  .stat span {
    font-size: 12px;
    color: var(--muted);
  }

  .stat.ok strong {
    color: var(--accent);
  }

  .stat.warn strong {
    color: var(--warn);
  }

  .skipped {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    padding: 10px 12px;
    border-radius: var(--r-md);
    background: var(--warn-soft);
    font-size: 12.5px;
    color: var(--soft);
  }

  .skipped :global(svg) {
    flex: none;
    color: var(--warn);
  }

  .guard {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .guard :global(svg) {
    flex: none;
    margin-top: 2px;
  }

  .guard p {
    margin: 0;
    font-size: 12.5px;
    color: var(--soft);
  }
</style>
