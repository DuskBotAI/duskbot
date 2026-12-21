use std::fmt::Write as _;

use super::layout::{Face, Family, Layout, Mark};

/// The WinAnsi code of a character, the encoding the PDF standard fonts are used with here.
pub fn win_ansi(c: char) -> Option<u8> {
    let code = u32::from(c);
    if (0x20..0x7f).contains(&code) || (0xa0..=0xff).contains(&code) {
        return u8::try_from(code).ok();
    }
    Some(match c {
        '€' => 0x80,
        '‚' => 0x82,
        'ƒ' => 0x83,
        '„' => 0x84,
        '…' => 0x85,
        '†' => 0x86,
        '‡' => 0x87,
        'ˆ' => 0x88,
        '‰' => 0x89,
        'Š' => 0x8a,
        '‹' => 0x8b,
        'Œ' => 0x8c,
        'Ž' => 0x8e,
        '‘' => 0x91,
        '’' => 0x92,
        '“' => 0x93,
        '”' => 0x94,
        '•' => 0x95,
        '–' => 0x96,
        '—' => 0x97,
        '˜' => 0x98,
        '™' => 0x99,
        'š' => 0x9a,
        '›' => 0x9b,
        'œ' => 0x9c,
        'ž' => 0x9e,
        'Ÿ' => 0x9f,
        '\t' => b' ',
        _ => return None,
    })
}

fn font_name(family: Family, face: Face) -> &'static str {
    match (family, face.bold, face.italic) {
        (Family::Sans, false, false) => "Helvetica",
        (Family::Sans, true, false) => "Helvetica-Bold",
        (Family::Sans, false, true) => "Helvetica-Oblique",
        (Family::Sans, true, true) => "Helvetica-BoldOblique",
        (Family::Serif, false, false) => "Times-Roman",
        (Family::Serif, true, false) => "Times-Bold",
        (Family::Serif, false, true) => "Times-Italic",
        (Family::Serif, true, true) => "Times-BoldItalic",
    }
}

const FACES: [Face; 4] = [
    Face { bold: false, italic: false },
    Face { bold: true, italic: false },
    Face { bold: false, italic: true },
    Face { bold: true, italic: true },
];

fn font_key(face: Face) -> usize {
    FACES.iter().position(|f| *f == face).unwrap_or(0) + 1
}

fn literal(text: &str) -> Vec<u8> {
    let mut out = vec![b'('];
    for c in text.chars() {
        let byte = win_ansi(c).unwrap_or(b'?');
        if matches!(byte, b'(' | b')' | b'\\') {
            out.push(b'\\');
        }
        out.push(byte);
    }
    out.push(b')');
    out
}

fn info_text(text: &str) -> Vec<u8> {
    let mut out = vec![b'(', 0xfe, 0xff];
    for unit in text.encode_utf16() {
        for byte in unit.to_be_bytes() {
            if matches!(byte, b'(' | b')' | b'\\') {
                out.push(b'\\');
            }
            out.push(byte);
        }
    }
    out.push(b')');
    out
}

fn content(layout: &Layout, page: usize, height: f32) -> Vec<u8> {
    let mut out = Vec::new();
    for mark in &layout.pages[page].marks {
        match mark {
            Mark::Text { x, y, size, face, text } => {
                out.extend(format!("BT /F{} {size:.2} Tf {x:.2} {:.2} Td ", font_key(*face), height - y).into_bytes());
                out.extend(literal(text));
                out.extend(b" Tj ET\n");
            }
            Mark::Rule { x1, x2, y } => {
                out.extend(format!("0.6 w 0 0 0 RG {x1:.2} {y:.2} m {x2:.2} {y:.2} l S\n", y = height - y).into_bytes());
            }
        }
    }
    out
}

/// A PDF of the laid-out pages, using the standard fonts so its text stays selectable for
/// applicant tracking systems.
pub fn render(layout: &Layout, title: &str) -> Vec<u8> {
    let (width, height) = layout.style.paper.size();
    let page_count = layout.pages.len();
    let first_font = 3;
    let first_page = first_font + FACES.len();
    let info = first_page + 2 * page_count;
    let mut objects: Vec<Vec<u8>> = Vec::new();
    objects.push(b"<< /Type /Catalog /Pages 2 0 R >>".to_vec());
    let kids: String = (0..page_count).map(|i| format!("{} 0 R ", first_page + 2 * i)).collect();
    objects.push(format!("<< /Type /Pages /Kids [{}] /Count {page_count} >>", kids.trim_end()).into_bytes());
    for face in FACES {
        let name = font_name(layout.style.family, face);
        objects.push(format!("<< /Type /Font /Subtype /Type1 /BaseFont /{name} /Encoding /WinAnsiEncoding >>").into_bytes());
    }
    let fonts: String = FACES.iter().enumerate().map(|(i, face)| format!("/F{} {} 0 R ", font_key(*face), first_font + i)).collect();
    for page in 0..page_count {
        let stream = content(layout, page, height);
        objects.push(
            format!(
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {width:.2} {height:.2}] /Resources << /Font << {} >> >> /Contents {} 0 R >>",
                fonts.trim_end(),
                first_page + 2 * page + 1
            )
            .into_bytes(),
        );
        let mut object = format!("<< /Length {} >>\nstream\n", stream.len()).into_bytes();
        object.extend(stream);
        object.extend(b"\nendstream");
        objects.push(object);
    }
    let mut info_object = b"<< /Title ".to_vec();
    info_object.extend(info_text(title));
    info_object.extend(b" /Producer (Silas) >>");
    objects.push(info_object);

    let mut out = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n".to_vec();
    let mut offsets = Vec::new();
    for (index, object) in objects.iter().enumerate() {
        offsets.push(out.len());
        out.extend(format!("{} 0 obj\n", index + 1).into_bytes());
        out.extend(object);
        out.extend(b"\nendobj\n");
    }
    let xref = out.len();
    let mut table = format!("xref\n0 {}\n0000000000 65535 f \n", objects.len() + 1);
    for offset in offsets {
        let _ = writeln!(table, "{offset:010} 00000 n ");
    }
    let _ = write!(table, "trailer\n<< /Size {} /Root 1 0 R /Info {info} 0 R >>\nstartxref\n{xref}\n%%EOF\n", objects.len() + 1);
    out.extend(table.into_bytes());
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::documents::layout::{fit, Paper, Request};
    use crate::documents::markup::parse;

    #[test]
    fn the_pdf_reads_back_as_the_text_written() {
        let blocks = parse("# Zoë Brown\nzoe@example.com\n\n## Experience\n### Analyst (Data) | 2021 – 2024\n- Saved “$40k” a year\n");
        let layout = fit(&blocks, Request { family: Family::Sans, paper: Paper::A4, pages: None });
        let bytes = render(&layout, "Zoë Brown – Analyst");
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("cv.pdf");
        std::fs::write(&path, &bytes).unwrap();
        let text = pdf_extract::extract_text(&path).unwrap();
        for wanted in ["Zoë Brown", "Experience", "Analyst (Data)", "2021 – 2024", "Saved “$40k” a year"] {
            assert!(text.contains(wanted), "{wanted} in {text:?}");
        }
    }

    #[test]
    fn characters_outside_win_ansi_are_reported_not_encoded() {
        assert_eq!(win_ansi('é'), Some(0xe9));
        assert_eq!(win_ansi('•'), Some(0x95));
        assert_eq!(win_ansi('→'), None);
        assert_eq!(literal("a(b)\\"), b"(a\\(b\\)\\\\)".to_vec());
    }
}
