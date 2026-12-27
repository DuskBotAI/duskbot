import { api, errorText, events } from "./api";
import { app } from "./state.svelte";
import type { Page, PageChanged, PageSummary, Sharing } from "./types";

export const PAGE_MIME = "application/x-silas-page";

class PagesStore {
  /** Every page, most recently updated first. */
  list = $state<PageSummary[]>([]);
  /** Pages read so far, by id. */
  open = $state<Record<string, Page>>({});
  removed = $state<Record<string, true>>({});
  sharing = $state<Sharing | null>(null);
  private listening = false;

  async start() {
    if (!this.listening) {
      this.listening = true;
      void events.onPageChanged((event) => this.changed(event));
      void events.onPageRemoved(({ id }) => this.forget(id));
      void events.onPageShared(() => void this.loadSharing());
    }
    await Promise.all([this.load(), this.loadSharing()]);
  }

  async loadSharing() {
    try {
      this.sharing = await api.pageShares();
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  shareOf(id: string) {
    return this.sharing?.shares.find((s) => s.pageId === id);
  }

  async load() {
    try {
      this.list = await api.pageList();
      if (app.pageOpen) await this.read(app.pageOpen);
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  async read(id: string): Promise<string | null> {
    try {
      this.put(await api.pageGet(id));
      return null;
    } catch (error) {
      return errorText(error);
    }
  }

  /** Keeps the newer of two versions: an event can arrive before the answer that caused it. */
  put(page: Page) {
    if (this.removed[page.id] || (this.open[page.id]?.updatedAt ?? 0) > page.updatedAt) return;
    this.open[page.id] = page;
    const { id, botId, title, updatedAt } = page;
    this.list = [{ id, botId, title, updatedAt }, ...this.list.filter((p) => p.id !== id)].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  private changed({ chatId, created, ...page }: PageChanged) {
    this.put(page);
    const inThisChat = chatId === app.activeChat?.id && app.view === "chats";
    if (created && inThisChat && !app.compact && !app.paneOpen) app.showPage(page.id);
  }

  private forget(id: string) {
    this.removed[id] = true;
    this.list = this.list.filter((p) => p.id !== id);
    delete this.open[id];
    if (app.pageOpen === id) app.pageOpen = null;
  }

  async run(work: () => Promise<Page>): Promise<boolean> {
    try {
      this.put(await work());
      return true;
    } catch (error) {
      app.toast(errorText(error), "warn");
      return false;
    }
  }

  async remove(id: string) {
    try {
      await api.pageDelete(id);
      this.forget(id);
      app.toast("Page deleted.");
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }
}

export const pages = new PagesStore();
