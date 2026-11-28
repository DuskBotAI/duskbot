// Synthetic bank-statement PDFs for tests only (text layer + optional embedded RGB check image).
import { deflateSync } from "node:zlib";

export interface SyntheticStatementSpec {
  pages: string[];
  /** Optional raw RGB check image (8-bit) embedded on the last page. */
  checkImage?: { width: number; height: number; rgb: Buffer; gray?: boolean };
}

/** Build a minimal PDF 1.4 with Helvetica text and optional DeviceRGB FlateDecode image. */
export function syntheticStatementPdf(spec: SyntheticStatementSpec): Buffer {
  const objects: string[] = ["", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
  const kids: string[] = [];
  const streams: Buffer[] = [];
  let imageId: number | null = null;

  if (spec.checkImage) {
    const { width, height, rgb, gray } = spec.checkImage;
    const packed = deflateSync(rgb, { level: 9 });
    streams.push(packed);
    const streamIdx = streams.length - 1;
    imageId = objects.length + 1;
    objects.push(
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /${gray ? "DeviceGray" : "DeviceRGB"} /BitsPerComponent 8 /Filter /FlateDecode /Length STREAM:${streamIdx} >>`,
    );
  }

  for (const [pageIndex, text] of spec.pages.entries()) {
    const page = objects.length + 1;
    kids.push(`${page} 0 R`);
    const encoded = text.replace(/€/g, "\x80").replace(/[()\\]/g, "\\$&");
    const lines = encoded.split("\n").map((line) => `(${line}) Tj T*`).join(" ");
    const drawImage =
      imageId != null && pageIndex === spec.pages.length - 1
        ? `\nq 120 0 0 40 400 80 cm /Im1 Do Q\n`
        : "";
    const content = `BT /F1 10 Tf 12 TL 36 756 Td ${lines} ET${drawImage}`;
    const packed = Buffer.from(content, "latin1");
    streams.push(packed);
    const contentId = objects.length + 2;
    const xobjects = imageId != null && pageIndex === spec.pages.length - 1 ? ` /XObject << /Im1 ${imageId} 0 R >>` : "";
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >>${xobjects} >> /Contents ${contentId} 0 R >>`,
    );
    objects.push(`STREAM:${streams.length - 1}`);
  }

  objects[0] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${kids.length} >>`;

  // Resolve STREAM:n placeholders into real stream objects with lengths.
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

export function sampleCheckRgb(): { width: number; height: number; rgb: Buffer } {
  const width = 24;
  const height = 12;
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < rgb.length; i += 3) {
    rgb[i] = 220;
    rgb[i + 1] = 40;
    rgb[i + 2] = 40;
  }
  return { width, height, rgb };
}
