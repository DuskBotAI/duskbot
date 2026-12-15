use std::env;
use std::ffi::OsString;
use std::path::PathBuf;

use anyhow::{Context, Result};

use crate::store::DB_FILE;

/// Silas's own data folder: `%LOCALAPPDATA%\Silas`, `~/Library/Application Support/Silas`
/// or `$XDG_DATA_HOME/silas` (falling back to `~/.local/share/silas`).
pub fn data_dir() -> Result<PathBuf> {
    data_dir_from(|name| env::var_os(name))
}

pub fn database_path() -> Result<PathBuf> {
    Ok(data_dir()?.join(DB_FILE))
}

/// Where the egui app kept its `workspace.json`.
pub fn legacy_workspace_json() -> Result<PathBuf> {
    legacy_workspace_json_from(|name| env::var_os(name))
}

/// The default Dusk Bot data folder, `~/.duskbot`.
pub fn dusk_dir() -> Result<PathBuf> {
    env::var_os("USERPROFILE")
        .or_else(|| env::var_os("HOME"))
        .map(|path| PathBuf::from(path).join(".duskbot"))
        .context("Find the Dusk Bot data folder")
}

fn non_empty(value: Option<OsString>) -> Option<PathBuf> {
    value.filter(|value| !value.is_empty()).map(PathBuf::from)
}

#[cfg(windows)]
fn data_dir_from(var: impl Fn(&str) -> Option<OsString>) -> Result<PathBuf> {
    non_empty(var("LOCALAPPDATA"))
        .map(|base| base.join("Silas"))
        .context("Find the local application data folder")
}

#[cfg(target_os = "macos")]
fn data_dir_from(var: impl Fn(&str) -> Option<OsString>) -> Result<PathBuf> {
    non_empty(var("HOME"))
        .map(|home| {
            home.join("Library")
                .join("Application Support")
                .join("Silas")
        })
        .context("Find the home folder")
}

#[cfg(not(any(windows, target_os = "macos")))]
fn data_dir_from(var: impl Fn(&str) -> Option<OsString>) -> Result<PathBuf> {
    non_empty(var("XDG_DATA_HOME"))
        .or_else(|| non_empty(var("HOME")).map(|home| home.join(".local").join("share")))
        .map(|base| base.join("silas"))
        .context("Find a local application data folder")
}

fn legacy_workspace_json_from(var: impl Fn(&str) -> Option<OsString>) -> Result<PathBuf> {
    let base = var("LOCALAPPDATA")
        .or_else(|| var("XDG_DATA_HOME"))
        .map(PathBuf::from)
        .or_else(|| var("HOME").map(|home| PathBuf::from(home).join(".local/share")))
        .context("Find a local application data folder")?;
    Ok(base.join("PersonalBot").join("workspace.json"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn env_of(pairs: &'static [(&'static str, &'static str)]) -> impl Fn(&str) -> Option<OsString> {
        move |name| {
            pairs
                .iter()
                .find(|(key, _)| *key == name)
                .map(|(_, value)| OsString::from(value))
        }
    }

    #[test]
    fn legacy_workspace_matches_the_old_app() {
        let path = legacy_workspace_json_from(env_of(&[("LOCALAPPDATA", "/local")])).unwrap();
        assert_eq!(path, PathBuf::from("/local/PersonalBot/workspace.json"));
        let path = legacy_workspace_json_from(env_of(&[("HOME", "/home/me")])).unwrap();
        assert_eq!(
            path,
            PathBuf::from("/home/me/.local/share/PersonalBot/workspace.json")
        );
        assert!(legacy_workspace_json_from(env_of(&[])).is_err());
    }

    #[cfg(not(any(windows, target_os = "macos")))]
    #[test]
    fn data_dir_follows_xdg_then_home() {
        let path =
            data_dir_from(env_of(&[("XDG_DATA_HOME", "/xdg"), ("HOME", "/home/me")])).unwrap();
        assert_eq!(path, PathBuf::from("/xdg/silas"));
        let path = data_dir_from(env_of(&[("XDG_DATA_HOME", ""), ("HOME", "/home/me")])).unwrap();
        assert_eq!(path, PathBuf::from("/home/me/.local/share/silas"));
        assert!(data_dir_from(env_of(&[])).is_err());
    }
}
