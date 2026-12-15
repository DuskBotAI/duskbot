<script lang="ts">
  import { tick } from "svelte";
  import { mentionAt, mentionMatches } from "../lib/rooms.svelte";
  import { app } from "../lib/state.svelte";
  import type { Bot } from "../lib/types";
  import BotAvatar from "./BotAvatar.svelte";
  import Icon from "./Icon.svelte";

  let { host, members, draftKey }: { host: HTMLElement | undefined; members: Bot[]; draftKey: string } = $props();

  interface Option {
    id: string;
    name: string;
    detail: string;
  }

  let field = $state<HTMLTextAreaElement | null>(null);
  let caret = $state(0);
  let focused = $state(false);
  let index = $state(0);
  let dismissedAt = $state<number | null>(null);

  const text = $derived(app.drafts[draftKey] ?? "");
  const at = $derived(focused ? mentionAt(text, Math.min(caret, text.length)) : null);
  const options = $derived.by((): Option[] => {
    if (!at || dismissedAt === at.start) return [];
    const found: Option[] = mentionMatches(members, at.query).map((b) => ({ id: b.id, name: b.name, detail: b.title }));
    if (members.length > 1 && "everyone".startsWith(at.query.toLowerCase())) {
      found.push({ id: "", name: "everyone", detail: "Every member replies in turn" });
    }
    return found;
  });
  const active = $derived(Math.min(index, Math.max(0, options.length - 1)));

  $effect(() => {
    void at?.query;
    index = 0;
  });

  $effect(() => {
    const target = host?.querySelector("textarea") ?? null;
    field = target;
    if (!target) return;
    const sync = () => {
      caret = target.selectionStart ?? 0;
      const current = mentionAt(target.value, caret);
      if (!current || current.start !== dismissedAt) dismissedAt = null;
    };
    const onFocus = () => {
      focused = true;
      sync();
    };
    const onBlur = () => (focused = false);
    const onKey = (event: KeyboardEvent) => {
      if (!options.length || event.isComposing) return;
      const handled = ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(event.key) && !(event.key === "Enter" && event.shiftKey);
      if (!handled) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "ArrowDown") index = (active + 1) % options.length;
      else if (event.key === "ArrowUp") index = (active - 1 + options.length) % options.length;
      else if (event.key === "Escape") dismissedAt = at?.start ?? null;
      else void pick(options[active]);
    };
    target.addEventListener("input", sync);
    target.addEventListener("click", sync);
    target.addEventListener("keyup", sync);
    target.addEventListener("focus", onFocus);
    target.addEventListener("blur", onBlur);
    target.addEventListener("keydown", onKey);
    focused = document.activeElement === target;
    return () => {
      target.removeEventListener("input", sync);
      target.removeEventListener("click", sync);
      target.removeEventListener("keyup", sync);
      target.removeEventListener("focus", onFocus);
      target.removeEventListener("blur", onBlur);
      target.removeEventListener("keydown", onKey);
    };
  });

  async function pick(option: Option) {
    if (!at || !field) return;
    const before = text.slice(0, at.start);
    const after = text.slice(Math.min(caret, text.length)).replace(/^\S*/, "");
    const inserted = `@${option.name} `;
    app.drafts[draftKey] = `${before}${inserted}${after.replace(/^ /, "")}`;
    const position = before.length + inserted.length;
    await tick();
    field.focus();
    field.setSelectionRange(position, position);
    caret = position;
  }
</script>

{#if options.length}
  <div class="mentions" role="listbox" aria-label="Mention a bot">
    {#each options as option, i (option.id || option.name)}
      <button
        role="option"
        aria-selected={i === active}
        class:active={i === active}
        onmousedown={(e) => e.preventDefault()}
        onmouseenter={() => (index = i)}
        onclick={() => pick(option)}
      >
        {#if option.id}
          <BotAvatar index={app.avatars.get(option.id) ?? 0} size={22} motion="still" ring={false} />
        {:else}
          <span class="all"><Icon name="users" size={13} /></span>
        {/if}
        <span class="name">@{option.name}</span>
        {#if option.detail}<span class="detail">{option.detail}</span>{/if}
      </button>
    {/each}
    <p class="hint"><kbd>↑</kbd><kbd>↓</kbd> choose · <kbd>Enter</kbd> insert · <kbd>Esc</kbd> close</p>
  </div>
{/if}

<style>
  .mentions {
    position: absolute;
    left: 12px;
    bottom: calc(100% + 8px);
    width: min(320px, calc(100% - 24px));
    padding: 6px;
    border-radius: 14px;
    border: 1px solid var(--border-strong);
    background: var(--surface-2);
    box-shadow: var(--shadow);
    z-index: 30;
    animation: pop 0.16s var(--ease);
  }

  button {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    height: 36px;
    padding: 0 8px;
    border-radius: 9px;
    font-size: 13px;
    text-align: left;
    color: var(--soft);
  }

  button.active {
    background: var(--raised);
    color: var(--text);
  }

  .all {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 99px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .name {
    font-weight: 600;
    white-space: nowrap;
  }

  .detail {
    flex: 1;
    min-width: 0;
    font-size: 12px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .hint {
    margin: 4px 8px 2px;
    font-size: 11px;
    color: var(--faint);
  }

  kbd {
    padding: 0 4px;
    margin-right: 2px;
    border-radius: 4px;
    border: 1px solid var(--border-strong);
    font-family: var(--mono);
    font-size: 10px;
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
</style>
