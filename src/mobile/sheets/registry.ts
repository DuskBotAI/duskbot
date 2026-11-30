import { createElement, type ComponentType } from "react";
import { lazyScreen } from "@/components/lazy-screen";
import type { MobileSheet, OpenSheet } from "../sheets";

/** What every sheet page receives. A page renders its own `Sheet` so it chooses its height and header. */
export interface SheetPageProps<K extends MobileSheet["kind"] = MobileSheet["kind"]> {
  sheet: Extract<MobileSheet, { kind: K }>;
  open: boolean;
  onClose: () => void;
  onOpenSheet: OpenSheet;
  onOpenChat: (id: string) => void;
}

/** A page's code is fetched the first time its sheet opens. */
const lazySheet = <P extends object>(name: string, load: () => Promise<ComponentType<P>>) =>
  lazyScreen<P>(name, async () => {
    const Page = await load();
    return (props) => createElement(Page, props);
  });

export const SHEET_PAGES: Partial<{ [K in MobileSheet["kind"]]: ComponentType<SheetPageProps<K>> }> = {
  settings: lazySheet("SettingsSheet", async () => (await import("./SettingsSheet")).SettingsSheet),
  notifications: lazySheet("NotificationsSheet", async () => (await import("./NotificationsSheet")).NotificationsSheet),
  search: lazySheet("SearchSheet", async () => (await import("./SearchSheet")).SearchSheet),
  create: lazySheet("CreateBotSheet", async () => (await import("./CreateBotSheet")).CreateBotSheet),
  routines: lazySheet("RoutinesSheet", async () => (await import("./RoutinesSheet")).RoutinesSheet),
  connectors: lazySheet("ConnectorsSheet", async () => (await import("./ConnectorsSheet")).ConnectorsSheet),
  vault: lazySheet("VaultSheet", async () => (await import("./VaultSheet")).VaultSheet),
};
