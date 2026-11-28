// AccountingProvider: first-party bookkeeping backends (QBO today). Shared shapes
// for vendors, accounts, purchases, deposits, and idempotent posting keys.
// Implementations live under server/; this module never phones home.

export type AccountingEntityKind = "Vendor" | "Customer";

export interface AccountingEntity {
  id: string;
  name: string;
  kind: AccountingEntityKind;
}

export interface AccountingAccount {
  id: string;
  name: string;
  role: "bank" | "category";
}

export type AccountingTxnKind = "purchase_check" | "deposit";

/** Stable key for duplicate / idempotency guards: check# + amount cents + date (+ realm). */
export function accountingIdempotencyKey(input: {
  realmId: string;
  check_number?: string | null;
  amount: number;
  date: string;
  kind: AccountingTxnKind;
}): string {
  const check = (input.check_number ?? "").trim() || "-";
  const cents = Math.round(input.amount * 100);
  return `${input.realmId}|${input.kind}|${check}|${cents}|${input.date}`;
}

export interface AccountingPurchaseCheckInput {
  bankAccountId: string;
  vendorId: string;
  categoryAccountId: string;
  amount: number;
  date: string;
  check_number?: string | null;
  memo?: string | null;
}

export interface AccountingDepositInput {
  bankAccountId: string;
  customerId: string;
  categoryAccountId: string;
  amount: number;
  date: string;
  memo?: string | null;
}

export interface AccountingPostedTxn {
  id: string;
  kind: AccountingTxnKind;
  docNumber?: string;
}

/**
 * Bookkeeping backend. QBO is the first implementation; callers depend on this
 * surface so a later Xero/etc. row can plug in without rewriting preview/post.
 */
export interface AccountingProvider {
  readonly id: string;
  readonly label: string;
  companyLabel(): Promise<string>;
  listVendors(): Promise<AccountingEntity[]>;
  listCustomers(): Promise<AccountingEntity[]>;
  listAccounts(): Promise<AccountingAccount[]>;
  /** Existing Purchase checks keyed by accountingIdempotencyKey (without kind prefix handled by impl). */
  existingPurchaseKeys(): Promise<Map<string, string>>;
  createPurchaseCheck(input: AccountingPurchaseCheckInput): Promise<AccountingPostedTxn>;
  createDeposit(input: AccountingDepositInput): Promise<AccountingPostedTxn>;
  /** Create only after the person confirms — never from auto-post. */
  createVendor(name: string): Promise<AccountingEntity>;
  createCustomer(name: string): Promise<AccountingEntity>;
  attachImage?(txnId: string, fileName: string, bytes: Uint8Array, contentType: string): Promise<void>;
}
