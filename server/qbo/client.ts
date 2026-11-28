// Intuit QuickBooks Online REST client. Injectable fetch for sandbox/mocked tests —
// never point CI at real company books.
import {
  buildDepositBody,
  buildPurchaseCheckBody,
  duplicateKey,
  type QboAccountRef,
  type QboEntityRef,
  type QboPostLine,
} from "../../shared/qbo.ts";

export const QBO_SANDBOX_API = "https://sandbox-quickbooks.api.intuit.com";
export const QBO_PRODUCTION_API = "https://quickbooks.api.intuit.com";

export interface QboClientConfig {
  realmId: string;
  accessToken: string;
  /** Default sandbox. Tests inject a loopback origin. */
  apiBase?: string;
  fetch?: typeof fetch;
  /** minorversion query for QBO REST. */
  minorVersion?: number;
}

export interface QboPostedTxn {
  id: string;
  kind: QboPostLine["kind"];
  docNumber?: string;
}

export class QboApiError extends Error {
  status: number;
  body?: unknown;
  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

function apiBase(config: QboClientConfig): string {
  const fromEnv = process.env.DUSK_QBO_API_BASE?.trim();
  if (config.apiBase) return config.apiBase.replace(/\/$/u, "");
  if (fromEnv) return fromEnv.replace(/\/$/u, "");
  // Prefer sandbox unless the person explicitly opts into production books.
  if (process.env.DUSK_QBO_PRODUCTION === "1") return QBO_PRODUCTION_API;
  return QBO_SANDBOX_API;
}

export function createQboClient(config: QboClientConfig) {
  const fetchImpl = config.fetch ?? fetch;
  const base = apiBase(config);
  const minor = config.minorVersion ?? 65;
  const company = `${base}/v3/company/${encodeURIComponent(config.realmId)}`;

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = path.startsWith("http")
      ? path
      : `${company}${path}${path.includes("?") ? "&" : "?"}minorversion=${minor}`;
    const response = await fetchImpl(url, {
      method,
      headers: {
        authorization: `Bearer ${config.accessToken}`,
        accept: "application/json",
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        "user-agent": "dusk-bot",
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: "error",
    });
    const text = await response.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    if (!response.ok) {
      throw new QboApiError(`QuickBooks answered ${response.status}`, response.status, json);
    }
    return json as T;
  }

  async function query<T extends Record<string, unknown>>(sql: string): Promise<T> {
    const path = `/query?query=${encodeURIComponent(sql)}`;
    const body = await request<{ QueryResponse?: T }>("GET", path);
    return (body.QueryResponse ?? {}) as T;
  }

  return {
    async companyLabel(): Promise<string> {
      const body = await request<{ CompanyInfo?: { CompanyName?: string } }>(
        "GET",
        `/companyinfo/${encodeURIComponent(config.realmId)}`,
      );
      return body.CompanyInfo?.CompanyName?.trim() || `QBO ${config.realmId}`;
    },

    async listVendors(): Promise<QboEntityRef[]> {
      const res = await query<{ Vendor?: Array<{ Id?: string; DisplayName?: string }> }>(
        "select Id, DisplayName from Vendor maxresults 1000",
      );
      return (res.Vendor ?? [])
        .filter((row) => row.Id && row.DisplayName)
        .map((row) => ({ id: String(row.Id), name: String(row.DisplayName), type: "Vendor" as const }));
    },

    async listCustomers(): Promise<QboEntityRef[]> {
      const res = await query<{ Customer?: Array<{ Id?: string; DisplayName?: string }> }>(
        "select Id, DisplayName from Customer maxresults 1000",
      );
      return (res.Customer ?? [])
        .filter((row) => row.Id && row.DisplayName)
        .map((row) => ({ id: String(row.Id), name: String(row.DisplayName), type: "Customer" as const }));
    },

    async listAccounts(): Promise<QboAccountRef[]> {
      const res = await query<{
        Account?: Array<{ Id?: string; Name?: string; AccountType?: string; AccountSubType?: string }>;
      }>("select Id, Name, AccountType, AccountSubType from Account maxresults 1000");
      return (res.Account ?? [])
        .filter((row) => row.Id && row.Name)
        .map((row) => {
          const type = `${row.AccountType ?? ""} ${row.AccountSubType ?? ""}`.toLowerCase();
          const role: QboAccountRef["role"] =
            type.includes("bank") || type.includes("checking") || type.includes("credit card")
              ? "bank"
              : "category";
          return { id: String(row.Id), name: String(row.Name), role };
        });
    },

    async createVendor(name: string): Promise<QboEntityRef> {
      const body = await request<{ Vendor?: { Id?: string; DisplayName?: string } }>("POST", "/vendor", {
        DisplayName: name.slice(0, 500),
      });
      if (!body.Vendor?.Id) throw new QboApiError("QuickBooks did not return a vendor id", 502, body);
      return { id: String(body.Vendor.Id), name: body.Vendor.DisplayName ?? name, type: "Vendor" };
    },

    async createCustomer(name: string): Promise<QboEntityRef> {
      const body = await request<{ Customer?: { Id?: string; DisplayName?: string } }>("POST", "/customer", {
        DisplayName: name.slice(0, 500),
      });
      if (!body.Customer?.Id) throw new QboApiError("QuickBooks did not return a customer id", 502, body);
      return { id: String(body.Customer.Id), name: body.Customer.DisplayName ?? name, type: "Customer" };
    },

    /** Existing Purchase checks keyed by check#|cents|date → Id. */
    async existingPurchaseKeys(): Promise<Map<string, string>> {
      const res = await query<{
        Purchase?: Array<{ Id?: string; DocNumber?: string; TxnDate?: string; TotalAmt?: number; PaymentType?: string }>;
      }>("select Id, DocNumber, TxnDate, TotalAmt, PaymentType from Purchase maxresults 1000");
      const out = new Map<string, string>();
      for (const row of res.Purchase ?? []) {
        if (!row.Id || row.PaymentType !== "Check") continue;
        const amount = typeof row.TotalAmt === "number" ? row.TotalAmt : Number(row.TotalAmt);
        if (!row.TxnDate || !Number.isFinite(amount)) continue;
        out.set(duplicateKey({ check_number: row.DocNumber ?? null, amount, date: row.TxnDate }), String(row.Id));
      }
      return out;
    },

    async postLine(input: {
      line: QboPostLine;
      entityId: string;
      bankAccountId: string;
      categoryAccountId: string;
    }): Promise<QboPostedTxn> {
      if (input.line.kind === "purchase_check") {
        const body = buildPurchaseCheckBody({
          bankAccountId: input.bankAccountId,
          vendorId: input.entityId,
          categoryAccountId: input.categoryAccountId,
          amount: input.line.amount,
          date: input.line.date,
          check_number: input.line.check_number,
          memo: input.line.memo,
        });
        const res = await request<{ Purchase?: { Id?: string; DocNumber?: string } }>("POST", "/purchase", body);
        if (!res.Purchase?.Id) throw new QboApiError("QuickBooks did not return a Purchase id", 502, res);
        return { id: String(res.Purchase.Id), kind: "purchase_check", docNumber: res.Purchase.DocNumber };
      }
      const body = buildDepositBody({
        bankAccountId: input.bankAccountId,
        customerId: input.entityId,
        categoryAccountId: input.categoryAccountId,
        amount: input.line.amount,
        date: input.line.date,
        memo: input.line.memo,
      });
      const res = await request<{ Deposit?: { Id?: string } }>("POST", "/deposit", body);
      if (!res.Deposit?.Id) throw new QboApiError("QuickBooks did not return a Deposit id", 502, res);
      return { id: String(res.Deposit.Id), kind: "deposit" };
    },

    /** Optional attach; OFF by default at the pipeline layer. */
    async attachImage(txnId: string, fileName: string, bytes: Uint8Array, contentType: string): Promise<void> {
      const boundary = `dusk${Date.now().toString(16)}`;
      const meta = JSON.stringify({
        AttachableRef: [{ EntityRef: { type: "Purchase", value: txnId } }],
        FileName: fileName.slice(0, 120),
        ContentType: contentType,
      });
      const enc = new TextEncoder();
      const head = enc.encode(
        `--${boundary}\r\nContent-Disposition: form-data; name="file_metadata_01"; filename="metadata.json"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Disposition: form-data; name="file_content_01"; filename="${fileName}"\r\nContent-Type: ${contentType}\r\n\r\n`,
      );
      const tail = enc.encode(`\r\n--${boundary}--\r\n`);
      const body = new Uint8Array(head.length + bytes.length + tail.length);
      body.set(head, 0);
      body.set(bytes, head.length);
      body.set(tail, head.length + bytes.length);
      const url = `${company}/upload?minorversion=${minor}`;
      const response = await fetchImpl(url, {
        method: "POST",
        headers: {
          authorization: `Bearer ${config.accessToken}`,
          "content-type": `multipart/form-data; boundary=${boundary}`,
          accept: "application/json",
          "user-agent": "dusk-bot",
        },
        body,
        redirect: "error",
      });
      if (!response.ok) {
        throw new QboApiError(`QuickBooks attach failed (${response.status})`, response.status);
      }
    },
  };
}

export type QboClient = ReturnType<typeof createQboClient>;
