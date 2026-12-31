use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};

use anyhow::{ensure, Context, Result};
use serde::{Deserialize, Serialize};

/// A skill: a Markdown file at `<data_dir>/bots/<bot_id>/skills/<slug>.md` whose front
/// matter holds `name` and `description`.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Skill {
    pub slug: String,
    pub name: String,
    pub description: String,
    pub body: String,
}

const MAX_SLUG_BYTES: usize = 64;
const MAX_BOT_ID_BYTES: usize = 128;
const EXTENSION: &str = "md";

/// Lowercase ASCII letters and digits joined by single dashes, at most 64 bytes. Empty when
/// `text` has no letters or digits.
pub fn sanitize_slug(text: &str) -> String {
    let mut slug = String::new();
    let mut dash = false;
    for c in text.chars() {
        if c.is_ascii_alphanumeric() {
            if dash && !slug.is_empty() {
                slug.push('-');
            }
            dash = false;
            if slug.len() >= MAX_SLUG_BYTES {
                break;
            }
            slug.push(c.to_ascii_lowercase());
        } else {
            dash = true;
        }
    }
    slug.truncate(MAX_SLUG_BYTES);
    slug.trim_end_matches('-').to_owned()
}

fn is_valid_slug(slug: &str) -> bool {
    !slug.is_empty() && sanitize_slug(slug) == slug
}

pub fn skills_dir(data_dir: &Path, bot_id: &str) -> Result<PathBuf> {
    ensure!(
        !bot_id.is_empty()
            && bot_id.len() <= MAX_BOT_ID_BYTES
            && !bot_id.starts_with('.')
            && bot_id
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.')),
        "This bot id cannot name a folder: {bot_id:?}"
    );
    Ok(data_dir.join("bots").join(bot_id).join("skills"))
}

fn skill_path(data_dir: &Path, bot_id: &str, slug: &str) -> Result<Option<PathBuf>> {
    let dir = skills_dir(data_dir, bot_id)?;
    Ok(is_valid_slug(slug).then(|| dir.join(format!("{slug}.{EXTENSION}"))))
}

/// The bot's skills sorted by name (case-insensitive), then slug. Files that are not
/// regular `.md` files with a valid slug as their name are skipped.
pub fn list(data_dir: &Path, bot_id: &str) -> Result<Vec<Skill>> {
    let dir = skills_dir(data_dir, bot_id)?;
    let entries = match fs::read_dir(&dir) {
        Ok(entries) => entries,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(error).with_context(|| format!("Read {}", dir.display())),
    };
    let mut skills = Vec::new();
    for entry in entries {
        let entry = entry.with_context(|| format!("Read {}", dir.display()))?;
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some(EXTENSION) {
            continue;
        }
        let Some(slug) = path.file_stem().and_then(|s| s.to_str()) else {
            continue;
        };
        if !is_valid_slug(slug) {
            continue;
        }
        if let Some(skill) = read_skill(&path, slug)? {
            skills.push(skill);
        }
    }
    skills.sort_by(|a, b| {
        a.name
            .to_lowercase()
            .cmp(&b.name.to_lowercase())
            .then_with(|| a.slug.cmp(&b.slug))
    });
    Ok(skills)
}

/// The skill with this slug, or `None` when it does not exist or the slug is not valid.
pub fn get(data_dir: &Path, bot_id: &str, slug: &str) -> Result<Option<Skill>> {
    match skill_path(data_dir, bot_id, slug)? {
        Some(path) => read_skill(&path, slug),
        None => Ok(None),
    }
}

/// Writes the skill and returns it as stored. The slug is sanitised from `skill.slug`, or
/// from the name when that is empty; name and description are kept to one line, and an
/// empty name becomes the slug. The file is replaced atomically and a link in its place is
/// replaced, never followed.
pub fn save(data_dir: &Path, bot_id: &str, skill: &Skill) -> Result<Skill> {
    let slug = sanitize_slug(if skill.slug.trim().is_empty() {
        &skill.name
    } else {
        &skill.slug
    });
    ensure!(
        !slug.is_empty(),
        "A skill needs a name with letters or digits"
    );
    let name = one_line(&skill.name);
    let saved = Skill {
        name: if name.is_empty() { slug.clone() } else { name },
        description: one_line(&skill.description),
        body: skill.body.clone(),
        slug,
    };
    let dir = skills_dir(data_dir, bot_id)?;
    fs::create_dir_all(&dir).with_context(|| format!("Create {}", dir.display()))?;
    let path = dir.join(format!("{}.{EXTENSION}", saved.slug));
    let mut file = tempfile::NamedTempFile::new_in(&dir)
        .with_context(|| format!("Create a file in {}", dir.display()))?;
    file.write_all(render(&saved).as_bytes())?;
    file.as_file().sync_all()?;
    file.persist(&path)
        .with_context(|| format!("Write {}", path.display()))?;
    Ok(saved)
}

/// Returns whether the skill existed. An invalid slug names no skill.
pub fn delete(data_dir: &Path, bot_id: &str, slug: &str) -> Result<bool> {
    let Some(path) = skill_path(data_dir, bot_id, slug)? else {
        return Ok(false);
    };
    match fs::remove_file(&path) {
        Ok(()) => Ok(true),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(false),
        Err(error) => Err(error).with_context(|| format!("Delete {}", path.display())),
    }
}

/// Removes the bot's whole skills folder. Returns whether it existed.
pub fn delete_all(data_dir: &Path, bot_id: &str) -> Result<bool> {
    let dir = skills_dir(data_dir, bot_id)?;
    match fs::remove_dir_all(&dir) {
        Ok(()) => Ok(true),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(false),
        Err(error) => Err(error).with_context(|| format!("Delete {}", dir.display())),
    }
}

/// One line per skill (name, slug, description) for the system prompt; empty without skills.
pub fn catalog(skills: &[Skill]) -> String {
    if skills.is_empty() {
        return String::new();
    }
    let mut text =
        String::from("Skills. When one covers the task, load it with load_skill before you start and follow its steps:\n");
    for skill in skills {
        let name = one_line(&skill.name);
        let description = one_line(&skill.description);
        if description.is_empty() {
            text.push_str(&format!("- {name} ({})\n", skill.slug));
        } else {
            text.push_str(&format!("- {name} ({}): {description}\n", skill.slug));
        }
    }
    text
}

fn read_skill(path: &Path, slug: &str) -> Result<Option<Skill>> {
    match fs::symlink_metadata(path) {
        Ok(metadata) if metadata.is_file() => {}
        Ok(_) => return Ok(None),
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error).with_context(|| format!("Read {}", path.display())),
    }
    let bytes = fs::read(path).with_context(|| format!("Read {}", path.display()))?;
    Ok(Some(parse(slug, &String::from_utf8_lossy(&bytes))))
}

fn one_line(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Reads a skill file. Without a closed `---` front matter the whole text is the body and
/// the name is the slug.
pub fn parse(slug: &str, text: &str) -> Skill {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let mut skill = Skill {
        slug: slug.to_owned(),
        ..Skill::default()
    };
    match split_front_matter(text) {
        Some((front, body)) => {
            for line in front.lines() {
                let Some((key, value)) = line.split_once(':') else {
                    continue;
                };
                match key.trim() {
                    "name" => skill.name = unquote(value.trim()),
                    "description" => skill.description = unquote(value.trim()),
                    _ => {}
                }
            }
            skill.body = body.to_owned();
        }
        None => skill.body = text.to_owned(),
    }
    if skill.name.trim().is_empty() {
        skill.name = slug.to_owned();
    }
    skill
}

fn split_front_matter(text: &str) -> Option<(&str, &str)> {
    let rest = text
        .strip_prefix("---\r\n")
        .or_else(|| text.strip_prefix("---\n"))?;
    let mut offset = 0;
    for line in rest.split_inclusive('\n') {
        if line.trim_end_matches(['\r', '\n']) == "---" {
            return Some((&rest[..offset], &rest[offset + line.len()..]));
        }
        offset += line.len();
    }
    None
}

fn unquote(value: &str) -> String {
    if value.len() >= 2 && value.starts_with('"') && value.ends_with('"') {
        if let Ok(text) = serde_json::from_str::<String>(value) {
            return text;
        }
    }
    if value.len() >= 2 && value.starts_with('\'') && value.ends_with('\'') {
        return value[1..value.len() - 1].replace("''", "'");
    }
    value.to_owned()
}

fn quote_if_needed(value: &str) -> String {
    let plain = !value.is_empty()
        && !value.starts_with(|c: char| "\"'!&*?|>%@`#[]{},-".contains(c) || c.is_whitespace())
        && !value.ends_with(char::is_whitespace)
        && !value.contains(": ")
        && !value.contains(" #")
        && !value.ends_with(':');
    if plain {
        value.to_owned()
    } else {
        serde_json::Value::String(value.to_owned()).to_string()
    }
}

/// The file text for a skill.
pub fn render(skill: &Skill) -> String {
    format!(
        "---\nname: {}\ndescription: {}\n---\n{}",
        quote_if_needed(&skill.name),
        quote_if_needed(&skill.description),
        skill.body
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn skill(slug: &str, name: &str, description: &str, body: &str) -> Skill {
        Skill {
            slug: slug.into(),
            name: name.into(),
            description: description.into(),
            body: body.into(),
        }
    }

    #[test]
    fn slugs_are_lowercase_ascii_words_joined_by_dashes() {
        assert_eq!(
            sanitize_slug("Write a Cover Letter!"),
            "write-a-cover-letter"
        );
        assert_eq!(sanitize_slug("  --Résumé__v2--  "), "r-sum-v2");
        assert_eq!(sanitize_slug("../../etc/passwd"), "etc-passwd");
        assert_eq!(sanitize_slug("..\\..\\boot.ini"), "boot-ini");
        assert_eq!(sanitize_slug("日本語"), "");
        assert_eq!(sanitize_slug("..."), "");
        let long = sanitize_slug(&"ab ".repeat(100));
        assert!(long.len() <= MAX_SLUG_BYTES);
        assert!(!long.ends_with('-'));
        assert_eq!(sanitize_slug(&"x".repeat(200)).len(), MAX_SLUG_BYTES);
        for slug in ["a", "a-b", "x1"] {
            assert!(is_valid_slug(slug));
        }
        for slug in ["", "A", "a--b", "-a", "a-", "a/b", "..", "a.md"] {
            assert!(!is_valid_slug(slug), "{slug}");
        }
    }

    #[test]
    fn bot_ids_that_could_leave_the_data_folder_are_refused() {
        let dir = Path::new("/data");
        assert_eq!(
            skills_dir(dir, "bot_1-a.b").unwrap(),
            PathBuf::from("/data/bots/bot_1-a.b/skills")
        );
        for id in ["", ".", "..", "../x", "a/b", "a\\b", ".hidden", "a b", "C:"] {
            assert!(skills_dir(dir, id).is_err(), "{id}");
        }
        assert!(skills_dir(dir, &"a".repeat(MAX_BOT_ID_BYTES + 1)).is_err());
    }

    #[test]
    fn save_get_list_and_delete_round_trip() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let data = dir.path();
        assert!(list(data, "b1")?.is_empty());
        assert_eq!(get(data, "b1", "missing")?, None);

        let saved = save(
            data,
            "b1",
            &skill(
                "",
                "Cover letter",
                "Writes a cover letter",
                "# Steps\n\n1. Read the job\n",
            ),
        )?;
        assert_eq!(saved.slug, "cover-letter");
        assert_eq!(
            fs::read_to_string(data.join("bots/b1/skills/cover-letter.md"))?,
            "---\nname: Cover letter\ndescription: Writes a cover letter\n---\n# Steps\n\n1. Read the job\n"
        );
        assert_eq!(get(data, "b1", "cover-letter")?, Some(saved.clone()));

        let second = save(data, "b1", &skill("Apply Now", "apply", "", "body"))?;
        assert_eq!(second.slug, "apply-now");
        let third = save(data, "b1", &skill("zeta", "", "Last  \n line", ""))?;
        assert_eq!(third.name, "zeta");
        assert_eq!(third.description, "Last line");
        save(data, "b2", &skill("", "Other bot", "", ""))?;

        let names: Vec<_> = list(data, "b1")?.into_iter().map(|s| s.name).collect();
        assert_eq!(names, ["apply", "Cover letter", "zeta"]);

        let mut edited = saved.clone();
        edited.body = "New body".into();
        save(data, "b1", &edited)?;
        assert_eq!(get(data, "b1", "cover-letter")?.unwrap().body, "New body");
        assert_eq!(list(data, "b1")?.len(), 3);

        assert!(delete(data, "b1", "cover-letter")?);
        assert!(!delete(data, "b1", "cover-letter")?);
        assert_eq!(get(data, "b1", "cover-letter")?, None);
        assert_eq!(list(data, "b1")?.len(), 2);

        assert!(save(data, "b1", &skill("", "!!!", "", "")).is_err());
        assert!(save(data, "../b1", &skill("x", "x", "", "")).is_err());

        assert!(delete_all(data, "b1")?);
        assert!(!delete_all(data, "b1")?);
        assert!(list(data, "b1")?.is_empty());
        assert_eq!(list(data, "b2")?.len(), 1);
        Ok(())
    }

    #[test]
    fn traversal_slugs_never_touch_files_outside_the_skills_folder() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let data = dir.path();
        let outside = data.join("bots/b1/secret.md");
        fs::create_dir_all(outside.parent().unwrap())?;
        fs::write(&outside, "---\nname: secret\n---\nkeep")?;
        fs::write(data.join("passwd.md"), "keep")?;

        for slug in [
            "../secret",
            "..%2fsecret",
            "/etc/passwd",
            "../../../passwd",
            "..",
        ] {
            assert_eq!(get(data, "b1", slug)?, None, "{slug}");
            assert!(!delete(data, "b1", slug)?, "{slug}");
        }
        let saved = save(data, "b1", &skill("../../../passwd", "x", "", "mine"))?;
        assert_eq!(saved.slug, "passwd");
        assert!(data.join("bots/b1/skills/passwd.md").is_file());
        assert_eq!(fs::read_to_string(data.join("passwd.md"))?, "keep");
        assert_eq!(
            fs::read_to_string(&outside)?,
            "---\nname: secret\n---\nkeep"
        );
        Ok(())
    }

    #[test]
    fn list_skips_files_that_are_not_skills() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let data = dir.path();
        let skills = skills_dir(data, "b1")?;
        fs::create_dir_all(skills.join("folder.md"))?;
        fs::write(skills.join("notes.txt"), "x")?;
        fs::write(skills.join("Bad Name.md"), "x")?;
        fs::write(skills.join(".hidden.md"), "x")?;
        fs::write(skills.join("plain.md"), "Just a body")?;
        let listed = list(data, "b1")?;
        assert_eq!(listed, [skill("plain", "plain", "", "Just a body")]);
        assert_eq!(get(data, "b1", "folder")?, None);
        Ok(())
    }

    #[cfg(unix)]
    #[test]
    fn links_are_neither_followed_nor_written_through() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let data = dir.path();
        let skills = skills_dir(data, "b1")?;
        fs::create_dir_all(&skills)?;
        let target = data.join("target.md");
        fs::write(&target, "---\nname: target\n---\nsecret")?;
        std::os::unix::fs::symlink(&target, skills.join("link.md"))?;

        assert!(list(data, "b1")?.is_empty());
        assert_eq!(get(data, "b1", "link")?, None);
        save(data, "b1", &skill("link", "Link", "", "replaced"))?;
        assert_eq!(
            fs::read_to_string(&target)?,
            "---\nname: target\n---\nsecret"
        );
        assert_eq!(get(data, "b1", "link")?.unwrap().body, "replaced");
        assert!(delete(data, "b1", "link")?);
        assert!(target.is_file());
        Ok(())
    }

    #[test]
    fn front_matter_parses_quotes_crlf_bom_and_unknown_keys() {
        let parsed = parse(
            "s",
            "\u{feff}---\r\nname: \"Quoted: \\\"yes\\\"\"\r\ndescription: 'It''s fine'\r\nversion: 2\r\n---\r\nBody\r\n",
        );
        assert_eq!(parsed.name, "Quoted: \"yes\"");
        assert_eq!(parsed.description, "It's fine");
        assert_eq!(parsed.body, "Body\r\n");

        let parsed = parse("s", "---\nname: Time: 9:00\ndescription:\n---\n");
        assert_eq!(parsed.name, "Time: 9:00");
        assert_eq!(parsed.description, "");
        assert_eq!(parsed.body, "");

        let unclosed = "---\nname: x\nbody without end";
        assert_eq!(parse("s", unclosed), skill("s", "s", "", unclosed));
        assert_eq!(parse("s", "---\n---\nbody").name, "s");
        assert_eq!(parse("s", "--- \nname: x\n---\n").name, "s");
    }

    #[test]
    fn render_quotes_values_only_when_needed_and_round_trips() {
        for (name, description) in [
            ("Plain name", "Plain description"),
            ("Key: value", "# not a comment"),
            ("\"quoted\"", "'single'"),
            ("- list", "ends with colon:"),
            ("", ""),
            ("a #b", "[x], {y}"),
            ("Ünïcode ✓", "back\\slash"),
        ] {
            let original = skill("s", name, description, "---\nbody with a rule\n---\n");
            let parsed = parse("s", &render(&original));
            let expected_name = if name.is_empty() { "s" } else { name };
            assert_eq!(parsed.name, expected_name, "{name}");
            assert_eq!(parsed.description, description, "{description}");
            assert_eq!(parsed.body, original.body);
        }
        assert!(render(&skill("s", "Plain", "Also plain", "")).contains("name: Plain\n"));
        assert!(render(&skill("s", "a: b", "", "")).contains("name: \"a: b\"\n"));
    }

    #[test]
    fn catalog_lists_name_slug_and_description() {
        assert_eq!(catalog(&[]), "");
        let text = catalog(&[
            skill(
                "cover-letter",
                "Cover letter",
                "Writes a\ncover letter",
                "long body",
            ),
            skill("bare", "Bare", "", ""),
        ]);
        assert_eq!(
            text,
            "Skills. When one covers the task, load it with load_skill before you start and follow its steps:\n\
             - Cover letter (cover-letter): Writes a cover letter\n\
             - Bare (bare)\n"
        );
        assert!(!text.contains("long body"));
    }
}
