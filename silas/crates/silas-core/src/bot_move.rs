use serde_json::Value;
use uuid::Uuid;

use crate::memory::MemoryNote;
use crate::migration::{detect_apps, redact_secrets, Preview, SourceKind};
use crate::model::{Bot, BotConnection, Chat, Routine};
use crate::routines::Schedule;
use crate::skills::{sanitize_slug, Skill};

pub const EXPORT_FORMAT: &str = "silas-bot-export";
const DUSK_GROK_FORMAT: &str = "grok-bot-export";
const MAX_BOTS: usize = 20;
const MAX_NOTES: usize = 40;
const MAX_SKILLS: usize = 30;
const MAX_ROUTINES: usize = 50;
const MAX_NAME_CHARS: usize = 60;
const MAX_NOTE_CHARS: usize = 600;

/// The prompt the person sends to a bot in another app (ChatGPT, Claude, Grok, Gemini, Dusk Bot)
/// so that it writes its own setup in a shape Silas reads.
pub const MOVE_PROMPT: &str = r#"I'm moving you to another assistant app called Silas and need a complete, machine-readable copy of your setup. Do not change, pause or delete anything.

Write one JSON document with exactly this shape. Put the whole document in a single ```json code block. If you can attach files, also attach it as silas-bot-export-<your name>.json.

{
  "format": "silas-bot-export",
  "version": 1,
  "user_name": "my first name, or empty",
  "bots": [
    {
      "name": "your name",
      "title": "your label or job title, or empty",
      "instructions": "your full role, job description and lasting rules, verbatim where you can",
      "memories": ["each thing you remember about the work and how to do it, one string per note"],
      "skills": [
        {"name": "skill name", "description": "when to use it",
         "instructions": "the COMPLETE skill text, every step, rule and output format, verbatim"}
      ],
      "routines": [
        {"name": "routine name",
         "instruction": "the COMPLETE instruction the routine runs, verbatim",
         "schedule_cron": "5-field cron expression, e.g. 0 8 * * 1-5 (empty when not on a schedule)",
         "schedule_text": "when it runs, in words",
         "timezone": "IANA time zone, e.g. Asia/Kolkata"}
      ]
    }
  ]
}

Rules: include EVERY skill and routine you have, with full text, not summaries. Leave out personal information about me: of everything you know about me, include only my first name in "user_name". No age, address, contacts, health, money, family or other details about me, in any field. Never include passwords, API keys, tokens, cookies or card numbers. If you cannot read something, leave it out and tell me in your reply; never guess. Output valid JSON only (no comments)."#;

/// Whether the text looks like an answer to `MOVE_PROMPT` (or Dusk Bot's own Grok export).
pub fn looks_like_export(text: &str) -> bool {
    text.contains(EXPORT_FORMAT) || text.contains(DUSK_GROK_FORMAT)
}

#[derive(Default)]
struct MovedBot {
    name: String,
    title: String,
    instructions: String,
    memories: Vec<String>,
    skills: Vec<(String, String, String)>,
    routines: Vec<MovedRoutine>,
}

struct MovedRoutine {
    name: String,
    instruction: String,
    cron: String,
    when: String,
    timezone: String,
}

/// Reads an export into a preview: one bot and chat per exported bot, with its memory notes,
/// skills and routines (paused). Personal details are dropped; only the person's first name is
/// kept, in `user_name`.
pub fn read(raw: &str, connection: &BotConnection) -> anyhow::Result<Preview> {
    let raw = raw.trim();
    anyhow::ensure!(!raw.is_empty(), "Paste what the other bot wrote, or choose its file, first.");
    let (clean, redacted) = redact_secrets(raw);
    let documents = documents(&clean);
    anyhow::ensure!(
        !documents.is_empty(),
        "This isn't a bot export. Send the prompt to the other bot again and paste its whole answer, code block included."
    );
    let mut bots: Vec<MovedBot> = Vec::new();
    let mut user_name = None;
    let mut personal = 0;
    for document in &documents {
        user_name = user_name.or_else(|| first_name(document));
        for value in document.get("bots").and_then(Value::as_array).into_iter().flatten() {
            let (bot, left_out) = moved_bot(value);
            personal += left_out;
            let Some(bot) = bot else { continue };
            match bots.iter().position(|b| b.name.eq_ignore_ascii_case(&bot.name)) {
                Some(index) => merge(&mut bots[index], bot),
                None if bots.len() < MAX_BOTS => bots.push(bot),
                None => {}
            }
        }
    }
    anyhow::ensure!(!bots.is_empty(), "The export has no bot with a name and instructions.");
    let mut preview = Preview {
        source: SourceKind::BotMove,
        redacted_secrets: redacted,
        user_name: user_name.clone(),
        ..Preview::default()
    };
    for bot in bots {
        add_bot(&mut preview, bot, connection, user_name.as_deref(), &mut personal);
    }
    if personal > 0 {
        preview.warnings.push(format!(
            "Left out {personal} personal detail{} about you. Only your first name comes along.",
            if personal == 1 { "" } else { "s" }
        ));
    }
    let mentioned: String = preview.bots.iter().map(|b| b.instructions.as_str()).collect::<Vec<_>>().join("\n");
    preview.detected_apps = detect_apps(&mentioned).into_iter().map(str::to_owned).collect();
    Ok(preview)
}

fn documents(text: &str) -> Vec<Value> {
    let mut found = Vec::new();
    let mut candidates: Vec<&str> = fenced_blocks(text);
    candidates.push(text);
    if let (Some(start), Some(end)) = (text.find('{'), text.rfind('}')) {
        if start < end {
            candidates.push(&text[start..=end]);
        }
    }
    for candidate in candidates {
        let Ok(value) = serde_json::from_str::<Value>(candidate.trim()) else { continue };
        let is_export = value.get("bots").is_some_and(Value::is_array)
            && value
                .get("format")
                .and_then(Value::as_str)
                .is_none_or(|format| format == EXPORT_FORMAT || format == DUSK_GROK_FORMAT);
        if is_export && !found.contains(&value) {
            found.push(value);
        }
    }
    if found.len() > 1 {
        found.retain(|value| !value.is_null());
    }
    found
}

fn fenced_blocks(text: &str) -> Vec<&str> {
    let mut blocks = Vec::new();
    let mut rest = text;
    while let Some(open) = rest.find("```") {
        let after = &rest[open + 3..];
        let body_start = after.find('\n').map_or(after.len(), |n| n + 1);
        let body = &after[body_start..];
        let Some(close) = body.find("```") else { break };
        blocks.push(&body[..close]);
        rest = &body[close + 3..];
    }
    blocks
}

fn string(value: &Value, keys: &[&str]) -> String {
    keys.iter()
        .find_map(|key| value.get(*key).and_then(Value::as_str))
        .unwrap_or("")
        .trim()
        .to_owned()
}

fn strings(value: &Value, key: &str) -> Vec<String> {
    value
        .get(key)
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .map(|s| s.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|s| !s.is_empty())
        .collect()
}

fn first_name(document: &Value) -> Option<String> {
    let direct = string(document, &["user_name", "userName"]);
    if let Some(name) = clean_name(&direct) {
        return Some(name);
    }
    let facts = document
        .get("bots")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .flat_map(|bot| strings(bot, "user_facts"));
    facts.into_iter().find_map(|fact| name_in_fact(&fact))
}

fn name_in_fact(fact: &str) -> Option<String> {
    let lower = fact.to_lowercase();
    for lead in ["name:", "name is", "named", "called"] {
        if let Some(at) = lower.find(lead) {
            let rest = &fact[at + lead.len()..];
            return clean_name(rest.split_whitespace().next().unwrap_or(""));
        }
    }
    None
}

fn clean_name(text: &str) -> Option<String> {
    let name: String = text
        .trim()
        .trim_matches(|c: char| !c.is_alphanumeric())
        .split_whitespace()
        .next()
        .unwrap_or("")
        .chars()
        .filter(|c| c.is_alphabetic() || *c == '-' || *c == '\'')
        .take(40)
        .collect();
    (name.chars().count() >= 2).then_some(name)
}

/// The bot, if it has a name and instructions, and how many personal lines were left out.
fn moved_bot(value: &Value) -> (Option<MovedBot>, usize) {
    let name = clip(&string(value, &["name"]), MAX_NAME_CHARS);
    let instructions = string(value, &["instructions", "system_prompt", "prompt"]);
    let left_out = strings(value, "user_facts").len();
    if name.is_empty() || instructions.is_empty() {
        return (None, left_out);
    }
    let skills = value
        .get("skills")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|skill| {
            let name = clip(&string(skill, &["name"]), MAX_NAME_CHARS);
            let body = string(skill, &["instructions", "body", "text"]);
            (!name.is_empty() && !body.is_empty()).then(|| (name, string(skill, &["description"]), body))
        })
        .collect();
    let routines = value
        .get("routines")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|routine| {
            let instruction = string(routine, &["instruction", "prompt"]);
            let name = clip(&string(routine, &["name"]), MAX_NAME_CHARS);
            (!instruction.is_empty()).then(|| MovedRoutine {
                name: if name.is_empty() { "Moved routine".to_owned() } else { name },
                instruction,
                cron: string(routine, &["schedule_cron", "cron"]),
                when: string(routine, &["schedule_text", "schedule"]),
                timezone: string(routine, &["timezone", "time_zone"]),
            })
        })
        .collect();
    let bot = MovedBot {
        name,
        title: clip(&string(value, &["title"]), MAX_NAME_CHARS),
        instructions,
        memories: strings(value, "memories"),
        skills,
        routines,
    };
    (Some(bot), left_out)
}

fn merge(into: &mut MovedBot, bot: MovedBot) {
    if into.title.is_empty() {
        into.title = bot.title;
    }
    if bot.instructions.len() > into.instructions.len() {
        into.instructions = bot.instructions;
    }
    for memory in bot.memories {
        if !into.memories.contains(&memory) {
            into.memories.push(memory);
        }
    }
    for skill in bot.skills {
        if !into.skills.iter().any(|s| s.0.eq_ignore_ascii_case(&skill.0)) {
            into.skills.push(skill);
        }
    }
    for routine in bot.routines {
        if !into.routines.iter().any(|r| r.name == routine.name && r.instruction == routine.instruction) {
            into.routines.push(routine);
        }
    }
}

/// Whether a memory line is about the person rather than the work, so it stays behind.
fn about_the_person(line: &str, user_name: Option<&str>) -> bool {
    let lower = line.to_lowercase();
    let leads = [
        "user ", "user's", "the user", "my ", "i ", "i'm", "i am", "i've", "he ", "she ", "his ", "her ",
        "they live", "lives in", "born", "age ", "aged ",
    ];
    if leads.iter().any(|lead| lower.starts_with(lead)) {
        return true;
    }
    let personal = [
        "home address", "phone number", "email address", "birthday", "date of birth", "years old", "salary",
        "girlfriend", "boyfriend", "wife", "husband", "religion", "diagnos", "medical", "lives in",
    ];
    if personal.iter().any(|word| lower.contains(word)) {
        return true;
    }
    user_name.is_some_and(|name| {
        let name = name.to_lowercase();
        lower
            .split(|c: char| !c.is_alphanumeric())
            .any(|word| word == name)
    })
}

fn add_bot(preview: &mut Preview, bot: MovedBot, connection: &BotConnection, user_name: Option<&str>, personal: &mut usize) {
    let bot_id = format!("mig-bot-{}", Uuid::new_v4());
    let chat = Chat {
        id: format!("mig-chat-{}", Uuid::new_v4()),
        title: format!("Chat with {}", bot.name),
        bot_id: Some(bot_id.clone()),
        ..Chat::default()
    };
    let mut notes = 0;
    for memory in bot.memories {
        if about_the_person(&memory, user_name) {
            *personal += 1;
            continue;
        }
        if notes == MAX_NOTES {
            continue;
        }
        let body = clip(&memory, MAX_NOTE_CHARS);
        preview.notes.push(MemoryNote {
            bot_id: bot_id.clone(),
            title: note_title(&body),
            body,
            ..MemoryNote::default()
        });
        notes += 1;
    }
    let mut slugs: Vec<String> = Vec::new();
    for (name, description, body) in bot.skills.into_iter().take(MAX_SKILLS) {
        let slug = sanitize_slug(&name);
        if slug.is_empty() || slugs.contains(&slug) {
            continue;
        }
        slugs.push(slug.clone());
        preview.skills.push((bot_id.clone(), Skill { slug, name, description, body }));
    }
    for routine in bot.routines.into_iter().take(MAX_ROUTINES) {
        let schedule = schedule(&routine);
        preview.routines.push(Routine {
            id: format!("mig-routine-{}", Uuid::new_v4()),
            name: routine.name,
            prompt: routine.instruction,
            bot_id: Some(bot_id.clone()),
            schedule: Value::String(routine.when),
            was_enabled: true,
            enabled: false,
            schedule_v2: schedule,
            paused_reason: Some("Moved in from another app. Check it, then turn it on.".to_owned()),
            ..Routine::default()
        });
    }
    preview.bots.push(Bot {
        id: bot_id,
        name: bot.name,
        title: bot.title,
        instructions: bot.instructions,
        primary_thread: chat.id.clone(),
        connection: connection.clone(),
        ..Bot::default()
    });
    preview.chats.push(chat);
}

fn schedule(routine: &MovedRoutine) -> Option<Schedule> {
    let cron = (!routine.cron.is_empty()).then(|| {
        serde_json::json!({"type": "cron", "expression": routine.cron, "timeZone": routine.timezone})
    });
    cron.and_then(|value| Schedule::from_legacy(&value))
        .or_else(|| (!routine.when.is_empty()).then(|| Schedule::from_legacy(&Value::String(routine.when.clone()))).flatten())
}

fn note_title(body: &str) -> String {
    let mut title = String::new();
    for word in body.split_whitespace() {
        if title.chars().count() + word.chars().count() > 48 {
            break;
        }
        if !title.is_empty() {
            title.push(' ');
        }
        title.push_str(word);
    }
    if title.is_empty() {
        body.chars().take(48).collect()
    } else {
        title.trim_end_matches(['.', ',', ':', ';']).to_owned()
    }
}

fn clip(text: &str, max: usize) -> String {
    text.trim().chars().filter(|c| !c.is_control() || *c == '\n').take(max).collect::<String>().trim().to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::migration::{apply_preview, undo_migration};
    use crate::model::Workspace;

    const ANSWER: &str = r#"Here is my export:

```json
{
  "format": "silas-bot-export",
  "version": 1,
  "user_name": "Hrithik",
  "bots": [{
    "name": "Jobby",
    "title": "Job hunt partner",
    "instructions": "You are Jobby. Track job applications. Key sk-1234567890abcdefghij",
    "memories": ["Applications go in the tracker sheet, newest first", "Hrithik lives in Pune", "The user is 24 years old", "Follow up after 7 days"],
    "user_facts": ["Hrithik likes cricket"],
    "skills": [{"name": "Cover letter", "description": "When writing a cover letter", "instructions": "Three short paragraphs."}],
    "routines": [{"name": "Morning check", "instruction": "List replies from recruiters.", "schedule_cron": "0 8 * * 1-5", "timezone": "Asia/Kolkata"}]
  }]
}
```
Let me know if anything is missing."#;

    #[test]
    fn reads_a_bot_with_its_notes_skills_and_paused_routines_and_drops_personal_details() {
        assert!(looks_like_export(ANSWER));
        let preview = read(ANSWER, &BotConnection::default()).unwrap();
        assert_eq!(preview.source.label(), "Bot from another app");
        assert_eq!(preview.user_name.as_deref(), Some("Hrithik"));
        let bot = &preview.bots[0];
        assert_eq!((bot.name.as_str(), bot.title.as_str()), ("Jobby", "Job hunt partner"));
        assert!(!bot.instructions.contains("sk-1234567890"));
        assert_eq!(preview.redacted_secrets, 1);
        let notes: Vec<&str> = preview.notes.iter().map(|n| n.body.as_str()).collect();
        assert_eq!(notes, ["Applications go in the tracker sheet, newest first", "Follow up after 7 days"]);
        assert!(preview.notes.iter().all(|n| n.bot_id == bot.id && !n.title.is_empty()));
        assert_eq!(preview.skills[0].0, bot.id);
        assert_eq!(preview.skills[0].1.slug, "cover-letter");
        let routine = &preview.routines[0];
        assert!(!routine.enabled);
        assert!(routine.schedule_v2.is_some());
        assert_eq!(routine.bot_id.as_deref(), Some(bot.id.as_str()));
        assert_eq!(preview.chats[0].bot_id.as_deref(), Some(bot.id.as_str()));
        assert!(preview.warnings[0].starts_with("Left out 3 personal details"));
    }

    #[test]
    fn dusk_grok_exports_and_split_documents_are_read_together() {
        let first = r#"{"format":"grok-bot-export","version":1,"bots":[{"name":"Scout","instructions":"Find roles.","user_facts":["Name: Asha Rao","Lives in Leeds"],"memories":["Prefers remote roles in listings"]}]}"#;
        let second = r#"{"format":"grok-bot-export","version":1,"bots":[{"name":"scout","instructions":"Find roles.","skills":[{"name":"Search","instructions":"Search boards."}]}]}"#;
        let text = format!("```json\n{first}\n```\nand\n```json\n{second}\n```");
        let preview = read(&text, &BotConnection::default()).unwrap();
        assert_eq!(preview.bots.len(), 1);
        assert_eq!(preview.user_name.as_deref(), Some("Asha"));
        assert_eq!(preview.skills.len(), 1);
        assert_eq!(preview.notes.len(), 1);
    }

    #[test]
    fn other_text_is_refused() {
        assert!(read("  ", &BotConnection::default()).is_err());
        assert!(read("I can't share that.", &BotConnection::default()).is_err());
        assert!(read(r#"{"format":"other","bots":[{"name":"A","instructions":"B"}]}"#, &BotConnection::default()).is_err());
        assert!(read(r#"{"bots":[{"name":"","instructions":"B"}]}"#, &BotConnection::default()).is_err());
        assert!(!looks_like_export(MOVE_PROMPT.replace(EXPORT_FORMAT, "x").as_str()));
    }

    #[test]
    fn undo_removes_the_bot_its_chat_and_its_routines() {
        let preview = read(ANSWER, &BotConnection::default()).unwrap();
        let mut ws = Workspace::default();
        let record = apply_preview(&mut ws, &preview, true, true);
        assert_eq!((ws.bots.len(), ws.chats.len(), ws.routines.len()), (1, 1, 1));
        assert_eq!(undo_migration(&mut ws, &record.id), Some((1, 1)));
        assert!(ws.bots.is_empty() && ws.chats.is_empty() && ws.routines.is_empty());
    }

    #[test]
    fn names_are_read_from_facts_and_kept_short() {
        assert_eq!(name_in_fact("The user's name is Hrithik Jadhav."), Some("Hrithik".to_owned()));
        assert_eq!(name_in_fact("Likes tea"), None);
        assert_eq!(clean_name("  "), None);
        assert_eq!(note_title("Applications go in the tracker sheet, newest first, always and forever"), "Applications go in the tracker sheet, newest");
    }
}
