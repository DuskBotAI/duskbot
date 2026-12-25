use std::path::{Path, PathBuf};

use anyhow::Result;
use serde::{Deserialize, Serialize};

/// Settings of this device's app that the workspace model does not carry.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct LocalSettings {
    /// Applications open in Chrome or Edge with the old session flow instead of the bot's pane.
    pub external_browser: bool,
    /// The email a bot signs up with when it makes a new account; empty until the person sets it.
    pub sign_up_email: String,
    /// Logins the person types in a bot's browser are saved to the vault.
    pub save_typed_passwords: bool,
    /// Bots may list, read and save files in the files folder and make Word and PDF documents there.
    pub bot_files: bool,
    /// The folder bots' file tools work in; empty means the person's Documents folder.
    pub files_folder: String,
    /// Bots, by id, that may run commands in this computer's sandbox.
    pub command_bots: Vec<String>,
}

impl Default for LocalSettings {
    fn default() -> Self {
        Self {
            external_browser: false,
            sign_up_email: String::new(),
            save_typed_passwords: true,
            bot_files: true,
            files_folder: String::new(),
            command_bots: Vec::new(),
        }
    }
}

fn file(data_dir: &Path) -> PathBuf {
    data_dir.join("app-settings.json")
}

impl LocalSettings {
    pub fn load(data_dir: &Path) -> Self {
        std::fs::read(file(data_dir)).ok().and_then(|bytes| serde_json::from_slice(&bytes).ok()).unwrap_or_default()
    }

    pub fn save(&self, data_dir: &Path) -> Result<()> {
        std::fs::create_dir_all(data_dir)?;
        std::fs::write(file(data_dir), serde_json::to_vec_pretty(self)?)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn settings_round_trip_and_missing_or_broken_files_mean_defaults() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(LocalSettings::load(dir.path()), LocalSettings::default());
        let changed = LocalSettings {
            external_browser: true,
            sign_up_email: "jobs@example.test".into(),
            save_typed_passwords: false,
            bot_files: false,
            files_folder: "D:/Resumes".into(),
            command_bots: vec!["tally".into()],
        };
        changed.save(dir.path()).unwrap();
        assert_eq!(LocalSettings::load(dir.path()), changed);
        std::fs::write(file(dir.path()), r#"{"externalBrowser":true}"#).unwrap();
        assert!(LocalSettings::load(dir.path()).save_typed_passwords);
        assert!(LocalSettings::load(dir.path()).command_bots.is_empty(), "running commands is off until the person turns it on");
        std::fs::write(file(dir.path()), r#"{"siteBrowser":"system"}"#).unwrap();
        assert_eq!(LocalSettings::load(dir.path()), LocalSettings::default());
        assert!(LocalSettings::load(dir.path()).bot_files);
        std::fs::write(file(dir.path()), "{broken").unwrap();
        assert_eq!(LocalSettings::load(dir.path()), LocalSettings::default());
    }
}
