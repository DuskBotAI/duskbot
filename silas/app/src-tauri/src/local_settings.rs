use std::path::{Path, PathBuf};

use anyhow::Result;
use serde::{Deserialize, Serialize};

/// Settings of this device's app that the workspace model does not carry.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct LocalSettings {
    /// Applications open in Chrome or Edge with the old session flow instead of the bot's pane.
    pub external_browser: bool,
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
        LocalSettings { external_browser: true }.save(dir.path()).unwrap();
        assert!(LocalSettings::load(dir.path()).external_browser);
        std::fs::write(file(dir.path()), "{broken").unwrap();
        assert_eq!(LocalSettings::load(dir.path()), LocalSettings::default());
    }
}
