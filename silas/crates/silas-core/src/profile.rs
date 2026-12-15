use std::fs::{self, File};
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use anyhow::{ensure, Context, Result};
use serde::{Deserialize, Serialize};

pub const PROFILE_FILE: &str = "profile.json";

/// The local display-name profile, stored as `profile.json` in the data folder.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Profile {
    pub display_name: String,
}

pub fn profile_path(data_dir: &Path) -> PathBuf {
    data_dir.join(PROFILE_FILE)
}

/// Trims the name and accepts 1 to 60 characters without control characters.
pub fn validate_name(input: &str) -> Result<&str> {
    let name = input.trim();
    ensure!(
        !name.is_empty() && name.chars().count() <= 60 && !name.chars().any(char::is_control),
        "Enter a display name of 1–60 characters."
    );
    Ok(name)
}

pub fn read(data_dir: &Path) -> Result<Option<Profile>> {
    let path = profile_path(data_dir);
    let file = match File::open(&path) {
        Ok(file) => file,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(error) => {
            return Err(error).with_context(|| format!("Open profile {}", path.display()))
        }
    };
    let profile: Profile = serde_json::from_reader(file)
        .with_context(|| format!("Read profile {}", path.display()))?;
    validate_name(&profile.display_name)?;
    Ok(Some(profile))
}

/// Creates the profile. An existing profile is never overwritten: it is returned instead.
pub fn create(data_dir: &Path, input: &str) -> Result<Profile> {
    let profile = Profile {
        display_name: validate_name(input)?.to_owned(),
    };
    fs::create_dir_all(data_dir).with_context(|| format!("Create {}", data_dir.display()))?;
    let path = profile_path(data_dir);
    let mut tmp = tempfile::NamedTempFile::new_in(data_dir).context("Create local profile file")?;
    serde_json::to_writer(&mut tmp, &profile)?;
    tmp.as_file().sync_all()?;
    match tmp.persist_noclobber(&path) {
        Ok(_) => Ok(profile),
        Err(error) if error.error.kind() == ErrorKind::AlreadyExists => {
            read(data_dir)?.context("The local profile changed. Please retry.")
        }
        Err(error) => Err(error.error).with_context(|| format!("Save profile {}", path.display())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn profile_is_folder_specific_and_cannot_be_overwritten_by_second_signup() {
        let dir = tempfile::tempdir().unwrap();
        let data = dir.path().join("data");
        let other = dir.path().join("other");
        assert!(read(&data).unwrap().is_none());
        assert!(create(&data, "   ").is_err());
        assert!(create(&data, "A\nB").is_err());
        assert!(create(&data, &"x".repeat(61)).is_err());
        assert_eq!(create(&data, "  First ").unwrap().display_name, "First");
        assert_eq!(create(&data, "Second").unwrap().display_name, "First");
        assert_eq!(read(&data).unwrap().unwrap().display_name, "First");
        assert!(read(&other).unwrap().is_none());
    }

    #[test]
    fn an_invalid_stored_profile_is_an_error() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(profile_path(dir.path()), br#"{"display_name":""}"#).unwrap();
        assert!(read(dir.path()).is_err());
    }
}
