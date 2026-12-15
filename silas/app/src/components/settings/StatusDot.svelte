<script lang="ts">
  import type { ConnectorState } from "../../lib/types";

  let { state }: { state: ConnectorState } = $props();

  const LABELS: Record<ConnectorState, string> = { ok: "Working", error: "Needs attention", off: "Off", unknown: "Not checked" };
</script>

<span class="dot {state}" role="img" aria-label={LABELS[state]} title={LABELS[state]}></span>

<style>
  .dot {
    display: inline-block;
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--faint);
  }

  .ok {
    background: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  .error {
    background: var(--warn);
    box-shadow: 0 0 0 3px var(--warn-soft);
  }

  .unknown {
    background: transparent;
    border: 1.5px solid var(--muted);
  }
</style>
