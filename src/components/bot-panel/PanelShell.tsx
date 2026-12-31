import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { botAccentScope } from "@/lib/bot-accent";
import { EASE_OUT, PANEL_PUSH, SWAP } from "@/lib/motion-presets";
import { MotionDiv, MotionSpan } from "../ui/SheetMotion";
import { t } from "@/lib/i18n";
import type { Bot, BotSettingsSection } from "@/state/store";
import { Icon } from "../Icon";
import { useCaptionChrome } from "../DesktopCapabilities";
import type { useBotSettingsDerived } from "../bot-settings/useBotSettingsDerived";
import { TabBoundary } from "./TabBoundary";
import { onePagePanel, panelTabs, phoneApp, screenViewAllowed } from "@/lib/store-app";
import { wakeSystemControls } from "@/lib/system-control";
import { feel, phoneTabFade, phoneTabSlide } from "@/mobile/motion";
import { closesOnBack } from "@/mobile/Sheet";
import { AndroidPageBar } from "@/mobile/AndroidPageBar";
import { BotQuickActions } from "@/mobile/PanelQuickActions";
import { PanelComputerPage } from "@/mobile/PanelComputerPage";
import { SheetPush } from "@/mobile/SheetPush";
import { PAGES, resolveTarget, TAB_LABEL, type PanelTab, type PanelTarget, type SimplePageId } from "./page-registry";
import { lazyScreen } from "../lazy-screen";
import { linkTarget, usePanelLink, type PanelLink } from "./panel-link";
import { PanelHero } from "./PanelHero";
import { PanelResizeEdge } from "./PanelResizeEdge";
import { PanelShareMenu } from "./PanelShareMenu";
import { roundButtonCls } from "./rows";
import { SegmentedTabs } from "../ui/SegmentedTabs";

export const PanelDetailsTab = lazyScreen("BotPanelDetails", async () => (await import("./DetailsTab")).DetailsTab);
export const PanelAdvancedTab = lazyScreen("BotPanelAdvanced", async () => (await import("./AdvancedTab")).AdvancedTab);
export const PanelAvatarEditor = lazyScreen("BotPanelAvatar", async () => (await import("./AvatarEditorCard")).AvatarEditorCard);
export const PanelPageBody = lazyScreen("BotPanelPages", async () => (await import("./pages")).PageBody);
export const PanelComputerTab = lazyScreen("BotPanelComputer", async () => (await import("./ComputerTab")).ComputerTab);

function initialTarget(section: BotSettingsSection | null, link: PanelLink | null): PanelTarget {
  return section ? resolveTarget(linkTarget(section, link)) : { tab: "details" };
}

/** The tab a target is on. Drawn as one page, a page of the Computer tab opens over the settings, not over the computer. */
function landingTab(target: PanelTarget): PanelTab {
  return onePagePanel() && target.page ? "details" : target.tab;
}

export function BotPanel({ bot, derived, linkedSection, computerRequest = 0, onClose }: {
  bot: Bot;
  derived: ReturnType<typeof useBotSettingsDerived>;
  linkedSection: BotSettingsSection | null;
  /** Each request to show the bot's computer lands on the Computer tab, even when the panel was already open. */
  computerRequest?: number;
  onClose: () => void;
}) {
  const { dragProps } = useCaptionChrome();
  const link = usePanelLink();
  const [tab, setTab] = useState<PanelTab>(() => { const first = landingTab(initialTarget(linkedSection, link)); return panelTabs().includes(first) ? first : "details"; });
  const [stack, setStack] = useState<SimplePageId[]>(() => {
    const page = initialTarget(linkedSection, link).page;
    return page ? [page] : [];
  });
  const [anchor, setAnchor] = useState<string | null>(() => initialTarget(linkedSection, link).anchor ?? null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingInstructions, setEditingInstructions] = useState(() => Boolean(initialTarget(linkedSection, link).editInstructions));
  const bodyRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const page = stack.at(-1) ?? null;

  const scrollTop = () => bodyRef.current?.scrollTo({ top: 0 });
  const go = (to: PanelTarget) => {
    const target = resolveTarget(to);
    if (!panelTabs().includes(target.tab)) return;
    setTab(landingTab(target));
    setStack(target.page ? [target.page] : []);
    setAnchor(target.anchor ?? null);
    setEditorOpen(false);
    setEditingInstructions(Boolean(target.editInstructions));
    scrollTop();
  };
  // only a tab picked from the tabs swaps in; coming back from a page, the list is simply there under the wipe
  const [tabSwapped, setTabSwapped] = useState(false);
  const openTab = (next: PanelTab) => {
    wakeSystemControls();
    go({ tab: next });
    setTabSwapped(true);
  };
  const openPage = (next: SimplePageId) => {
    if (next === "settings") return go({ tab: "advanced" });
    wakeSystemControls();
    setStack((current) => [...current, next]);
    setEditorOpen(false);
    setEditingInstructions(false);
    scrollTop();
  };
  const closeEditor = useCallback(() => {
    setEditorOpen(false);
    wakeSystemControls();
    // The card held focus: hand it back to the avatar that opened it, before the card goes, not to the page body.
    editorRef.current?.querySelector<HTMLElement>("[data-panel-avatar]")?.focus();
  }, []);
  const phone = phoneApp();
  const onePage = onePagePanel();
  useEffect(() => (phone && editorOpen ? closesOnBack(closeEditor) : undefined), [phone, editorOpen, closeEditor]);
  const back = () => {
    wakeSystemControls();
    setTabSwapped(false);
    setStack((current) => current.slice(0, -1));
    scrollTop();
  };

  // A new link re-runs this even when it names the section already linked, so a repeated link lands there again.
  useEffect(() => {
    if (linkedSection) go(linkTarget(linkedSection, link));
  }, [linkedSection, link]);
  const shownRequest = useRef(computerRequest);
  useEffect(() => {
    if (shownRequest.current === computerRequest) return;
    shownRequest.current = computerRequest;
    go({ tab: "computer" });
  }, [computerRequest]);

  useEffect(() => {
    if (!anchor) return;
    bodyRef.current?.querySelector(`[data-panel-card="${anchor}"]`)?.scrollIntoView({ block: "start" });
    setAnchor(null);
  }, [anchor, page, tab]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const target = event.target as Partial<Element> | null;
    const inDialog = typeof target?.closest === "function" ? target.closest('[role="dialog"], [role="alertdialog"]') : null;
    // A dialog of its own (one this panel opened, perhaps portaled) owns its Escape; the settings dialog this panel
    // sits in, and the avatar editor, do not.
    const ownDialog = inDialog && !inDialog.contains(event.currentTarget) && inDialog !== editorRef.current && !editorRef.current?.contains(inDialog);
    if (ownDialog) return;
    if (editorOpen) closeEditor();
    else if (stack.length > 0) back();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const backLabel = stack.length > 1 ? t(PAGES[stack[stack.length - 2]!].title, { name: bot.name }) : t(TAB_LABEL[tab]);

  // a deeper page pushes in from the right, a shallower one slides back: Grok's wipe navigation
  const depth = stack.length;
  const nav = useRef({ depth, direction: 1 });
  if (nav.current.depth !== depth) nav.current = { depth, direction: depth > nav.current.depth ? 1 : -1 };
  const direction = nav.current.direction;
  const prefersReduced = useReducedMotion();
  const reduced = prefersReduced || (typeof document !== "undefined" && document.documentElement.dataset.reducedMotion === "true");
  const viewKey = page === null ? "tabs" : `${depth}:${page}`;
  const order = panelTabs();
  const tabMove = useRef({ tab, direction: 1, span: 1 });
  if (tabMove.current.tab !== tab) {
    const delta = order.indexOf(tab) - order.indexOf(tabMove.current.tab);
    tabMove.current = { tab, direction: delta >= 0 ? 1 : -1, span: Math.max(1, Math.abs(delta)) };
  }

  const tabContent = (
    <>
      {tab === "details" && <PanelDetailsTab bot={bot} derived={derived} onOpen={openPage} />}
      {tab === "computer" && screenViewAllowed() && <TabBoundary name={bot.name}><PanelComputerTab bot={bot} derived={derived} /></TabBoundary>}
      {tab === "advanced" && <PanelAdvancedTab bot={bot} derived={derived} onOpen={openPage} />}
    </>
  );

  const tabsView = (
    <>
      <div data-panel-head className="contents">
        <div className="relative pb-3 pt-2" ref={editorRef}>
          <PanelHero
            bot={bot}
            activeState={derived.activeState}
            patch={derived.patch}
            editorOpen={editorOpen}
            onToggleEditor={() => { wakeSystemControls(); setEditorOpen((open) => !open); }}
          />
          {reduced ? (
            editorOpen && (
              <>
                <div className="fixed inset-0 z-20" aria-hidden="true" data-panel-scrim onClick={closeEditor} />
                <PanelAvatarEditor bot={bot} activeState={derived.activeState} onPatch={derived.patch} onClose={closeEditor} />
              </>
            )
          ) : (
            <AnimatePresence onExitComplete={wakeSystemControls}>
              {editorOpen && (
                <motion.div
                  key="avatar-scrim"
                  className="fixed inset-0 z-20"
                  aria-hidden="true"
                  data-panel-scrim
                  onClick={closeEditor}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: AVATAR_SCRIM_IN }}
                  exit={{ opacity: 0, pointerEvents: "none", transition: AVATAR_POP_OUT }}
                />
              )}
              {editorOpen && (
                <motion.div
                  key="avatar-editor"
                  className="absolute inset-x-0 top-0 z-30"
                  style={{ transformOrigin: "50% 84px" }}
                  initial={{ opacity: 0, scale: 0.94, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0, transition: AVATAR_POP_IN }}
                  exit={{ opacity: 0, scale: 0.96, y: -6, pointerEvents: "none", transition: AVATAR_POP_OUT }}
                >
                  <PanelAvatarEditor bot={bot} activeState={derived.activeState} onPatch={derived.patch} onClose={closeEditor} />
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
        {onePage ? <BotQuickActions bot={bot} onComputer={() => openTab("computer")} onClose={onClose} /> : <div
          data-panel-tabs
          className="sticky top-0 z-[1] -mx-4 flex justify-center bg-app px-4 pb-2.5 pt-1 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:bg-linear-to-b after:from-app after:to-transparent"
        >
          <SegmentedTabs
            attr="data-panel-tab"
            label={t("botPanel.ui.botSettingsSimpleTabs")}
            value={tab}
            onChange={openTab}
            tabs={panelTabs().map((id) => ({ value: id, label: t(TAB_LABEL[id]) }))}
            slide={phone ? (reduced ? null : feel.soft) : undefined}
          />
        </div>}
      </div>
      {onePage ? (
        <div className="flex flex-col gap-6">
          <PanelDetailsTab bot={bot} derived={derived} onOpen={openPage} />
          <PanelAdvancedTab bot={bot} derived={derived} onOpen={openPage} />
        </div>
      ) : phone ? (
        <AnimatePresence initial={false} mode="popLayout" custom={tabMove.current}>
          <MotionDiv
            key={tab}
            role="tabpanel" aria-label={t(TAB_LABEL[tab])} className="pt-2.5"
            custom={tabMove.current}
            variants={reduced ? phoneTabFade : phoneTabSlide}
            initial={tabSwapped ? "enter" : false}
            animate="center"
            exit="exit"
          >
            {tabContent}
          </MotionDiv>
        </AnimatePresence>
      ) : (
        <MotionDiv
          key={tab}
          role="tabpanel" aria-label={t(TAB_LABEL[tab])} className="pt-2.5"
          initial={reduced || !tabSwapped ? false : SWAP.initial}
          animate={SWAP.animate}
        >
          {tabContent}
        </MotionDiv>
      )}
    </>
  );

  const pageView = page === null ? null : (
    <div data-panel-page-view={page} className="pt-1">
      {PAGES[page].intro && <p className="mx-3 mb-2.5 text-[13px] leading-[18px] tracking-[0.015em] text-ink-secondary">{t(PAGES[page].intro, { name: bot.name })}</p>}
      <div className="flex flex-col gap-3">
        <PanelPageBody
          page={page}
          bot={bot}
          derived={derived}
          onOpen={openPage}
          editingInstructions={editingInstructions}
          onEditInstructions={setEditingInstructions}
        />
      </div>
    </div>
  );

  const viewCls = "@container absolute inset-0 flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain bg-app px-4 pb-8 [scrollbar-gutter:stable] [scrollbar-width:thin]";
  const setBody = (element: HTMLDivElement | null) => { if (element) bodyRef.current = element; };
  const view = (content: ReactNode) => reduced ? (
    <div key={viewKey} ref={setBody} className={viewCls}>{content}</div>
  ) : (
    <motion.div
      key={viewKey}
      ref={setBody}
      custom={direction}
      variants={WIPE_VARIANTS}
      initial="enter"
      animate="center"
      exit="exit"
      transition={{ duration: PANEL_PUSH.duration, ease: PANEL_PUSH.ease }}
      className={viewCls}
    >
      {content}
    </motion.div>
  );

  const popTo = useCallback((depth: number) => {
    wakeSystemControls();
    setTabSwapped(false);
    setStack((current) => current.slice(0, depth));
  }, []);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" onKeyDown={onKeyDown}>
      <span id="bot-settings-title" className="sr-only">{bot.name}</span>
      <PanelResizeEdge />
      {onePage ? <AndroidPageBar onBack={onClose} /> : <div {...dragProps} data-panel-bar className="relative ms-2 flex h-[60px] shrink-0 items-center gap-2 p-3 ps-1">
        {(phone || page === null) && (
          <span className="ms-auto flex items-center gap-2">
            <PanelShareMenu bot={bot} />
          </span>
        )}
        {/* the back button fades in with a page and out without one; the title crossfades between pages */}
        {!phone && (
          <>
            <AnimatePresence initial={false}>
              {page !== null && (
                <MotionSpan key="back" className="flex shrink-0" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: HEAD_IN }} exit={{ opacity: 0, transition: HEAD_OUT }}>
                  <button
                    type="button"
                    data-panel-back
                    aria-label={t("botPanel.backTo", { place: backLabel })}
                    title={backLabel}
                    onClick={back}
                    className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink/[0.66] transition-[background-color,color] duration-[120ms] ease-[ease-out] hover:bg-ink/[0.06] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <Icon name="chevron-left" size={14} />
                  </button>
                </MotionSpan>
              )}
            </AnimatePresence>
            <AnimatePresence initial={false}>
              {page !== null && (
                <MotionSpan key={page} data-panel-page-title className="pointer-events-none absolute left-1/2 top-1/2 max-w-[60%] -translate-x-1/2 -translate-y-1/2 truncate text-[13px] font-medium leading-[18px]"
                  initial={{ opacity: 0 }} animate={{ opacity: 1, transition: HEAD_IN }} exit={{ opacity: 0, transition: HEAD_OUT }}>
                  {t(PAGES[page].title, { name: bot.name })}
                </MotionSpan>
              )}
            </AnimatePresence>
            {page !== null && <span className="ms-auto" />}
          </>
        )}
        <button type="button" onClick={onClose} aria-label={t("botPanel.closePanel")} title={t("botPanel.closePanel")} className={roundButtonCls}>
          <Icon name="close" size={16} />
        </button>
      </div>}

      <div className="relative min-h-0 flex-1 overflow-hidden">
        {phone ? (
          <>
            <div ref={setBody} className={viewCls}>{tabsView}</div>
            {onePage && (
              <PanelComputerPage open={tab === "computer"} onClose={() => openTab("details")}>
                <div {...botAccentScope(bot.color)} className="contents">
                  <TabBoundary name={bot.name}><PanelComputerTab bot={bot} derived={derived} /></TabBoundary>
                </div>
              </PanelComputerPage>
            )}
            <PhonePanelStack
              stack={stack}
              index={0}
              bot={bot}
              derived={derived}
              onOpen={openPage}
              onPopTo={popTo}
              editingInstructions={editingInstructions}
              onEditInstructions={setEditingInstructions}
            />
          </>
        ) : reduced ? view(page === null ? tabsView : pageView) : (
          <AnimatePresence initial={false} custom={direction}>
            {view(page === null ? tabsView : pageView)}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

function PhonePanelStack({ stack, index, bot, derived, onOpen, onPopTo, editingInstructions, onEditInstructions }: {
  stack: readonly SimplePageId[];
  index: number;
  bot: Bot;
  derived: ReturnType<typeof useBotSettingsDerived>;
  onOpen: (next: SimplePageId) => void;
  onPopTo: (depth: number) => void;
  editingInstructions: boolean;
  onEditInstructions: (open: boolean) => void;
}) {
  const current = stack[index] ?? null;
  const lastRef = useRef<SimplePageId | null>(null);
  if (current) lastRef.current = current;
  const shown = current ?? lastRef.current;
  const close = useCallback(() => onPopTo(index), [onPopTo, index]);
  if (!shown) return null;
  return (
    <SheetPush
      open={current !== null}
      onClose={close}
      title={t(PAGES[shown].title, { name: bot.name })}
      pageId={`panel:${shown}`}
    >
      <div {...botAccentScope(bot.color)} className="contents">
        <div data-panel-page-view={shown} className="px-4 pb-8 pt-2">
          {PAGES[shown].intro && <p className="mx-3 mb-2.5 text-[13px] leading-[18px] tracking-[0.015em] text-ink-secondary">{t(PAGES[shown].intro, { name: bot.name })}</p>}
          <div className="flex flex-col gap-3">
            <PanelPageBody
              page={shown}
              bot={bot}
              derived={derived}
              onOpen={onOpen}
              editingInstructions={editingInstructions}
              onEditInstructions={onEditInstructions}
            />
          </div>
        </div>
      </div>
      <PhonePanelStack
        stack={stack}
        index={index + 1}
        bot={bot}
        derived={derived}
        onOpen={onOpen}
        onPopTo={onPopTo}
        editingInstructions={editingInstructions}
        onEditInstructions={onEditInstructions}
      />
    </SheetPush>
  );
}

const HEAD_IN = { duration: 0.15, ease: EASE_OUT } as const;
const HEAD_OUT = { duration: 0.12, ease: EASE_OUT } as const;
const AVATAR_SCRIM_IN = { duration: 0.16, ease: EASE_OUT } as const;
const AVATAR_POP_IN = { type: "spring", stiffness: 520, damping: 36, mass: 0.85, opacity: { duration: 0.15, ease: EASE_OUT } } as const;
const AVATAR_POP_OUT = { duration: 0.13, ease: EASE_OUT } as const;

const WIPE_VARIANTS = {
  enter: (direction: number) => ({ x: direction > 0 ? PANEL_PUSH.pushFrom : PANEL_PUSH.under, opacity: 1, zIndex: direction > 0 ? 1 : 0 }),
  center: { x: "0%", opacity: 1 },
  exit: (direction: number) => (direction > 0 ? { x: PANEL_PUSH.under, opacity: 0, zIndex: 0 } : { x: PANEL_PUSH.pushFrom, opacity: 1, zIndex: 1 }),
};
