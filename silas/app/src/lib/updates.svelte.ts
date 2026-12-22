import { api, errorText, events } from "./api";
import type { UpdateInfo, UpdateOverview, UpdateProgress } from "./types";

class UpdatesStore {
  /** The release the sidebar banner offers; null once dismissed. */
  banner = $state<UpdateInfo | null>(null);
  overview = $state<UpdateOverview | null>(null);
  checking = $state(false);
  installing = $state<string | null>(null);
  /** The download is done and the installer is running; Silas closes and reopens by itself. */
  restarting = $state(false);
  progress = $state<UpdateProgress | null>(null);
  failure = $state<string | null>(null);
  percent = $derived(
    this.progress?.total ? Math.min(100, Math.round((this.progress.downloaded / this.progress.total) * 100)) : null,
  );
  private started = false;

  start() {
    if (this.started) return;
    this.started = true;
    void events.onUpdateAvailable((found) => {
      this.banner = found;
      void this.refresh();
    });
    void events.onUpdateProgress((next) => (this.progress = next));
    void events.onUpdateInstalling(() => (this.restarting = true));
    api
      .updateStatus()
      .then((found) => {
        if (found) this.banner = found;
      })
      .catch(() => {});
    void this.refresh();
  }

  async refresh() {
    try {
      this.overview = await api.updateOverview();
    } catch {
      // Settings shows "not checked yet" until the next answer.
    }
  }

  async checkNow() {
    if (this.checking) return;
    this.checking = true;
    try {
      this.overview = await api.updateCheck();
    } catch (error) {
      this.failure = errorText(error);
    } finally {
      this.checking = false;
    }
  }

  async install(version: string) {
    if (this.installing) return;
    this.installing = version;
    this.failure = null;
    this.progress = null;
    try {
      await api.updateInstall(version);
    } catch (error) {
      this.failure = String(error);
    } finally {
      this.installing = null;
      this.restarting = false;
    }
  }

  async dismiss() {
    if (!this.banner) return;
    const version = this.banner.version;
    this.banner = null;
    await api.updateDismiss(version).catch(() => {});
  }
}

export const updates = new UpdatesStore();
