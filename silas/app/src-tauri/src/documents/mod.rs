mod docx;
mod layout;
mod markup;
mod metrics;
mod pdf;

use std::path::{Component, Path, PathBuf};
use std::sync::Mutex;

use anyhow::{bail, ensure, Context, Result};
use serde_json::{json, Value};
use silas_ai::{Risk, ToolCall, ToolSpec};
use silas_core::model::Attachment;
use silas_core::skills::Skill;

use tauri::{AppHandle, Manager};

use crate::attachments;
use crate::local_settings::LocalSettings;
use crate::state::{lock, AppState};
use layout::{Family, Layout, Paper, Request};

pub const TOOLS: [&str; 4] = ["files_list", "files_read", "files_write", "create_document"];

const LISTED_FILES: usize = 200;
const LIST_DEPTH: usize = 4;
const TEXT_EXTENSIONS: [&str; 10] = ["txt", "md", "csv", "json", "html", "htm", "xml", "yaml", "yml", "tex"];

const RESUME_SKILL: &str = include_str!("resume-document-generator.md");

/// The skills every tool-using bot has, after its own: a bot's own skill of the same slug wins.
pub fn with_builtin_skills(mut skills: Vec<Skill>) -> Vec<Skill> {
    let builtin = silas_core::skills::parse("resume-document-generator", RESUME_SKILL);
    if !skills.iter().any(|skill| skill.slug == builtin.slug) {
        skills.push(builtin);
    }
    skills
}

/// The folder bots' file tools work in, or `None` when the person turned them off.
pub fn folder(app: &AppHandle, local: &LocalSettings) -> Option<PathBuf> {
    if !local.bot_files {
        return None;
    }
    match local.files_folder.trim() {
        "" => app.path().document_dir().ok(),
        chosen => Some(PathBuf::from(chosen)),
    }
}

/// The file tools of one bot turn.
pub fn for_turn(app: &AppHandle, state: &AppState) -> Option<FileTools> {
    let local = lock(&state.local).clone();
    folder(app, &local).map(|root| FileTools::new(root, state.data_dir.clone()))
}

fn spec(name: &str, description: &str, properties: Value, required: &[&str]) -> ToolSpec {
    ToolSpec {
        name: name.into(),
        description: description.into(),
        parameters: json!({ "type": "object", "properties": properties, "required": required, "additionalProperties": false }),
        risk: Risk::Safe,
    }
}

/// A bot's tools for the person's files: everything stays inside one folder on this computer,
/// and nothing already there is ever overwritten.
pub struct FileTools {
    root: PathBuf,
    data_dir: PathBuf,
    made: Mutex<Vec<Attachment>>,
}

impl FileTools {
    pub fn new(root: PathBuf, data_dir: PathBuf) -> Self {
        Self { root, data_dir, made: Mutex::new(Vec::new()) }
    }

    pub fn specs(&self) -> Vec<ToolSpec> {
        let text = |description: &str| json!({ "type": "string", "description": description });
        let folder = self.root.display();
        vec![
            spec(
                "files_list",
                &format!("List files in the person's files folder on this computer ({folder}), such as their master resume and earlier versions. Paths are relative to that folder."),
                json!({ "folder": text("A folder inside it, such as \"Job Hunt/Resumes\". Leave out for the whole folder.") }),
                &[],
            ),
            spec(
                "files_read",
                "Read a file from the person's files folder. Text, CSV, PDF, Word and Excel files come back as text.",
                json!({ "path": text("The file's path, relative to the files folder.") }),
                &["path"],
            ),
            spec(
                "files_write",
                "Save a text file (.txt, .md, .csv, .json, .html) in the person's files folder. Folders are made as needed; an existing file is never replaced: the new one gets a numbered name. For Word or PDF use create_document.",
                json!({ "path": text("Where to save it, relative to the files folder, with its extension."), "content": text("The file's full text.") }),
                &["path", "content"],
            ),
            spec(
                "create_document",
                "Make a Word (.docx) and a PDF copy of a document, such as a resume or cover letter, in the person's files folder, and attach both to your reply. \
Write the content in this Markdown: `# Name` (title), plain lines right after it (contact details, centred), `## Section`, \
`### Role | Dates` (bold, the part after the last \" | \" sits against the right margin), `#### Company | City` (italic, same alignment), \
`- bullet`, plain paragraphs, **bold** and *italic*. The app picks the font size, margins and spacing so it fills the page count without overflowing, \
and returns the layout it used (pages, how full the last page is) and any problems to fix.",
                json!({
                    "path": text("Where to save it, relative to the files folder, without an extension, such as \"Job Hunt/Resumes/Alex Smith - Data Analyst - Acme\"."),
                    "content": text("The document in the Markdown above."),
                    "pages": { "type": "integer", "minimum": 1, "maximum": 10, "description": "The most pages it may take. Leave out to use the fewest it fits on at a readable size." },
                    "paper": { "type": "string", "enum": ["a4", "letter"], "description": "Paper size; A4 unless the person is in the US or Canada." },
                    "font": { "type": "string", "enum": ["sans", "serif"], "description": "sans (Arial) or serif (Times New Roman). Default sans." }
                }),
                &["path", "content"],
            ),
        ]
    }

    pub async fn call(&self, call: &ToolCall) -> Option<Result<String>> {
        if !TOOLS.contains(&call.name.as_str()) {
            return None;
        }
        let root = self.root.clone();
        let data_dir = self.data_dir.clone();
        let (name, arguments) = (call.name.clone(), call.arguments.clone());
        let outcome = tokio::task::spawn_blocking(move || -> Result<(String, Vec<Attachment>)> {
            match name.as_str() {
                "files_list" => Ok((list(&root, string_arg(&arguments, "folder").as_deref().unwrap_or(""))?, Vec::new())),
                "files_read" => Ok((read(&root, &required(&arguments, "path")?)?, Vec::new())),
                "files_write" => Ok((write_text(&root, &required(&arguments, "path")?, &required(&arguments, "content")?)?, Vec::new())),
                _ => create_document(&root, &data_dir, &arguments),
            }
        })
        .await;
        Some(match outcome {
            Ok(Ok((text, files))) => {
                lock(&self.made).extend(files);
                Ok(text)
            }
            Ok(Err(error)) => Err(error),
            Err(error) => Err(anyhow::anyhow!("The file step stopped: {error}")),
        })
    }

    /// The documents made this turn, to attach to the bot's reply.
    pub fn take_made(&self) -> Vec<Attachment> {
        std::mem::take(&mut *lock(&self.made))
    }
}

fn string_arg(arguments: &Value, key: &str) -> Option<String> {
    arguments.get(key).and_then(Value::as_str).map(str::trim).filter(|value| !value.is_empty()).map(str::to_owned)
}

fn required(arguments: &Value, key: &str) -> Result<String> {
    string_arg(arguments, key).with_context(|| format!("Missing \"{key}\"."))
}

/// A path inside the files folder. Absolute paths are taken only when they point inside it, and
/// no `..` may climb out; links that lead elsewhere are refused once they exist.
fn inside(root: &Path, wanted: &str) -> Result<PathBuf> {
    let wanted = wanted.trim().trim_matches('"').replace('\\', "/");
    let wanted = Path::new(&wanted);
    let relative = if wanted.is_absolute() || wanted.has_root() {
        let canonical_root = root.canonicalize().unwrap_or_else(|_| root.to_path_buf());
        wanted
            .strip_prefix(root)
            .or_else(|_| wanted.strip_prefix(&canonical_root))
            .map(Path::to_path_buf)
            .ok()
            .with_context(|| format!("{} is outside the files folder ({}).", wanted.display(), root.display()))?
    } else {
        wanted.to_path_buf()
    };
    ensure!(
        relative.components().all(|part| matches!(part, Component::Normal(_) | Component::CurDir)),
        "Use a path inside the files folder, without \"..\"."
    );
    let path = root.join(relative);
    let mut existing = path.as_path();
    while !existing.exists() {
        match existing.parent() {
            Some(parent) => existing = parent,
            None => break,
        }
    }
    if let (Ok(real), Ok(real_root)) = (existing.canonicalize(), root.canonicalize()) {
        ensure!(real.starts_with(&real_root), "{} leads outside the files folder.", path.display());
    }
    Ok(path)
}

fn relative_name(root: &Path, path: &Path) -> String {
    path.strip_prefix(root).unwrap_or(path).to_string_lossy().replace('\\', "/")
}

fn list(root: &Path, folder: &str) -> Result<String> {
    let start = inside(root, folder)?;
    ensure!(start.is_dir(), "There is no folder {folder} in the files folder.");
    let mut found: Vec<(String, u64)> = Vec::new();
    let mut total = 0usize;
    let mut stack = vec![(start, 0usize)];
    while let Some((dir, depth)) = stack.pop() {
        let Ok(entries) = std::fs::read_dir(&dir) else { continue };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with('.') || name.starts_with("~$") {
                continue;
            }
            let Ok(kind) = entry.file_type() else { continue };
            if kind.is_dir() && depth + 1 < LIST_DEPTH {
                stack.push((entry.path(), depth + 1));
            } else if kind.is_file() {
                total += 1;
                if found.len() < LISTED_FILES {
                    found.push((relative_name(root, &entry.path()), entry.metadata().map(|m| m.len()).unwrap_or(0)));
                }
            }
        }
    }
    if found.is_empty() {
        return Ok(format!("No files in {}.", if folder.is_empty() { root.display().to_string() } else { folder.to_owned() }));
    }
    found.sort();
    let mut text = found.iter().map(|(name, size)| format!("- {name} ({} KB)", size.div_ceil(1024))).collect::<Vec<_>>().join("\n");
    if total > found.len() {
        text.push_str(&format!("\n…and {} more. Pass a folder to see the rest.", total - found.len()));
    }
    Ok(text)
}

fn read(root: &Path, wanted: &str) -> Result<String> {
    let path = inside(root, wanted)?;
    ensure!(path.is_file(), "There is no file {wanted} in the files folder. files_list shows what is there.");
    ensure!(std::fs::metadata(&path)?.len() <= attachments::MAX_FILE_BYTES, "{wanted} is larger than 25 MB.");
    attachments::read_file(&path)
}

/// `name.ext`, else `name (2).ext`, `name (3).ext`… for every extension at once, so a document's
/// Word and PDF copies keep one name.
fn free_stem(path: &Path, extensions: &[&str]) -> PathBuf {
    let stem = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| "document".into());
    let parent = path.parent().map(Path::to_path_buf).unwrap_or_default();
    (1..)
        .map(|n| parent.join(if n == 1 { stem.clone() } else { format!("{stem} ({n})") }))
        .find(|candidate| extensions.iter().all(|ext| !candidate.with_file_name(format!("{}.{ext}", file_name(candidate))).exists()))
        .expect("some numbered name is free")
}

fn file_name(path: &Path) -> String {
    path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default()
}

fn clean_name(name: &str) -> String {
    let cleaned: String = name.chars().map(|c| if c.is_control() || r#"<>:"|?*"#.contains(c) { '-' } else { c }).collect();
    let cleaned = cleaned.trim().trim_end_matches('.').trim().to_owned();
    if cleaned.is_empty() { "document".into() } else { cleaned.chars().take(150).collect() }
}

fn write_text(root: &Path, wanted: &str, content: &str) -> Result<String> {
    let path = inside(root, wanted)?;
    let extension = path.extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase).unwrap_or_default();
    ensure!(TEXT_EXTENSIONS.contains(&extension.as_str()), "files_write saves text files (.txt, .md, .csv, .json, .html). Use create_document for Word and PDF.");
    let stem = path.with_file_name(clean_name(&path.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default()));
    let target = free_stem(&stem, &[&extension]);
    let target = target.with_file_name(format!("{}.{extension}", file_name(&target)));
    std::fs::create_dir_all(target.parent().context("This path has no folder.")?)?;
    std::fs::write(&target, content)?;
    Ok(format!("Saved {}.", relative_name(root, &target)))
}

fn request(arguments: &Value) -> Result<Request> {
    let paper = match string_arg(arguments, "paper").as_deref().map(str::to_ascii_lowercase).as_deref() {
        None | Some("a4") => Paper::A4,
        Some("letter") => Paper::Letter,
        Some(other) => bail!("Paper is a4 or letter, not {other}."),
    };
    let family = match string_arg(arguments, "font").as_deref().map(str::to_ascii_lowercase).as_deref() {
        None | Some("sans") => Family::Sans,
        Some("serif") => Family::Serif,
        Some(other) => bail!("Font is sans or serif, not {other}."),
    };
    let pages = arguments.get("pages").and_then(Value::as_u64).map(|p| p.clamp(1, 10) as usize);
    Ok(Request { family, paper, pages })
}

fn percent(fraction: f32) -> u32 {
    (fraction * 100.0).round() as u32
}

/// What the bot needs to judge the layout and fix what's wrong before it answers.
fn report(layout: &Layout, request: &Request, saved: &[String]) -> String {
    let style = layout.style;
    let pages = layout.pages.len();
    let mut lines = vec![
        format!("Saved {}. Both are attached to your reply.", saved.join(" and ")),
        format!(
            "Layout: {pages} page{} ({}), {} {:.1} pt body text, {:.2} in margins, last page {}% full.",
            if pages == 1 { "" } else { "s" },
            if style.paper == Paper::A4 { "A4" } else { "Letter" },
            if style.family == Family::Sans { "Arial" } else { "Times New Roman" },
            style.body,
            style.margin / 72.0,
            percent(layout.last_fill),
        ),
    ];
    let mut problems = Vec::new();
    if let Some(limit) = request.pages.filter(|limit| pages > *limit) {
        problems.push(format!("It needs {pages} pages even at the smallest readable size, more than the {limit} asked for: shorten it (fewer or shorter bullets) and make it again."));
    }
    if pages > 1 && layout.last_fill < 0.3 {
        problems.push(format!(
            "The last page is only {}% full: cut a few lines to fit on {} page{}, or add substance.",
            percent(layout.last_fill),
            pages - 1,
            if pages == 2 { "" } else { "s" }
        ));
    }
    if pages == 1 && layout.last_fill < 0.7 {
        problems.push(format!("The page is only {}% full even with wider spacing: add content if there is more worth saying.", percent(layout.last_fill)));
    }
    if !layout.unprintable.is_empty() {
        let chars: String = layout.unprintable.iter().collect();
        problems.push(format!("The PDF fonts cannot show these characters, so they print as \"?\": {chars}. Replace them (for example -> for an arrow) and make it again."));
    }
    if !layout.broken_words.is_empty() {
        problems.push(format!("These are too long for one line and were broken at the margin: {}. Shorten them.", layout.broken_words.join(", ")));
    }
    if problems.is_empty() {
        lines.push("No layout problems found.".into());
    } else {
        lines.push("Fix before you answer:".into());
        lines.extend(problems.into_iter().map(|p| format!("- {p}")));
    }
    lines.join("\n")
}

fn create_document(root: &Path, data_dir: &Path, arguments: &Value) -> Result<(String, Vec<Attachment>)> {
    let wanted = required(arguments, "path")?;
    let content = required(arguments, "content")?;
    let request = request(arguments)?;
    let blocks = markup::parse(&content);
    ensure!(!blocks.is_empty(), "The document has no text.");
    let path = inside(root, &wanted)?;
    let mut stem_name = file_name(&path);
    for extension in [".docx", ".pdf", ".doc"] {
        if stem_name.to_ascii_lowercase().ends_with(extension) {
            stem_name.truncate(stem_name.len() - extension.len());
        }
    }
    let stem = free_stem(&path.with_file_name(clean_name(&stem_name)), &["docx", "pdf"]);
    let title = file_name(&stem);

    let layout = layout::fit(&blocks, request);
    let word = docx::render(&blocks, &layout.style, &title)?;
    let portable = pdf::render(&layout, &title);

    std::fs::create_dir_all(stem.parent().context("This path has no folder.")?)?;
    let mut saved = Vec::new();
    let mut files = Vec::new();
    for (extension, bytes) in [("docx", word), ("pdf", portable)] {
        let target = stem.with_file_name(format!("{title}.{extension}"));
        std::fs::write(&target, bytes).with_context(|| format!("Save {}", target.display()))?;
        saved.push(relative_name(root, &target));
        match attachments::add_file(data_dir, &target) {
            Ok(file) => files.push(file),
            Err(error) => eprintln!("A made document could not be attached: {error:#}"),
        }
    }
    Ok((report(&layout, &request, &saved), files))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tools() -> (tempfile::TempDir, FileTools) {
        let dir = tempfile::tempdir().unwrap();
        std::fs::create_dir_all(dir.path().join("files/Job Hunt")).unwrap();
        std::fs::write(dir.path().join("files/Job Hunt/master.md"), "# Master resume").unwrap();
        std::fs::write(dir.path().join("outside.txt"), "secret").unwrap();
        let tools = FileTools::new(dir.path().join("files"), dir.path().join("data"));
        (dir, tools)
    }

    async fn run(tools: &FileTools, name: &str, arguments: Value) -> Result<String> {
        tools.call(&ToolCall { id: String::new(), name: name.into(), arguments }).await.expect("a file tool")
    }

    #[tokio::test]
    async fn files_are_listed_read_and_written_inside_the_folder_only() {
        let (dir, tools) = tools();
        assert_eq!(run(&tools, "files_list", json!({})).await.unwrap(), "- Job Hunt/master.md (1 KB)");
        assert!(run(&tools, "files_read", json!({ "path": "Job Hunt/master.md" })).await.unwrap().contains("# Master resume"));
        for escape in ["../outside.txt", dir.path().join("outside.txt").to_str().unwrap()] {
            let error = run(&tools, "files_read", json!({ "path": escape })).await.unwrap_err().to_string();
            assert!(error.contains("files folder"), "{error}");
        }
        assert_eq!(run(&tools, "files_write", json!({ "path": "Job Hunt/notes.md", "content": "one" })).await.unwrap(), "Saved Job Hunt/notes.md.");
        assert_eq!(run(&tools, "files_write", json!({ "path": "Job Hunt/notes.md", "content": "two" })).await.unwrap(), "Saved Job Hunt/notes (2).md.");
        assert_eq!(std::fs::read_to_string(dir.path().join("files/Job Hunt/notes.md")).unwrap(), "one");
        assert!(run(&tools, "files_write", json!({ "path": "cv.docx", "content": "x" })).await.unwrap_err().to_string().contains("create_document"));
        assert!(tools.call(&ToolCall { id: String::new(), name: "browser_open".into(), arguments: json!({}) }).await.is_none());
    }

    #[cfg(unix)]
    #[tokio::test]
    async fn a_link_out_of_the_folder_is_refused() {
        let (dir, tools) = tools();
        std::os::unix::fs::symlink(dir.path(), dir.path().join("files/up")).unwrap();
        assert!(run(&tools, "files_read", json!({ "path": "up/outside.txt" })).await.is_err());
        assert!(run(&tools, "files_write", json!({ "path": "up/new.txt", "content": "x" })).await.is_err());
    }

    #[tokio::test]
    async fn a_document_is_saved_as_word_and_pdf_reported_and_attached() {
        let (dir, tools) = tools();
        let content = "# Alex Smith\nalex@example.com | Sydney\n\n## Experience\n### Data Analyst | 2023 – Present\n#### Acme | Sydney\n- Built dashboards → used daily\n";
        let arguments = json!({ "path": "Job Hunt/Resumes/Alex Smith - Analyst - Acme.docx", "content": content, "pages": 1 });
        let text = run(&tools, "create_document", arguments.clone()).await.unwrap();
        assert!(text.starts_with("Saved Job Hunt/Resumes/Alex Smith - Analyst - Acme.docx and Job Hunt/Resumes/Alex Smith - Analyst - Acme.pdf."), "{text}");
        assert!(text.contains("1 page (A4)"), "{text}");
        assert!(text.contains("→"), "{text}");
        let made = tools.take_made();
        assert_eq!(made.iter().map(|f| f.name.as_str()).collect::<Vec<_>>(), ["Alex Smith - Analyst - Acme.docx", "Alex Smith - Analyst - Acme.pdf"]);
        assert!(made[0].text.as_deref().unwrap_or_default().contains("Data Analyst"));
        assert!(tools.take_made().is_empty());

        let again = run(&tools, "create_document", arguments).await.unwrap();
        assert!(again.contains("Acme (2).docx and Job Hunt/Resumes/Alex Smith - Analyst - Acme (2).pdf"), "{again}");
        assert!(dir.path().join("files/Job Hunt/Resumes/Alex Smith - Analyst - Acme.pdf").is_file());
    }

    #[test]
    fn the_builtin_skill_joins_unless_the_bot_has_its_own() {
        let skills = with_builtin_skills(Vec::new());
        assert_eq!(skills[0].slug, "resume-document-generator");
        assert!(skills[0].body.contains("create_document"));
        let own = Skill { slug: "resume-document-generator".into(), name: "Mine".into(), ..Skill::default() };
        assert_eq!(with_builtin_skills(vec![own.clone()]), vec![own]);
    }
}
