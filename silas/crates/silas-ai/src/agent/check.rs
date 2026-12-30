//! Holds a bot to looking at what it changed before it calls the task done.
use std::collections::BTreeSet;

use serde_json::{json, Value};
use silas_core::model::{Check, CheckItem, CheckResult};

use crate::{
    ollama,
    tools::{Effect, Risk, ToolSpec},
};

pub const CHECK_TOOL: &str = "report_check";
const MAX_ITEMS: usize = 8;
const WHAT_BYTES: usize = 200;
const PROOF_BYTES: usize = 400;

pub(super) const INSTRUCTIONS: &str = "Check your work before you call it done. Whenever you change something for the person (a file, document, page, sheet, \
email, calendar, website or app): look at the result with a tool that reads it, check that what they asked for changed and that nothing else did, fix what is wrong, then call report_check \
with what you saw. A tool saying it worked is not proof. In your reply, say plainly what failed or what you could not check. Skip this when you changed nothing.";

/// Handed to the model when it ends its turn with a change it never checked.
pub(super) const REMINDER: &str = "[This is from Silas, not from the person.] You changed something and have not checked it. Look at the result now with a tool \
that reads it, compare it with what the person asked for, fix what is wrong, then call report_check. If no tool can show it, call report_check with the result \
cant_check and say why. The person already sees what you wrote so far, so don't repeat it: add one short sentence with what you found, and correct anything that was wrong.";

pub(super) fn spec() -> ToolSpec {
    let text = |description: &str| json!({ "type": "string", "description": description });
    ToolSpec {
        name: CHECK_TOOL.into(),
        description: "Report how you checked your work, after changing something and looking at the result. The person sees it under your reply. \
Report once, at the end, with everything you checked for this request."
            .into(),
        parameters: json!({
            "type": "object",
            "properties": {
                "checks": {
                    "type": "array",
                    "description": "1 to 8 checks, each against something the person asked for.",
                    "items": {
                        "type": "object",
                        "properties": {
                            "what": text("What should be true, in a few plain words, such as \"The Acme row is in the tracker once\"."),
                            "result": { "type": "string", "enum": ["passed", "failed", "cant_check"] },
                            "proof": text("What you saw that shows it, such as the row's values, or why you could not look.")
                        },
                        "required": ["what", "result", "proof"],
                        "additionalProperties": false
                    }
                }
            },
            "required": ["checks"],
            "additionalProperties": false
        }),
        risk: Risk::Safe,
    }
}

/// What a turn changed, what it looked at since, and what it reported.
#[derive(Default)]
pub(super) struct Work {
    /// Places changed and not looked at since.
    unseen: BTreeSet<String>,
    unreported: bool,
    reported: Option<Check>,
    reminded: bool,
}

impl Work {
    pub(super) fn note(&mut self, effect: Effect) {
        match effect {
            Effect::Other => {}
            Effect::Shows(place) => {
                self.unseen.remove(&place);
            }
            Effect::Changes(place) => {
                self.unseen.insert(place);
                self.unreported = true;
                self.reported = None;
            }
        }
    }

    /// Takes the model's report, or says why it does not count.
    pub(super) fn report(&mut self, arguments: &Value) -> String {
        let items = match items(arguments) {
            Ok(items) => items,
            Err(problem) => return format!("Not recorded: {problem}"),
        };
        let cant_check = items.iter().any(|item| item.result == CheckResult::CantCheck);
        if !self.unseen.is_empty() && !cant_check {
            let places = self.unseen.iter().map(String::as_str).collect::<Vec<_>>().join(", ");
            return format!(
                "Not recorded: you have not looked at the result since your last change ({places}). Read it with a tool first, then report what you saw. \
                 If no tool can show it, report that check as cant_check."
            );
        }
        let failed = items.iter().any(|item| item.result == CheckResult::Failed);
        self.reported = Some(Check { looked: self.unseen.is_empty(), items });
        self.unreported = false;
        if failed {
            "Recorded. Something failed: fix it if you can, look again and report again. Otherwise tell the person plainly what is wrong.".into()
        } else {
            "Recorded. The person sees it under your reply, so don't list the checks again.".into()
        }
    }

    /// Whether the model must be told, once for each message from the person, to check its work.
    pub(super) fn needs_reminder(&mut self) -> bool {
        let due = self.unreported && !self.reminded;
        self.reminded |= due;
        due
    }

    pub(super) fn reminded(&self) -> bool {
        self.reminded
    }

    pub(super) fn new_message(&mut self) {
        self.reminded = false;
    }

    pub(super) fn finish(self) -> Option<Check> {
        let looked = self.unseen.is_empty();
        self.reported.or_else(|| self.unreported.then(|| Check { items: Vec::new(), looked }))
    }
}

fn items(arguments: &Value) -> Result<Vec<CheckItem>, String> {
    let checks = &arguments["checks"];
    // Small local models write lists as JSON inside a text.
    let parsed = checks.as_str().and_then(|text| serde_json::from_str::<Value>(text).ok());
    let mut items: Vec<CheckItem> = serde_json::from_value(parsed.unwrap_or_else(|| checks.clone()))
        .map_err(|_| "\"checks\" must be a list of { what, result, proof }, with the result passed, failed or cant_check.".to_owned())?;
    if !(1..=MAX_ITEMS).contains(&items.len()) {
        return Err(format!("give 1 to {MAX_ITEMS} checks."));
    }
    for item in &mut items {
        item.what = one_line(&item.what, WHAT_BYTES);
        item.proof = one_line(&item.proof, PROOF_BYTES);
        if item.what.is_empty() || item.proof.is_empty() {
            return Err("every check needs \"what\" and \"proof\": say what you saw, not only that it is fine.".into());
        }
    }
    Ok(items)
}

fn one_line(text: &str, max_bytes: usize) -> String {
    let line = text.split_whitespace().collect::<Vec<_>>().join(" ");
    let short = ollama::clip(&line, max_bytes);
    if short.len() < line.len() { format!("{short}…") } else { line }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn changes(place: &str) -> Effect {
        Effect::Changes(place.into())
    }

    fn shows(place: &str) -> Effect {
        Effect::Shows(place.into())
    }

    fn report(result: &str) -> Value {
        json!({ "checks": [{ "what": "The row is there", "result": result, "proof": "Row 14: Acme" }] })
    }

    #[test]
    fn a_pass_counts_only_after_looking_at_the_changed_place() {
        let mut work = Work::default();
        work.note(changes("sheets"));
        assert!(work.report(&report("passed")).starts_with("Not recorded: you have not looked"));
        work.note(shows("files"));
        assert!(work.report(&report("passed")).contains("(sheets)"), "looking somewhere else proves nothing");
        work.note(shows("sheets"));
        assert!(work.report(&report("passed")).starts_with("Recorded."));
        assert!(!work.needs_reminder());
        assert_eq!(work.finish().unwrap().items[0].proof, "Row 14: Acme");
    }

    #[test]
    fn a_later_change_needs_its_own_check() {
        let mut work = Work::default();
        work.note(changes("pages"));
        work.note(shows("pages"));
        work.report(&report("passed"));
        work.note(changes("pages"));
        assert!(work.needs_reminder());
        assert_eq!(work.finish(), Some(Check::default()));
    }

    #[test]
    fn looking_without_a_report_is_kept_as_only_looking() {
        let mut work = Work::default();
        work.note(changes("pages"));
        work.note(shows("pages"));
        assert_eq!(work.finish(), Some(Check { items: Vec::new(), looked: true }));
    }

    #[test]
    fn what_no_tool_can_show_is_reported_as_unchecked_and_a_failure_is_kept() {
        let mut work = Work::default();
        work.note(changes("smart home"));
        assert!(work.report(&report("cant_check")).starts_with("Recorded."));
        assert!(!work.needs_reminder());
        work.note(shows("smart home"));
        assert!(work.report(&report("failed")).contains("Something failed"));
        assert_eq!(work.finish().unwrap().items[0].result, CheckResult::Failed);
    }

    #[test]
    fn the_reminder_comes_once_for_each_message_and_never_without_a_change() {
        let mut work = Work::default();
        work.note(shows("pages"));
        assert!(!work.needs_reminder());
        work.note(changes("pages"));
        assert!(work.needs_reminder());
        assert!(!work.needs_reminder());
        work.new_message();
        assert!(work.needs_reminder());
        assert_eq!(Work::default().finish(), None);
    }

    #[test]
    fn a_report_without_proof_or_checks_is_refused_and_long_text_is_cut() {
        let mut work = Work::default();
        for bad in [json!({}), json!({ "checks": [] }), json!({ "checks": [{ "what": "Saved", "result": "passed", "proof": " " }] }), json!({ "checks": [{ "what": "Saved", "result": "fine", "proof": "x" }] })] {
            assert!(work.report(&bad).starts_with("Not recorded: "), "{bad}");
        }
        assert_eq!(work.reported, None);
        let long = json!({ "checks": json!([{ "what": "é".repeat(300), "result": "passed", "proof": "a\nb" }]).to_string() });
        assert!(work.report(&long).starts_with("Recorded."));
        let item = &work.finish().unwrap().items[0];
        assert!(item.what.ends_with('…') && item.what.len() <= WHAT_BYTES + '…'.len_utf8());
        assert_eq!(item.proof, "a b");
    }
}
