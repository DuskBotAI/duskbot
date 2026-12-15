use std::io::Read;
use std::path::{Path, PathBuf};

use anyhow::{bail, ensure, Context, Result};
use base64::{engine::general_purpose::STANDARD, Engine as _};
use silas_core::model::Attachment;

use crate::state::new_id;

/// The largest file a message can carry.
pub const MAX_FILE_BYTES: u64 = 25 * 1024 * 1024;
/// The most text kept from one file for the model.
pub const MAX_TEXT_BYTES: usize = 48 * 1024;

pub fn folder(data_dir: &Path) -> PathBuf {
    data_dir.join("attachments")
}

fn mime_of(name: &str) -> &'static str {
    let extension = Path::new(name).extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase();
    match extension.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "pdf" => "application/pdf",
        "docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "xlsx" | "xlsm" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "xls" => "application/vnd.ms-excel",
        "ods" => "application/vnd.oasis.opendocument.spreadsheet",
        "csv" => "text/csv",
        "json" => "application/json",
        "md" | "markdown" => "text/markdown",
        "html" | "htm" => "text/html",
        "txt" | "log" | "xml" | "yaml" | "yml" | "toml" | "ini" | "tsv" | "rs" | "py" | "js" | "ts" | "tsx" | "jsx" | "java" | "c"
        | "cpp" | "h" | "cs" | "go" | "rb" | "php" | "sql" | "sh" | "ps1" | "css" | "svelte" | "vue" => "text/plain",
        _ => "application/octet-stream",
    }
}

fn clip(mut text: String) -> String {
    if text.len() > MAX_TEXT_BYTES {
        let mut end = MAX_TEXT_BYTES;
        while !text.is_char_boundary(end) {
            end -= 1;
        }
        text.truncate(end);
        text.push_str("\n[The rest of this file was cut to fit.]");
    }
    text
}

fn docx_text(path: &Path) -> Result<String> {
    let mut archive = zip::ZipArchive::new(std::fs::File::open(path)?)?;
    let mut xml = String::new();
    archive.by_name("word/document.xml").context("This Word file has no document body.")?.read_to_string(&mut xml)?;
    let mut text = String::new();
    let mut rest = xml.as_str();
    while let Some(start) = rest.find('<') {
        text.push_str(&rest[..start]);
        let Some(end) = rest[start..].find('>') else { break };
        let tag = &rest[start + 1..start + end];
        if tag == "/w:p" || tag.starts_with("w:br") {
            text.push('\n');
        } else if tag.starts_with("w:tab") && !tag.starts_with("w:tabs") {
            text.push('\t');
        }
        rest = &rest[start + end + 1..];
    }
    Ok(unescape(&text))
}

fn unescape(text: &str) -> String {
    text.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'").replace("&amp;", "&")
}

fn sheet_text(path: &Path) -> Result<String> {
    use calamine::{open_workbook_auto, Reader};
    let mut workbook = open_workbook_auto(path).context("Could not open this spreadsheet.")?;
    let mut text = String::new();
    for name in workbook.sheet_names() {
        let Ok(range) = workbook.worksheet_range(&name) else { continue };
        text.push_str(&format!("## {name}\n"));
        for row in range.rows() {
            let cells: Vec<String> = row.iter().map(|cell| cell.to_string().replace(['\t', '\n'], " ")).collect();
            if cells.iter().any(|c| !c.is_empty()) {
                text.push_str(&cells.join("\t"));
                text.push('\n');
            }
            if text.len() > MAX_TEXT_BYTES {
                return Ok(text);
            }
        }
        text.push('\n');
    }
    Ok(text)
}

/// The text a model reads from a file, or `None` when it has no readable text.
pub fn extract_text(path: &Path, mime: &str) -> Option<String> {
    let text = match mime {
        "application/pdf" => pdf_extract::extract_text(path).ok(),
        m if m.ends_with("wordprocessingml.document") => docx_text(path).ok(),
        m if m.contains("spreadsheet") || m == "application/vnd.ms-excel" => sheet_text(path).ok(),
        m if m.starts_with("text/") || m == "application/json" => std::fs::read(path).ok().map(|bytes| String::from_utf8_lossy(&bytes).into_owned()),
        _ => None,
    }?;
    let text = text.trim();
    (!text.is_empty()).then(|| clip(text.to_owned()))
}

/// A file's name and text as a tool result, or a note that its contents cannot be read.
pub fn read_file(path: &Path) -> Result<String> {
    let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("File");
    ensure!(path.is_file(), "File is no longer available.");
    Ok(match extract_text(path, mime_of(name)) {
        Some(text) => format!("{name}\n\n{text}"),
        None => format!("File reference: {name} (contents not included)"),
    })
}

fn safe_name(name: &str) -> String {
    let base = Path::new(name).file_name().and_then(|n| n.to_str()).unwrap_or("");
    let cleaned: String = base.chars().map(|c| if c.is_control() || r#"<>:"/\|?*"#.contains(c) { '_' } else { c }).collect();
    let cleaned = cleaned.trim().trim_matches('.').to_owned();
    if cleaned.is_empty() {
        "file".to_owned()
    } else {
        cleaned.chars().take(120).collect()
    }
}

fn store(data_dir: &Path, name: &str, write: impl FnOnce(&Path) -> Result<u64>) -> Result<Attachment> {
    let id = new_id();
    let name = safe_name(name);
    let dir = folder(data_dir).join(&id);
    std::fs::create_dir_all(&dir)?;
    let path = dir.join(&name);
    let size = write(&path)?;
    let mime = mime_of(&name).to_owned();
    let text = extract_text(&path, &mime);
    Ok(Attachment { id, name, path: path.to_string_lossy().into_owned(), mime, size, text })
}

/// Copies a file the person picked into the app's attachments folder.
pub fn add_file(data_dir: &Path, source: &Path) -> Result<Attachment> {
    let meta = std::fs::metadata(source).context("This file is no longer available.")?;
    ensure!(meta.is_file(), "Choose a file, not a folder.");
    ensure!(meta.len() <= MAX_FILE_BYTES, "Choose a file of 25 MB or less.");
    let name = source.file_name().and_then(|n| n.to_str()).unwrap_or("file").to_owned();
    store(data_dir, &name, |path| Ok(std::fs::copy(source, path)?))
}

/// Saves a pasted file, sent as base64 by the window.
pub fn add_pasted(data_dir: &Path, name: &str, base64: &str) -> Result<Attachment> {
    let bytes = STANDARD.decode(base64.trim()).context("The pasted file could not be read.")?;
    ensure!(!bytes.is_empty(), "The pasted file is empty.");
    ensure!(bytes.len() as u64 <= MAX_FILE_BYTES, "Paste a file of 25 MB or less.");
    store(data_dir, name, |path| {
        std::fs::write(path, &bytes)?;
        Ok(bytes.len() as u64)
    })
}

/// The stored copy of an attachment, only inside the app's attachments folder.
pub fn stored_path(data_dir: &Path, path: &str) -> Result<PathBuf> {
    let root = folder(data_dir).canonicalize().context("No attachments are stored yet.")?;
    let path = Path::new(path).canonicalize().context("This attachment is no longer available.")?;
    if !path.starts_with(&root) {
        bail!("This file is not an attachment.");
    }
    Ok(path)
}

/// An image attachment as a data URL, for showing it in the chat.
pub fn image_data_url(data_dir: &Path, path: &str) -> Result<String> {
    let path = stored_path(data_dir, path)?;
    let mime = mime_of(&path.to_string_lossy());
    ensure!(mime.starts_with("image/"), "This attachment is not an image.");
    Ok(format!("data:{mime};base64,{}", STANDARD.encode(std::fs::read(path)?)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn picked_text_files_are_copied_and_read_and_names_are_made_safe() {
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("notes.md");
        std::fs::write(&source, "# Plan\nApply to Acme").unwrap();
        let added = add_file(dir.path(), &source).unwrap();
        assert_eq!((added.name.as_str(), added.mime.as_str(), added.size), ("notes.md", "text/markdown", 20));
        assert_eq!(added.text.as_deref(), Some("# Plan\nApply to Acme"));
        assert!(Path::new(&added.path).starts_with(folder(dir.path())));
        assert_eq!(safe_name("../../evil:name?.txt"), "evil_name_.txt");
        assert_eq!(safe_name(""), "file");
    }

    #[test]
    fn pasted_images_are_saved_without_text_and_shown_only_from_the_attachments_folder() {
        let dir = tempfile::tempdir().unwrap();
        let png = STANDARD.encode([0x89, b'P', b'N', b'G']);
        let image = add_pasted(dir.path(), "Pasted image.png", &png).unwrap();
        assert!(image.is_image());
        assert_eq!(image.text, None);
        assert_eq!(image_data_url(dir.path(), &image.path).unwrap(), format!("data:image/png;base64,{png}"));
        let outside = dir.path().join("secret.png");
        std::fs::write(&outside, b"x").unwrap();
        assert!(image_data_url(dir.path(), &outside.to_string_lossy()).is_err());
        assert!(add_pasted(dir.path(), "x.png", "not base64!").is_err());
    }

    #[test]
    fn library_files_read_as_text_or_as_a_reference() {
        let dir = tempfile::tempdir().unwrap();
        let page = dir.path().join("tasks.MD");
        let binary = dir.path().join("photo.raw");
        std::fs::write(&page, "Review notes").unwrap();
        std::fs::write(&binary, [0xff]).unwrap();
        assert_eq!(read_file(&page).unwrap(), "tasks.MD\n\nReview notes");
        assert!(read_file(&binary).unwrap().contains("contents not included"));
        assert!(read_file(&dir.path().join("gone.txt")).is_err());
    }

    #[test]
    fn word_and_long_files_become_plain_text() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("cv.docx");
        let mut zip = zip::ZipWriter::new(std::fs::File::create(&path).unwrap());
        zip.start_file("word/document.xml", zip::write::SimpleFileOptions::default()).unwrap();
        zip.write_all(br#"<w:document><w:body><w:p><w:r><w:t>Data &amp; AI</w:t></w:r></w:p><w:p><w:r><w:t>Sydney</w:t></w:r></w:p></w:body></w:document>"#).unwrap();
        zip.finish().unwrap();
        assert_eq!(extract_text(&path, mime_of("cv.docx")).as_deref(), Some("Data & AI\nSydney"));

        let long = dir.path().join("long.txt");
        std::fs::write(&long, "a".repeat(MAX_TEXT_BYTES + 10)).unwrap();
        let text = extract_text(&long, "text/plain").unwrap();
        assert!(text.len() < MAX_TEXT_BYTES + 100 && text.ends_with("cut to fit.]"));
        assert_eq!(extract_text(&long, "application/octet-stream"), None);
    }
}
