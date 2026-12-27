//! Check-ins: one bot looks at the person's day now and then and suggests what it could do.

use anyhow::{ensure, Result};
use chrono::{DateTime, Datelike, Duration, TimeZone, Timelike, Weekday};
use rusqlite::{params, OptionalExtension, Row};
use serde::{Deserialize, Serialize};

use crate::store::Store;

pub(crate) const UPGRADE_TO_V9: &str = "
CREATE TABLE check_ins (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    at INTEGER NOT NULL,
    ok INTEGER NOT NULL,
    note TEXT NOT NULL
);
CREATE TABLE suggestions (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    bot_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    status TEXT NOT NULL,
    body TEXT NOT NULL
);
";

const SETTINGS_KEY: &str = "check_ins";
const KEPT_CHECK_INS: i64 = 50;
const KEPT_SUGGESTIONS: i64 = 200;
pub const MOST_OPEN: usize = 6;

/// `CheckInSettings` in `src/lib/types.ts`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct CheckInSettings {
    pub enabled: bool,
    pub bot_id: Option<String>,
    /// Hours between check-ins; 24 means once a day.
    pub every_hours: u8,
    /// The first hour of the day it may look.
    pub from_hour: u8,
    /// The hour it stops for the day.
    pub to_hour: u8,
    pub weekdays_only: bool,
    /// The chat its suggestions arrive in, made when it first has one.
    pub chat_id: Option<String>,
}

impl Default for CheckInSettings {
    fn default() -> Self {
        Self { enabled: false, bot_id: None, every_hours: 4, from_hour: 8, to_hour: 20, weekdays_only: false, chat_id: None }
    }
}

impl CheckInSettings {
    pub fn validate(&self) -> Result<()> {
        ensure!(matches!(self.every_hours, 1..=24), "Choose how often to check in.");
        ensure!(self.from_hour < self.to_hour && self.to_hour <= 24, "The day has to end after it starts.");
        ensure!(!self.enabled || self.bot_id.is_some(), "Choose which bot checks in.");
        Ok(())
    }

    fn day_starts<Tz: TimeZone>(&self, day: &DateTime<Tz>) -> Option<DateTime<Tz>> {
        let time = day.date_naive().and_hms_opt(u32::from(self.from_hour), 0, 0)?;
        day.timezone().from_local_datetime(&time).earliest()
    }

    fn may_look_at<Tz: TimeZone>(&self, at: &DateTime<Tz>) -> bool {
        let hour = at.hour();
        let day_off = self.weekdays_only && matches!(at.weekday(), Weekday::Sat | Weekday::Sun);
        !day_off && hour >= u32::from(self.from_hour) && hour < u32::from(self.to_hour)
    }

    /// When the next check-in is due, which is now or earlier for one that was missed. None while it is off.
    pub fn next<Tz: TimeZone>(&self, last: Option<DateTime<Tz>>, now: DateTime<Tz>) -> Option<DateTime<Tz>> {
        if !self.enabled || self.validate().is_err() {
            return None;
        }
        let earliest = match last {
            None => now.clone(),
            Some(last) if self.every_hours >= 24 => self.day_starts(&(last + Duration::days(1)))?,
            Some(last) => last + Duration::hours(i64::from(self.every_hours)),
        };
        let from = if earliest > now { earliest } else { now };
        if self.may_look_at(&from) {
            return Some(from);
        }
        (0..=7).filter_map(|days| self.day_starts(&(from.clone() + Duration::days(days)))).find(|at| *at >= from && self.may_look_at(at))
    }
}

/// What the bot offers to do.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum Offer {
    /// `request` is sent to the bot as the person's message when they accept.
    Task { title: String, why: String, request: String },
    /// `schedule` is in plain words.
    Routine { title: String, why: String, prompt: String, schedule: String },
}

impl Offer {
    pub fn title(&self) -> &str {
        match self {
            Offer::Task { title, .. } | Offer::Routine { title, .. } => title,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SuggestionStatus {
    Open,
    Accepted,
    Dismissed,
}

impl SuggestionStatus {
    fn as_str(self) -> &'static str {
        match self {
            Self::Open => "open",
            Self::Accepted => "accepted",
            Self::Dismissed => "dismissed",
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Suggestion {
    pub id: i64,
    pub bot_id: String,
    pub at: i64,
    pub status: SuggestionStatus,
    #[serde(flatten)]
    pub offer: Offer,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CheckIn {
    pub at: i64,
    pub ok: bool,
    pub note: String,
}

const SUGGESTION: &str = "SELECT seq, bot_id, at, status, body FROM suggestions";

fn suggestion(row: &Row) -> rusqlite::Result<Suggestion> {
    let body: String = row.get(4)?;
    let offer = serde_json::from_str(&body).map_err(|error| rusqlite::Error::FromSqlConversionFailure(4, rusqlite::types::Type::Text, error.into()))?;
    let status = match row.get::<_, String>(3)?.as_str() {
        "open" => SuggestionStatus::Open,
        "accepted" => SuggestionStatus::Accepted,
        _ => SuggestionStatus::Dismissed,
    };
    Ok(Suggestion { id: row.get(0)?, bot_id: row.get(1)?, at: row.get(2)?, status, offer })
}

fn same_words(a: &str, b: &str) -> bool {
    let words = |text: &str| text.split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()).map(str::to_lowercase).collect::<Vec<_>>();
    words(a) == words(b)
}

impl Store {
    pub fn check_in_settings(&self) -> Result<CheckInSettings> {
        let saved: Option<String> = self.lock()?.query_row("SELECT value FROM settings WHERE key = ?1", [SETTINGS_KEY], |row| row.get(0)).optional()?;
        Ok(saved.and_then(|json| serde_json::from_str(&json).ok()).unwrap_or_default())
    }

    pub fn set_check_in_settings(&self, settings: &CheckInSettings) -> Result<()> {
        settings.validate()?;
        self.lock()?.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?1, ?2)", params![SETTINGS_KEY, serde_json::to_string(settings)?])?;
        Ok(())
    }

    pub fn check_in_add(&self, at: i64, ok: bool, note: &str) -> Result<()> {
        let connection = self.lock()?;
        connection.execute("INSERT INTO check_ins (at, ok, note) VALUES (?1, ?2, ?3)", params![at, ok, note])?;
        connection.execute("DELETE FROM check_ins WHERE seq <= (SELECT MAX(seq) FROM check_ins) - ?1", [KEPT_CHECK_INS])?;
        Ok(())
    }

    pub fn check_in_last(&self) -> Result<Option<CheckIn>> {
        let read = |row: &Row| Ok(CheckIn { at: row.get(0)?, ok: row.get(1)?, note: row.get(2)? });
        Ok(self.lock()?.query_row("SELECT at, ok, note FROM check_ins ORDER BY seq DESC LIMIT 1", [], read).optional()?)
    }

    /// The newest suggestions, whatever became of them, newest first.
    pub fn suggestions(&self, limit: usize) -> Result<Vec<Suggestion>> {
        let connection = self.lock()?;
        let mut statement = connection.prepare(&format!("{SUGGESTION} ORDER BY seq DESC LIMIT ?1"))?;
        let found = statement.query_map([limit as i64], suggestion)?.collect::<rusqlite::Result<_>>()?;
        Ok(found)
    }

    pub fn suggestion_get(&self, id: i64) -> Result<Option<Suggestion>> {
        Ok(self.lock()?.query_row(&format!("{SUGGESTION} WHERE seq = ?1"), [id], suggestion).optional()?)
    }

    /// Saves a suggestion unless one with the same title was already made. When too many are open, the oldest close.
    pub fn suggestion_add(&self, bot_id: &str, at: i64, offer: &Offer) -> Result<Option<Suggestion>> {
        let earlier = self.suggestions(KEPT_SUGGESTIONS as usize)?;
        if earlier.iter().any(|s| same_words(s.offer.title(), offer.title())) {
            return Ok(None);
        }
        let connection = self.lock()?;
        connection.execute(
            "INSERT INTO suggestions (bot_id, at, status, body) VALUES (?1, ?2, 'open', ?3)",
            params![bot_id, at, serde_json::to_string(offer)?],
        )?;
        let id = connection.last_insert_rowid();
        connection.execute(
            "UPDATE suggestions SET status = 'dismissed' WHERE status = 'open'
             AND seq NOT IN (SELECT seq FROM suggestions WHERE status = 'open' ORDER BY seq DESC LIMIT ?1)",
            [MOST_OPEN as i64],
        )?;
        connection.execute("DELETE FROM suggestions WHERE seq <= ?1 - ?2", [id, KEPT_SUGGESTIONS])?;
        Ok(Some(Suggestion { id, bot_id: bot_id.to_owned(), at, status: SuggestionStatus::Open, offer: offer.clone() }))
    }

    /// Closes an open suggestion; false when it was closed already.
    pub fn suggestion_close(&self, id: i64, status: SuggestionStatus) -> Result<bool> {
        Ok(self.lock()?.execute("UPDATE suggestions SET status = ?2 WHERE seq = ?1 AND status = 'open'", params![id, status.as_str()])? > 0)
    }
}

#[cfg(test)]
mod tests {
    use chrono::Utc;

    use super::*;

    fn at(day: u32, hour: u32, minute: u32) -> DateTime<Utc> {
        Utc.with_ymd_and_hms(2026, 12, day, hour, minute, 0).unwrap()
    }

    fn on() -> CheckInSettings {
        CheckInSettings { enabled: true, bot_id: Some("b".into()), ..CheckInSettings::default() }
    }

    fn store() -> (tempfile::TempDir, Store) {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::open(&dir.path().join("silas.db")).unwrap();
        (dir, store)
    }

    fn task(title: &str) -> Offer {
        Offer::Task { title: title.into(), why: "It is due.".into(), request: "Do it.".into() }
    }

    #[test]
    fn check_ins_keep_to_the_hours_the_person_chose() {
        let settings = on();
        assert_eq!(settings.next(None, at(23, 10, 5)), Some(at(23, 10, 5)), "the first one runs right away");
        assert_eq!(settings.next(None, at(23, 6, 0)), Some(at(23, 8, 0)));
        assert_eq!(settings.next(None, at(23, 20, 0)), Some(at(24, 8, 0)));
        assert_eq!(settings.next(Some(at(23, 10, 5)), at(23, 11, 0)), Some(at(23, 14, 5)));
        assert_eq!(settings.next(Some(at(23, 18, 0)), at(23, 19, 0)), Some(at(24, 8, 0)));
        assert_eq!(settings.next(Some(at(20, 9, 0)), at(23, 11, 0)), Some(at(23, 11, 0)), "a missed one runs once, now");
        assert_eq!(CheckInSettings { enabled: false, ..on() }.next(None, at(23, 10, 0)), None);
    }

    #[test]
    fn once_a_day_and_weekdays_only() {
        let daily = CheckInSettings { every_hours: 24, ..on() };
        assert_eq!(daily.next(Some(at(23, 15, 0)), at(23, 16, 0)), Some(at(24, 8, 0)));
        assert_eq!(daily.next(Some(at(22, 15, 0)), at(23, 9, 0)), Some(at(23, 9, 0)));
        let weekdays = CheckInSettings { weekdays_only: true, ..on() };
        assert_eq!(weekdays.next(Some(at(25, 19, 0)), at(25, 19, 30)), Some(at(28, 8, 0)), "Friday evening waits for Monday");
    }

    #[test]
    fn settings_are_checked_and_kept() {
        let (_dir, store) = store();
        assert_eq!(store.check_in_settings().unwrap(), CheckInSettings::default());
        assert!(store.set_check_in_settings(&CheckInSettings { bot_id: None, ..on() }).is_err());
        assert!(store.set_check_in_settings(&CheckInSettings { from_hour: 9, to_hour: 9, ..on() }).is_err());
        store.set_check_in_settings(&on()).unwrap();
        store.save(&store.load().unwrap()).unwrap();
        assert_eq!(store.check_in_settings().unwrap(), on());
    }

    #[test]
    fn a_suggestion_is_made_once_and_answered_once() {
        let (_dir, store) = store();
        let first = store.suggestion_add("b", 1, &task("Reply to Sam")).unwrap().unwrap();
        assert_eq!(store.suggestion_get(first.id).unwrap().unwrap(), first);
        assert!(store.suggestion_close(first.id, SuggestionStatus::Dismissed).unwrap());
        assert!(!store.suggestion_close(first.id, SuggestionStatus::Accepted).unwrap());
        assert!(store.suggestion_add("b", 2, &task("Reply to  Sam!")).unwrap().is_none(), "a dismissed one does not come back");
    }

    #[test]
    fn old_open_suggestions_close_when_there_are_too_many() {
        let (_dir, store) = store();
        for i in 0..MOST_OPEN + 2 {
            store.suggestion_add("b", 1, &task(&format!("Number {i}"))).unwrap().unwrap();
        }
        let open: Vec<_> = store.suggestions(50).unwrap().into_iter().filter(|s| s.status == SuggestionStatus::Open).collect();
        assert_eq!(open.len(), MOST_OPEN);
        assert_eq!(open.last().unwrap().offer.title(), "Number 2");
    }

    #[test]
    fn the_last_check_in_is_remembered() {
        let (_dir, store) = store();
        assert!(store.check_in_last().unwrap().is_none());
        store.check_in_add(5, true, "Nothing new.").unwrap();
        store.check_in_add(9, false, "Offline").unwrap();
        assert_eq!(store.check_in_last().unwrap().unwrap(), CheckIn { at: 9, ok: false, note: "Offline".into() });
    }
}
