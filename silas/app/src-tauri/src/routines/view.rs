use anyhow::{ensure, Result};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use silas_core::model::{Autonomy, Bot, Routine};
use silas_core::routines::{RoutineRun, RunStatus, Schedule};

use crate::state::AppState;

const NAME_LIMIT: usize = 80;
const PROMPT_LIMIT: usize = 8000;
pub const PREVIEW_RUNS: usize = 3;

/// `RoutineView` in `src/lib/types.ts`.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RoutineDetail {
    pub id: String,
    pub name: String,
    pub prompt: String,
    pub bot_id: Option<String>,
    pub chat_id: Option<String>,
    pub enabled: bool,
    pub schedule: Option<Schedule>,
    pub schedule_text: String,
    pub next_run_at: Option<i64>,
    pub last_run_at: Option<i64>,
    pub last_status: Option<RunStatus>,
    pub consecutive_failures: u32,
    pub paused_reason: Option<String>,
    pub running: bool,
    pub autonomy_override: Option<Autonomy>,
}

pub fn schedule_of(routine: &Routine) -> Option<Schedule> {
    routine.schedule_v2.clone().or_else(|| Schedule::from_legacy(&routine.schedule))
}

pub fn detail(state: &AppState, routine: &Routine) -> RoutineDetail {
    let last_status = state.store.runs_list(&routine.id, 1).ok().and_then(|runs| runs.first().map(|run| run.status));
    detail_with(routine, last_status, state.routines.is_running(&routine.id))
}

pub fn detail_with(routine: &Routine, last_status: Option<RunStatus>, running: bool) -> RoutineDetail {
    let schedule = schedule_of(routine);
    RoutineDetail {
        id: routine.id.clone(),
        name: routine.name.clone(),
        prompt: routine.prompt.clone(),
        bot_id: routine.bot_id.clone(),
        chat_id: routine.chat_id.clone(),
        enabled: routine.enabled,
        schedule_text: schedule.as_ref().map_or_else(|| "No schedule".to_owned(), Schedule::describe),
        schedule,
        next_run_at: routine.next_run_at,
        last_run_at: routine.last_run_at,
        last_status,
        consecutive_failures: routine.consecutive_failures,
        paused_reason: routine.paused_reason.clone(),
        running,
        autonomy_override: routine.autonomy_override,
    }
}

/// `RoutineRun` in `src/lib/types.ts`.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunView {
    pub id: String,
    pub routine_id: String,
    pub started_at: i64,
    pub finished_at: Option<i64>,
    pub status: RunStatus,
    pub summary: String,
    pub chat_id: Option<String>,
    pub chat_message_id: Option<String>,
}

pub fn run_view(run: &RoutineRun, chat_id: Option<&str>) -> RunView {
    RunView {
        id: run.id.clone(),
        routine_id: run.routine_id.clone(),
        started_at: run.started_at,
        finished_at: run.finished_at,
        status: run.status,
        summary: run.summary.clone(),
        chat_id: chat_id.map(str::to_owned),
        chat_message_id: run.chat_message_id.clone(),
    }
}

/// `SchedulePreview` in `src/lib/types.ts`.
#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewView {
    pub schedule: Option<Schedule>,
    pub summary: String,
    pub next: Vec<i64>,
    pub error: Option<String>,
}

/// Reads plain words, or checks a structured schedule, and lists its next runs after `now`.
pub fn preview(text: Option<&str>, schedule: Option<Schedule>, now: DateTime<Utc>) -> PreviewView {
    let parsed = match (text.map(str::trim).filter(|t| !t.is_empty()), schedule) {
        (Some(text), _) => Schedule::parse_natural_at(text, now, None),
        (None, Some(schedule)) => schedule.validate().map(|()| schedule),
        (None, None) => return PreviewView { error: Some("Say when the routine should run.".into()), ..PreviewView::default() },
    };
    match parsed {
        Ok(schedule) => PreviewView {
            summary: schedule.describe(),
            next: schedule.next_runs(now, PREVIEW_RUNS).iter().map(DateTime::timestamp_millis).collect(),
            schedule: Some(schedule),
            error: None,
        },
        Err(error) => PreviewView { error: Some(sentence(&error.0)), ..PreviewView::default() },
    }
}

fn sentence(text: &str) -> String {
    let text = text.trim();
    if text.ends_with(['.', '!', '?']) { text.to_owned() } else { format!("{text}.") }
}

/// `RoutineDraft` in `src/lib/types.ts`.
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoutineDraft {
    #[serde(default)]
    pub id: String,
    pub name: String,
    pub prompt: String,
    pub bot_id: String,
    pub schedule: Schedule,
    pub enabled: bool,
    #[serde(default)]
    pub autonomy_override: Option<Autonomy>,
}

/// The routine the draft describes, merged into `existing` when it edits one.
pub fn routine_from_draft(draft: RoutineDraft, existing: Option<&Routine>, bots: &[Bot], now_ms: i64) -> Result<Routine> {
    let name = draft.name.trim();
    let prompt = draft.prompt.trim();
    ensure!(!name.is_empty(), "Give the routine a name.");
    ensure!(name.chars().count() <= NAME_LIMIT, "Keep the name under {NAME_LIMIT} characters.");
    ensure!(!prompt.is_empty(), "Say what the routine should do each time.");
    ensure!(prompt.chars().count() <= PROMPT_LIMIT, "Keep the instructions under {PROMPT_LIMIT} characters.");
    ensure!(bots.iter().any(|b| b.id == draft.bot_id), "Choose a bot for the routine.");
    ensure!(draft.id.is_empty() || existing.is_some(), "This routine no longer exists.");
    draft.schedule.validate().map_err(|error| anyhow::anyhow!(sentence(&error.0)))?;
    if draft.enabled {
        ensure!(draft.schedule.next_after_ms(now_ms).is_some(), "That time has already passed. Choose a later one or save it paused.");
    }
    let mut routine = existing.cloned().unwrap_or_else(|| Routine { created_here: true, ..Routine::default() });
    let moved_bot = routine.bot_id.as_deref() != Some(draft.bot_id.as_str());
    routine.name = name.to_owned();
    routine.prompt = prompt.to_owned();
    routine.bot_id = Some(draft.bot_id);
    routine.enabled = draft.enabled;
    routine.was_enabled = routine.was_enabled || draft.enabled;
    routine.schedule = serde_json::to_value(&draft.schedule)?;
    routine.schedule_v2 = Some(draft.schedule);
    routine.autonomy_override = draft.autonomy_override;
    if moved_bot {
        routine.chat_id = None;
    }
    Ok(routine)
}

#[cfg(test)]
mod tests {
    use chrono::TimeZone;
    use silas_core::routines::{ClockTime, Day};

    use super::*;

    fn bots() -> Vec<Bot> {
        vec![Bot { id: "nova".into(), name: "Nova".into(), ..Bot::default() }]
    }

    fn daily(timezone: &str) -> Schedule {
        Schedule::Daily { times: vec![ClockTime::new(8, 0).unwrap()], days: Day::WEEKDAYS.to_vec(), timezone: timezone.into() }
    }

    fn draft() -> RoutineDraft {
        RoutineDraft {
            id: String::new(),
            name: "  Morning brief ".into(),
            prompt: "Brief me.".into(),
            bot_id: "nova".into(),
            schedule: daily("UTC"),
            enabled: true,
            autonomy_override: None,
        }
    }

    fn monday_7am() -> DateTime<Utc> {
        Utc.with_ymd_and_hms(2026, 12, 14, 7, 0, 0).unwrap()
    }

    #[test]
    fn a_valid_draft_becomes_a_routine_with_its_real_schedule() {
        let routine = routine_from_draft(draft(), None, &bots(), 0).unwrap();
        assert_eq!(routine.name, "Morning brief");
        assert_eq!(routine.bot_id.as_deref(), Some("nova"));
        assert!(routine.enabled && routine.was_enabled && routine.created_here);
        assert_eq!(routine.schedule_v2, Some(daily("UTC")));
        assert_eq!(Schedule::from_legacy(&routine.schedule), Some(daily("UTC")));
    }

    #[test]
    fn drafts_with_missing_or_wrong_fields_are_refused_with_a_reason() {
        let refused = |change: fn(&mut RoutineDraft)| {
            let mut draft = draft();
            change(&mut draft);
            routine_from_draft(draft, None, &bots(), 5_000).unwrap_err().to_string()
        };
        assert!(refused(|d| d.name = "   ".into()).contains("name"));
        assert!(refused(|d| d.name = "x".repeat(NAME_LIMIT + 1)).contains("under"));
        assert!(refused(|d| d.prompt.clear()).contains("should do"));
        assert!(refused(|d| d.bot_id = "gone".into()).contains("bot"));
        assert!(refused(|d| d.id = "unknown".into()).contains("no longer exists"));
        assert!(refused(|d| d.schedule = Schedule::Interval { every_minutes: 1, window: None, anchor_at: None, timezone: String::new() }).contains("5 minutes"));
        assert!(refused(|d| d.schedule = daily("Mars/Olympus")).ends_with('.'));
        assert!(refused(|d| d.schedule = Schedule::Once { at: 1_000, timezone: "UTC".into() }).contains("already passed"));
    }

    #[test]
    fn a_past_one_off_time_can_still_be_saved_paused() {
        let mut paused = draft();
        paused.enabled = false;
        paused.schedule = Schedule::Once { at: 1_000, timezone: "UTC".into() };
        assert!(!routine_from_draft(paused, None, &bots(), 5_000).unwrap().enabled);
    }

    #[test]
    fn editing_keeps_run_state_and_moving_to_another_bot_forgets_the_old_chat() {
        let mut bots = bots();
        bots.push(Bot { id: "quill".into(), ..Bot::default() });
        let existing = Routine { id: "r".into(), chat_id: Some("chat".into()), last_run_at: Some(9), ..routine_from_draft(draft(), None, &bots, 0).unwrap() };
        let mut edit = draft();
        edit.id = "r".into();
        let kept = routine_from_draft(edit.clone(), Some(&existing), &bots, 0).unwrap();
        assert_eq!((kept.chat_id.as_deref(), kept.last_run_at), (Some("chat"), Some(9)));
        edit.bot_id = "quill".into();
        assert_eq!(routine_from_draft(edit, Some(&existing), &bots, 0).unwrap().chat_id, None);
    }

    #[test]
    fn previews_read_words_or_check_a_schedule_and_list_three_runs() {
        let from_words = preview(Some("every weekday at 8"), None, monday_7am());
        assert_eq!(from_words.error, None);
        assert_eq!(from_words.next.len(), PREVIEW_RUNS);
        assert!(from_words.next.windows(2).all(|pair| pair[0] < pair[1]));
        assert!(from_words.next[0] > monday_7am().timestamp_millis());

        let checked = preview(None, Some(daily("UTC")), monday_7am());
        assert_eq!(checked.next[0], Utc.with_ymd_and_hms(2026, 12, 14, 8, 0, 0).unwrap().timestamp_millis());
        assert_eq!(checked.summary, daily("UTC").describe());

        let unreadable = preview(Some("whenever the moon is full"), None, monday_7am());
        assert!(unreadable.error.is_some() && unreadable.schedule.is_none() && unreadable.next.is_empty());
        assert!(preview(Some("  "), None, monday_7am()).error.is_some());
    }
}
