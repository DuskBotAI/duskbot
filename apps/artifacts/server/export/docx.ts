// A Word (.docx) file from a ProseMirror document: the Office Open XML parts (ECMA-376) Word, Pages, Google Docs and
// LibreOffice open, with real heading styles, list numbering, tables, monospace code and inline images.
import { zip } from "../../../../server/doc-render/zip.ts";
import type { JSONContent as PmNode } from "@tiptap/core";

const xml = (text: string) => text
  // oxlint-disable-next-line no-control-regex -- XML 1.0 forbids these characters
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const EMU_PER_PX = 9525;
const MAX_WIDTH_PX = 600;

interface Image { rid: string; name: string; data: Buffer; ext: "png" | "jpeg" | "gif"; width: number; height: number }

/** the pixel size a PNG, GIF or JPEG header gives */
export function imageSize(data: Buffer, ext: Image["ext"]): { width: number; height: number } | null {
  if (ext === "png" && data.length > 24 && data.readUInt32BE(12) === 0x49484452) return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  if (ext === "gif" && data.length > 10) return { width: data.readUInt16LE(6), height: data.readUInt16LE(8) };
  if (ext === "jpeg") {
    let at = 2;
    while (at + 9 < data.length && data[at] === 0xff) {
      const marker = data[at + 1]!, size = data.readUInt16BE(at + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: data.readUInt16BE(at + 7), height: data.readUInt16BE(at + 5) };
      at += 2 + size;
    }
  }
  return null;
}

export function pmToDocx(doc: PmNode, title = "Document"): Buffer {
  const images: Image[] = [];
  const numbering: Array<{ id: number; abstract: 0 | 1 }> = [];
  const listNum = (ordered: boolean) => { const id = numbering.length + 1; numbering.push({ id, abstract: ordered ? 1 : 0 }); return id; };

  function image(node: PmNode): string {
    const src = String(node.attrs?.src ?? "");
    const match = /^data:image\/(png|jpeg|jpg|gif);base64,([A-Za-z0-9+/=]+)$/.exec(src);
    if (!match) return src ? run(`[image: ${String(node.attrs?.alt ?? src).slice(0, 200)}]`, {}) : "";
    const ext = (match[1] === "jpg" ? "jpeg" : match[1]) as Image["ext"];
    const data = Buffer.from(match[2]!, "base64");
    const size = imageSize(data, ext);
    if (!size || !size.width || !size.height) return run(`[image: ${String(node.attrs?.alt ?? "")}]`, {});
    const scale = Math.min(1, MAX_WIDTH_PX / size.width);
    const item: Image = { rid: `rIdImg${images.length + 1}`, name: `image${images.length + 1}.${ext}`, data, ext, width: Math.round(size.width * scale), height: Math.round(size.height * scale) };
    images.push(item);
    const cx = item.width * EMU_PER_PX, cy = item.height * EMU_PER_PX, id = images.length;
    const alt = xml(String(node.attrs?.alt ?? ""));
    return `<w:r><w:drawing><wp:inline><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Picture ${id}" descr="${alt}"/>`
      + `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">`
      + `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${item.name}"/><pic:cNvPicPr/></pic:nvPicPr>`
      + `<pic:blipFill><a:blip r:embed="${item.rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`
      + `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }

  const links: string[] = [];
  function run(text: string, marks: { bold?: boolean; italic?: boolean; strike?: boolean; code?: boolean; highlight?: boolean; link?: boolean }): string {
    const props = [marks.bold ? "<w:b/>" : "", marks.italic ? "<w:i/>" : "", marks.strike ? "<w:strike/>" : "",
      marks.code ? `<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:shd w:val="clear" w:color="auto" w:fill="F1F1F1"/>` : "",
      marks.highlight ? `<w:highlight w:val="yellow"/>` : "", marks.link ? `<w:rStyle w:val="Hyperlink"/>` : ""].join("");
    return text.split("\n").map((part, i) => `${i ? "<w:r><w:br/></w:r>" : ""}<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}<w:t xml:space="preserve">${xml(part)}</w:t></w:r>`).join("");
  }
  function inline(nodes: PmNode[] | undefined): string {
    return (nodes ?? []).map(node => {
      if (node.type === "hardBreak") return "<w:r><w:br/></w:r>";
      if (node.type === "image") return image(node);
      if (node.type !== "text") return inline(node.content);
      const marks = new Map((node.marks ?? []).map(mark => [mark.type, mark]));
      const href = marks.get("link")?.attrs?.href;
      const body = run(node.text ?? "", { bold: marks.has("bold"), italic: marks.has("italic"), strike: marks.has("strike"), code: marks.has("code"), highlight: marks.has("highlight"), link: typeof href === "string" });
      if (typeof href !== "string" || !/^(https?:|mailto:)/i.test(href)) return body;
      links.push(href);
      return `<w:hyperlink r:id="rIdLink${links.length}">${body}</w:hyperlink>`;
    }).join("");
  }
  const para = (content: string, props = "") => `<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ""}${content}</w:p>`;

  function blocks(nodes: PmNode[] | undefined, list?: { num: number; level: number }): string {
    return (nodes ?? []).map(node => block(node, list)).join("");
  }
  function listItems(node: PmNode, ordered: boolean, level: number, task: boolean): string {
    const num = listNum(ordered);
    return (node.content ?? []).map(item => (item.content ?? []).map((child, i) => {
      if (["bulletList", "orderedList", "taskList"].includes(child.type ?? "")) return block(child, { num, level: level + 1 });
      if (i === 0 && child.type === "paragraph") {
        const box = task ? run(item.attrs?.checked ? "☑ " : "☐ ", {}) : "";
        return para(box + inline(child.content), task ? `<w:ind w:left="${360 * (level + 1)}"/>` : `<w:numPr><w:ilvl w:val="${Math.min(level, 8)}"/><w:numId w:val="${num}"/></w:numPr>`);
      }
      return block(child, { num, level });
    }).join("")).join("");
  }
  function block(node: PmNode, list?: { num: number; level: number }): string {
    const level = list ? list.level : 0;
    switch (node.type) {
      case "heading": return para(inline(node.content), `<w:pStyle w:val="Heading${Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)))}"/>`);
      case "paragraph": return para(inline(node.content), list ? `<w:ind w:left="${720 * (level + 1)}"/>` : "");
      case "blockquote": return (node.content ?? []).map(child => child.type === "paragraph" ? para(inline(child.content), `<w:pStyle w:val="Quote"/>`) : block(child, list)).join("");
      case "codeBlock": {
        const code = (node.content ?? []).map(child => child.text ?? "").join("");
        return code.split("\n").map(line => para(run(line, {}), `<w:pStyle w:val="Code"/>`)).join("");
      }
      case "horizontalRule": return para("", `<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="BBBBBB"/></w:pBdr>`);
      case "bulletList": return listItems(node, false, level, false);
      case "orderedList": return listItems(node, true, level, false);
      case "taskList": return listItems(node, false, level, true);
      case "table": {
        const rows = (node.content ?? []).map(row => `<w:tr>${(row.content ?? []).map(cell => {
          const header = cell.type === "tableHeader";
          const inner = (cell.content ?? []).map(child => child.type === "paragraph"
            ? para(header ? inline((child.content ?? []).map(t => ({ ...t, marks: [...(t.marks ?? []), { type: "bold" }] }))) : inline(child.content))
            : block(child)).join("") || para("");
          return `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/>${header ? `<w:shd w:val="clear" w:color="auto" w:fill="F3F3F3"/>` : ""}</w:tcPr>${inner}</w:tc>`;
        }).join("")}</w:tr>`).join("");
        const border = `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(side => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="BBBBBB"/>`).join("")}</w:tblBorders>`;
        return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${border}</w:tblPr>${rows}</w:tbl>${para("")}`;
      }
      case "image": return para(image(node));
      default: return node.content ? blocks(node.content, list) : "";
    }
  }

  const body = blocks(doc.type === "doc" ? doc.content : [doc]) || para("");
  const ns = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"`;
  const level = (abstract: 0 | 1, ilvl: number) => {
    const bullet = ["•", "◦", "▪"][ilvl % 3]!;
    const format = abstract === 1 ? ["decimal", "lowerLetter", "lowerRoman"][ilvl % 3]! : "bullet";
    return `<w:lvl w:ilvl="${ilvl}"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${abstract === 1 ? `%${ilvl + 1}.` : bullet}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 * (ilvl + 1)}" w:hanging="360"/></w:pPr></w:lvl>`;
  };
  const numberingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ${ns}>`
    + [0, 1].map(abstract => `<w:abstractNum w:abstractNumId="${abstract}"><w:multiLevelType w:val="multilevel"/>${Array.from({ length: 9 }, (_, i) => level(abstract as 0 | 1, i)).join("")}</w:abstractNum>`).join("")
    + numbering.map(item => `<w:num w:numId="${item.id}"><w:abstractNumId w:val="${item.abstract}"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`).join("")
    + `</w:numbering>`;
  const heading = (n: number, size: number) => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${n === 1 ? 360 : 240}" w:after="120"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${ns}>`
    + `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>`
    + `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>`
    + [[1, 40], [2, 32], [3, 28], [4, 24], [5, 22], [6, 22]].map(([n, size]) => heading(n!, size!)).join("")
    + `<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:shd w:val="clear" w:color="auto" w:fill="F5F5F5"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:sz w:val="20"/></w:rPr></w:style>`
    + `<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720"/><w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="CCCCCC"/></w:pBdr></w:pPr><w:rPr><w:i/><w:color w:val="555555"/></w:rPr></w:style>`
    + `<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr></w:style>`
    + `</w:styles>`;
  const exts = [...new Set(images.map(item => item.ext))];
  const rels = [`<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
    `<Relationship Id="rIdNumbering" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>`,
    ...images.map(item => `<Relationship Id="${item.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${item.name}"/>`),
    ...links.map((href, i) => `<Relationship Id="rIdLink${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${xml(href)}" TargetMode="External"/>`)].join("");
  return zip([
    { name: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${exts.map(ext => `<Default Extension="${ext}" ContentType="image/${ext}"/>`).join("")}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
    { name: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
    { name: "docProps/core.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(title)}</dc:title></cp:coreProperties>` },
    { name: "word/_rels/document.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>` },
    { name: "word/styles.xml", data: stylesXml },
    { name: "word/numbering.xml", data: numberingXml },
    { name: "word/document.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${ns}><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>` },
    ...images.map(item => ({ name: `word/media/${item.name}`, data: item.data })),
  ]);
}
