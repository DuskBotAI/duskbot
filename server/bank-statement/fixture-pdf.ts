import { deflateSync } from "node:zlib";

export interface SyntheticStatementSpec {
  pages: string[];
  /** Optional raw RGB check image (8-bit) embedded on the last page. */
  checkImage?: { width: number; height: number; rgb: Buffer; gray?: boolean };
  /** Extra images (e.g. tiny logos) embedded on the last page. */
  extraImages?: { width: number; height: number; rgb: Buffer; gray?: boolean }[];
}

/** Build a minimal PDF 1.4 with Helvetica text and optional DeviceRGB FlateDecode images. */
export function syntheticStatementPdf(spec: SyntheticStatementSpec): Buffer {
  const objects: string[] = ["", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
  const kids: string[] = [];
  const streams: Buffer[] = [];
  const imageIds: number[] = [];

  const embedImage = (img: { width: number; height: number; rgb: Buffer; gray?: boolean }) => {
    const packed = deflateSync(img.rgb, { level: 9 });
    streams.push(packed);
    const streamIdx = streams.length - 1;
    const id = objects.length + 1;
    objects.push(
      `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /${img.gray ? "DeviceGray" : "DeviceRGB"} /BitsPerComponent 8 /Filter /FlateDecode /Length STREAM:${streamIdx} >>`,
    );
    imageIds.push(id);
  };

  if (spec.checkImage) embedImage(spec.checkImage);
  for (const extra of spec.extraImages ?? []) embedImage(extra);

  for (const [pageIndex, text] of spec.pages.entries()) {
    const page = objects.length + 1;
    kids.push(`${page} 0 R`);
    const encoded = text.replace(/€/g, "\x80").replace(/[()\\]/g, "\\$&");
    const lines = encoded.split("\n").map((line) => `(${line}) Tj T*`).join(" ");
    let drawImage = "";
    let xobjects = "";
    if (imageIds.length && pageIndex === spec.pages.length - 1) {
      const parts: string[] = [];
      const xparts: string[] = [];
      imageIds.forEach((id, i) => {
        const name = `Im${i + 1}`;
        const y = 80 + i * 50;
        const w = i === 0 && spec.checkImage ? 240 : 40;
        const h = i === 0 && spec.checkImage ? 100 : 40;
        parts.push(`q ${w} 0 0 ${h} ${400 - i * 20} ${y} cm /${name} Do Q`);
        xparts.push(`/${name} ${id} 0 R`);
      });
      drawImage = `\n${parts.join("\n")}\n`;
      xobjects = ` /XObject << ${xparts.join(" ")} >>`;
    }
    const content = `BT /F1 10 Tf 12 TL 36 756 Td ${lines} ET${drawImage}`;
    const packed = Buffer.from(content, "latin1");
    streams.push(packed);
    const contentId = objects.length + 2;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >>${xobjects} >> /Contents ${contentId} 0 R >>`,
    );
    objects.push(`STREAM:${streams.length - 1}`);
  }

  objects[0] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${kids.length} >>`;

  const resolved = objects.map((body) => {
    const m = /^STREAM:(\d+)$/.exec(body);
    if (!m) {
      const len = /\/Length STREAM:(\d+)/.exec(body);
      if (!len) return { kind: "dict" as const, body };
      const idx = Number(len[1]);
      return { kind: "image" as const, dict: body.replace(`/Length STREAM:${idx}`, `/Length ${streams[idx]!.length}`), data: streams[idx]! };
    }
    const data = streams[Number(m[1])]!;
    return { kind: "content" as const, data };
  });

  const parts: Buffer[] = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  let offset = parts[0]!.length;
  const offsets: number[] = [];
  resolved.forEach((item, index) => {
    offsets.push(offset);
    let chunk: Buffer;
    if (item.kind === "dict") {
      chunk = Buffer.from(`${index + 1} 0 obj\n${item.body}\nendobj\n`, "latin1");
    } else if (item.kind === "image") {
      chunk = Buffer.concat([
        Buffer.from(`${index + 1} 0 obj\n${item.dict}\nstream\n`, "latin1"),
        item.data,
        Buffer.from("\nendstream\nendobj\n", "latin1"),
      ]);
    } else {
      chunk = Buffer.concat([
        Buffer.from(`${index + 1} 0 obj\n<< /Length ${item.data.length} >>\nstream\n`, "latin1"),
        item.data,
        Buffer.from("\nendstream\nendobj\n", "latin1"),
      ]);
    }
    parts.push(chunk);
    offset += chunk.length;
  });
  const xref = `xref\n0 ${resolved.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}`;
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${resolved.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`, "latin1"));
  return Buffer.concat(parts);
}

/** One-page synthetic statement that reconciles and lists two checks (1042, 1043). */
export function sampleReconciledStatementText(): string {
  return [
    "Example National Bank Statement",
    "Account Number: ****6789",
    "Statement Period: 2026-03-01 to 2026-03-31",
    "Beginning Balance: 1000.00",
    "Ending Balance: 1422.55",
    "",
    "Date       Description                         Withdrawals    Deposits",
    "03/05/2026 Check 1042 Acme Supplies            47.00",
    "03/10/2026 ACH PAYROLL CREDIT                                 500.00",
    "03/12/2026 POS PURCHASE Coffee                 10.45",
    "03/18/2026 Check 1043 Utilities                20.00",
  ].join("\n");
}

/** Balance-column layout with continuous running balances. */
export function sampleBalanceColumnStatementText(): string {
  return [
    "River Credit Union Statement",
    "Account Number: ****4321",
    "Statement Period: 2026-04-01 to 2026-04-30",
    "Beginning Balance: 200.00",
    "Ending Balance: 275.00",
    "",
    "Date       Description                         Amount      Balance",
    "04/02/2026 Deposit Payroll                      100.00     300.00",
    "04/05/2026 Check 2001 Landlord                   50.00     250.00",
    "04/09/2026 POS PURCHASE Market                   25.00     225.00",
    "04/15/2026 Interest Credit                       50.00     275.00",
  ].join("\n");
}

/** Same as balance-column but with a mid-statement running-balance break. */
export function sampleBrokenRunningBalanceText(): string {
  return [
    "River Credit Union Statement",
    "Account Number: ****4321",
    "Statement Period: 2026-04-01 to 2026-04-30",
    "Beginning Balance: 200.00",
    "Ending Balance: 275.00",
    "",
    "Date       Description                         Amount      Balance",
    "04/02/2026 Deposit Payroll                      100.00     300.00",
    "04/05/2026 Check 2001 Landlord                   50.00     999.00",
    "04/09/2026 POS PURCHASE Market                   25.00     225.00",
  ].join("\n");
}

/** Check-sized RGB bitmap (≥120×40, aspect in filter band). */
export function sampleCheckRgb(): { width: number; height: number; rgb: Buffer } {
  const width = 240;
  const height = 100;
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < rgb.length; i += 3) {
    rgb[i] = 220;
    rgb[i + 1] = 40;
    rgb[i + 2] = 40;
  }
  return { width, height, rgb };
}

/** Tiny logo that must be filtered out (too small / wrong aspect). */
export function sampleLogoRgb(): { width: number; height: number; rgb: Buffer } {
  const width = 32;
  const height = 32;
  const rgb = Buffer.alloc(width * height * 3, 180);
  return { width, height, rgb };
}
