use std::io::{Cursor, Write};

use anyhow::Result;
use zip::write::SimpleFileOptions;

use super::layout::{Family, Paper, Style};
use super::markup::{Block, Span};

fn escape(text: &str) -> String {
    text.chars()
        .filter(|c| !c.is_control() || *c == '\t')
        .map(|c| match c {
            '&' => "&amp;".to_owned(),
            '<' => "&lt;".to_owned(),
            '>' => "&gt;".to_owned(),
            '"' => "&quot;".to_owned(),
            c => c.to_string(),
        })
        .collect()
}

fn twips(points: f32) -> i64 {
    (points * 20.0).round() as i64
}

fn half_points(points: f32) -> i64 {
    (points * 2.0).round() as i64
}

fn font(family: Family) -> &'static str {
    match family {
        Family::Sans => "Arial",
        Family::Serif => "Times New Roman",
    }
}

fn runs(spans: &[Span], size: f32, bold: bool, italic: bool) -> String {
    spans
        .iter()
        .map(|span| {
            let mut properties = String::new();
            if bold || span.bold {
                properties.push_str("<w:b/>");
            }
            if italic || span.italic {
                properties.push_str("<w:i/>");
            }
            let size = half_points(size);
            format!(r#"<w:r><w:rPr>{properties}<w:sz w:val="{size}"/><w:szCs w:val="{size}"/></w:rPr><w:t xml:space="preserve">{}</w:t></w:r>"#, escape(&span.text))
        })
        .collect()
}

fn paragraph(style: &Style, block: &Block, previous: Option<&Block>) -> String {
    let size = style.size(block);
    let before = twips(style.gap(block, previous));
    let line = (240.0 * style.line).round() as i64;
    let spacing = format!(r#"<w:spacing w:before="{before}" w:after="0" w:line="{line}" w:lineRule="auto"/>"#);
    let right_tab = twips(style.text_width());
    let (properties, body) = match block {
        Block::Title(spans) => (format!(r#"{spacing}<w:jc w:val="center"/>"#), runs(spans, size, true, false)),
        Block::Subtitle(spans) => (format!(r#"{spacing}<w:jc w:val="center"/>"#), runs(spans, size, false, false)),
        Block::Heading(spans) => (
            format!(r#"<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="5" w:space="1" w:color="000000"/></w:pBdr>{spacing}"#),
            runs(spans, size, true, false),
        ),
        Block::Entry { left, right } | Block::SubEntry { left, right } => {
            let entry = matches!(block, Block::Entry { .. });
            let mut body = runs(left, size, entry, !entry);
            if !right.is_empty() {
                body.push_str("<w:r><w:tab/></w:r>");
                body.push_str(&runs(right, size, false, !entry));
            }
            (format!(r#"<w:keepNext/><w:tabs><w:tab w:val="right" w:pos="{right_tab}"/></w:tabs>{spacing}"#), body)
        }
        Block::Bullet(spans) => (
            format!(
                r#"<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>{spacing}<w:ind w:left="{}" w:hanging="{}"/>"#,
                twips(Style::BULLET_TEXT),
                twips(Style::BULLET_TEXT - Style::BULLET_MARK)
            ),
            runs(spans, size, false, false),
        ),
        Block::Paragraph(spans) => (spacing, runs(spans, size, false, false)),
    };
    format!("<w:p><w:pPr>{properties}</w:pPr>{body}</w:p>")
}

const NS: &str = r#"xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships""#;

fn document(blocks: &[Block], style: &Style) -> String {
    let body: String = blocks.iter().enumerate().map(|(i, block)| paragraph(style, block, i.checked_sub(1).map(|p| &blocks[p]))).collect();
    let (width, height) = match style.paper {
        Paper::A4 => (11906, 16838),
        Paper::Letter => (12240, 15840),
    };
    let margin = twips(style.margin);
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document {NS}><w:body>{body}<w:sectPr><w:pgSz w:w="{width}" w:h="{height}"/><w:pgMar w:top="{margin}" w:right="{margin}" w:bottom="{margin}" w:left="{margin}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>"#
    )
}

fn styles(style: &Style) -> String {
    let font = font(style.family);
    let size = half_points(style.body);
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles {NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="{font}" w:hAnsi="{font}" w:eastAsia="{font}" w:cs="{font}"/><w:sz w:val="{size}"/><w:szCs w:val="{size}"/><w:lang w:val="en-AU"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:widowControl w:val="0"/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>"#
    )
}

fn numbering(style: &Style) -> String {
    let font = font(style.family);
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering {NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:tabs><w:tab w:val="num" w:pos="{left}"/></w:tabs><w:ind w:left="{left}" w:hanging="{hanging}"/></w:pPr><w:rPr><w:rFonts w:ascii="{font}" w:hAnsi="{font}"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>"#,
        left = twips(Style::BULLET_TEXT),
        hanging = twips(Style::BULLET_TEXT - Style::BULLET_MARK)
    )
}

fn core(title: &str) -> String {
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>{}</dc:title><dc:creator>Silas</dc:creator></cp:coreProperties>"#,
        escape(title)
    )
}

const CONTENT_TYPES: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>"#;

const ROOT_RELS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>"#;

const DOCUMENT_RELS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>"#;

/// A Word document of the blocks, set in the style the PDF was fitted with.
pub fn render(blocks: &[Block], style: &Style, title: &str) -> Result<Vec<u8>> {
    let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    for (name, text) in [
        ("[Content_Types].xml", CONTENT_TYPES.to_owned()),
        ("_rels/.rels", ROOT_RELS.to_owned()),
        ("docProps/core.xml", core(title)),
        ("word/_rels/document.xml.rels", DOCUMENT_RELS.to_owned()),
        ("word/document.xml", document(blocks, style)),
        ("word/styles.xml", styles(style)),
        ("word/numbering.xml", numbering(style)),
    ] {
        zip.start_file(name, options)?;
        zip.write_all(text.as_bytes())?;
    }
    Ok(zip.finish()?.into_inner())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::documents::markup::parse;

    #[test]
    fn the_word_file_reads_back_as_the_text_written() {
        let blocks = parse("# Sam <Lee>\nsam@example.com\n\n## Skills & Tools\n### Engineer | 2020 – Now\n- Shipped **Rust** & SQL\n");
        let style = Style { family: Family::Sans, paper: Paper::A4, body: 10.5, margin: 43.2, spacing: 1.0, line: 1.0 };
        let bytes = render(&blocks, &style, "Sam Lee").unwrap();
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("cv.docx");
        std::fs::write(&path, bytes).unwrap();
        let text = crate::attachments::read_file(&path).unwrap();
        for wanted in ["Sam <Lee>", "Skills & Tools", "Engineer", "2020 – Now", "Shipped Rust & SQL"] {
            assert!(text.contains(wanted), "{wanted} in {text:?}");
        }
    }
}
