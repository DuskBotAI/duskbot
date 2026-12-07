import type { FoundApp } from "../shared/bot-move.ts";
import type { SetupSource } from "../shared/setup-import.ts";

/** One app on this computer, by name and count: `app` names another agent app; an AI tool is named by `source`. */
export interface CloudFind {
  id: string;
  app?: string;
  source?: SetupSource;
  /** It holds bots of its own. */
  bots: boolean;
  amount: { notes: number; skills: number; tools: number; bots: number; memories: number; routines: number };
  lastUsed: number | null;
  activeDays: number | null;
}

export interface CloudBringResult {
  /** The chosen apps' bots, for the page to add to My Cloud: no folders, unreadable file names or chat app links. */
  apps: FoundApp[];
  /** The AI tools' things brought into this computer, which the move carries on. */
  setup: { skills: number; tools: number; notes: number; failed: boolean };
  /** The move to My Cloud started. */
  moved: boolean;
}

/** My Cloud's page in this app's window only (main checks the sender). */
export interface CloudFirstRunBringBridge {
  finds(): Promise<{ finds: CloudFind[] }>;
  /** A real click: brings the chosen finds, and with `move` says yes to moving this computer's bots. */
  bring(choice: { ids: string[]; move: boolean }): Promise<CloudBringResult>;
}

export function appKey(name: string): string;
export function findsFrom(input: { look: unknown; detection: unknown }): CloudFind[];
export function botsFor(look: unknown, ids: string[]): FoundApp[];
export function installCloudFirstRunBring(deps: {
  ipcMain: { handle(channel: string, handler: (event: unknown, ...args: unknown[]) => unknown): void };
  cloudPage(event: unknown): boolean;
  localRequest(route: string, init?: RequestInit): Promise<Response>;
  accept(from: "prompt"): Promise<unknown>;
  log?(line: string): void;
}): void;
