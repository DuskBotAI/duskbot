// QuickBooks Online AccountingProvider — wraps the Intuit REST client.
import type {
  AccountingAccount,
  AccountingDepositInput,
  AccountingEntity,
  AccountingPostedTxn,
  AccountingProvider,
  AccountingPurchaseCheckInput,
} from "../../shared/accounting-provider.ts";
import { createQboClient, type QboClient, type QboClientConfig } from "./client.ts";

export function qboAccountingProvider(config: QboClientConfig): AccountingProvider {
  const client: QboClient = createQboClient(config);
  return {
    id: "qbo",
    label: "QuickBooks Online",
    companyLabel: () => client.companyLabel(),
    async listVendors(): Promise<AccountingEntity[]> {
      return (await client.listVendors()).map((row) => ({ id: row.id, name: row.name, kind: "Vendor" as const }));
    },
    async listCustomers(): Promise<AccountingEntity[]> {
      return (await client.listCustomers()).map((row) => ({ id: row.id, name: row.name, kind: "Customer" as const }));
    },
    async listAccounts(): Promise<AccountingAccount[]> {
      return client.listAccounts();
    },
    existingPurchaseKeys: () => client.existingPurchaseKeys(),
    async createPurchaseCheck(input: AccountingPurchaseCheckInput): Promise<AccountingPostedTxn> {
      return client.postLine({
        line: {
          kind: "purchase_check",
          date: input.date,
          amount: input.amount,
          payee: "",
          check_number: input.check_number,
          memo: input.memo,
        },
        entityId: input.vendorId,
        bankAccountId: input.bankAccountId,
        categoryAccountId: input.categoryAccountId,
      });
    },
    async createDeposit(input: AccountingDepositInput): Promise<AccountingPostedTxn> {
      return client.postLine({
        line: {
          kind: "deposit",
          date: input.date,
          amount: input.amount,
          payee: "",
          memo: input.memo,
        },
        entityId: input.customerId,
        bankAccountId: input.bankAccountId,
        categoryAccountId: input.categoryAccountId,
      });
    },
    async createVendor(name: string): Promise<AccountingEntity> {
      const row = await client.createVendor(name);
      return { id: row.id, name: row.name, kind: "Vendor" };
    },
    async createCustomer(name: string): Promise<AccountingEntity> {
      const row = await client.createCustomer(name);
      return { id: row.id, name: row.name, kind: "Customer" };
    },
    attachImage: (txnId, fileName, bytes, contentType) => client.attachImage(txnId, fileName, bytes, contentType),
  };
}
