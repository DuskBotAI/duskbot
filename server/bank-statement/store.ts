import { randomUUID } from "node:crypto";
import type { CheckImageRef, LinkResult, ReconcileResult, StatementParse } from "../../shared/bank-statement.ts";

const TTL_MS = 60 * 60 * 1000;

export interface StoredStatement {
  id: string;
  botId: string;
  threadId: string;
  sha256: string;
  sourcePdf: string;
  imagesDir: string;
  imagesRel: string;
  scanned: boolean;
  parse: StatementParse;
  images: CheckImageRef[];
  checks: unknown[];
  links: LinkResult;
  reconcile: ReconcileResult;
  skipped_images: number;
  createdAt: number;
  expiresAt: number;
}

const statements = new Map<string, StoredStatement>();

function prune(now = Date.now()): void {
  for (const [id, row] of statements) {
    if (row.expiresAt <= now) statements.delete(id);
  }
}

export function putStatement(
  input: Omit<StoredStatement, "id" | "createdAt" | "expiresAt"> & { id?: string },
): StoredStatement {
  prune();
  const now = Date.now();
  const row: StoredStatement = {
    ...input,
    id: input.id ?? randomUUID(),
    createdAt: now,
    expiresAt: now + TTL_MS,
  };
  statements.set(row.id, row);
  return row;
}

export function getStatement(id: string, botId: string, threadId: string): StoredStatement | null {
  prune();
  const row = statements.get(id);
  if (!row) return null;
  if (row.botId !== botId || row.threadId !== threadId) return null;
  if (row.expiresAt <= Date.now()) {
    statements.delete(id);
    return null;
  }
  return row;
}

/** Test helper. */
export function clearStatementStore(): void {
  statements.clear();
}
