use std::{
    fs,
    path::{Path, PathBuf},
};

use anyhow::{ensure, Context, Result};
use serde::{Deserialize, Serialize};

use crate::secret::{Keychain, SecretStore};

const PREFIX: &str = "Silas/Vault/v1/";
const LEGACY_PREFIX: &str = "Huskbot/Vault/v1/";
const INDEX: &str = "vault-index.json";

/// A saved website login without its password.
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub struct Entry {
    pub site: String,
    pub user: String,
}

/// A saved login for one website. Its password must never enter a model prompt.
#[derive(Clone, PartialEq, Eq)]
pub struct Login {
    pub site: String,
    pub user: String,
    pub password: String,
}

impl std::fmt::Debug for Login {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Login").field("site", &self.site).field("user", &self.user).finish_non_exhaustive()
    }
}

fn hex(s: &str) -> String {
    s.bytes().map(|b| format!("{b:02x}")).collect()
}

fn target_with(prefix: &str, site: &str, user: &str) -> String {
    format!("{prefix}{}/{}", hex(site), hex(user))
}

fn target(site: &str, user: &str) -> String {
    target_with(PREFIX, site, user)
}

#[cfg(any(windows, test))]
fn labels(key: &str) -> Option<Entry> {
    let (site, user) = key.strip_prefix(PREFIX).or_else(|| key.strip_prefix(LEGACY_PREFIX))?.split_once('/')?;
    fn decode(s: &str) -> Option<String> {
        if s.is_empty() || !s.len().is_multiple_of(2) || !s.is_ascii() {
            return None;
        }
        let bytes = (0..s.len())
            .step_by(2)
            .map(|i| u8::from_str_radix(&s[i..i + 2], 16).ok())
            .collect::<Option<Vec<_>>>()?;
        String::from_utf8(bytes).ok()
    }
    Some(Entry { site: decode(site)?, user: decode(user)? })
}

/// The bare host of a saved website: no scheme, path or leading `www.`.
pub fn site_host(site: &str) -> &str {
    let site = site.trim();
    let site = site.strip_prefix("https://").or_else(|| site.strip_prefix("http://")).unwrap_or(site);
    let site = site.split(['/', '?', '#']).next().unwrap_or(site);
    site.strip_prefix("www.").unwrap_or(site)
}

/// Whether a login saved for `site` may be used on a page served by `host`.
pub fn serves(site: &str, host: &str) -> bool {
    let site = site_host(site);
    !site.is_empty()
        && site.contains('.')
        && (host == site || host.strip_suffix(site).is_some_and(|rest| rest.ends_with('.')))
}

/// Logins kept in a secret store, listed through an index file of (site, user) pairs because
/// keychains cannot be enumerated everywhere. The index never holds passwords.
pub struct Vault<S = Keychain> {
    dir: PathBuf,
    store: S,
}

impl Vault<Keychain> {
    pub fn new(index_dir: &Path) -> Self {
        Self { dir: index_dir.to_owned(), store: Keychain }
    }
}

impl<S: SecretStore> Vault<S> {
    pub fn with_store(index_dir: &Path, store: S) -> Self {
        Self { dir: index_dir.to_owned(), store }
    }

    fn index_path(&self) -> PathBuf {
        self.dir.join(INDEX)
    }

    fn read_index(&self) -> Result<Vec<Entry>> {
        match fs::read(self.index_path()) {
            Ok(bytes) => serde_json::from_slice(&bytes).context("Invalid vault index"),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Vec::new()),
            Err(e) => Err(e).context("Read the vault index"),
        }
    }

    fn write_index(&self, entries: &[Entry]) -> Result<()> {
        fs::create_dir_all(&self.dir)?;
        let path = self.index_path();
        let temporary = path.with_extension("json.tmp");
        fs::write(&temporary, serde_json::to_vec_pretty(entries)?)?;
        fs::rename(&temporary, &path).context("Save the vault index")
    }

    pub fn list(&self) -> Result<Vec<Entry>> {
        let mut entries = self.read_index()?;
        #[cfg(windows)]
        for prefix in [PREFIX, LEGACY_PREFIX] {
            entries.extend(crate::secret::windows_targets(prefix)?.iter().filter_map(|name| labels(name)));
        }
        entries.sort();
        entries.dedup();
        Ok(entries)
    }

    /// The saved password for one login, read from its current or its earlier name.
    pub fn password(&self, site: &str, user: &str) -> Result<Option<String>> {
        if let Some(found) = self.store.read(&target(site, user))? {
            return Ok(Some(found));
        }
        if cfg!(windows) {
            return self.store.read(&target_with(LEGACY_PREFIX, site, user));
        }
        Ok(None)
    }

    /// Saves a login. A new login (`replace` false) must not exist yet; `replace` updates the
    /// password of an existing one.
    pub fn save(&self, site: &str, user: &str, password: &str, replace: bool) -> Result<Entry> {
        let site = site.trim().to_lowercase();
        let user = user.trim().to_owned();
        ensure!(!site.is_empty() && !user.is_empty() && !password.is_empty(), "Enter the website, user name and password.");
        ensure!(site.len() <= 256 && user.len() <= 256, "The website or user name is too long.");
        if !replace {
            ensure!(
                self.password(&site, &user)?.is_none(),
                "This login already exists. Select it to update its password."
            );
        }
        self.store.write(&target(&site, &user), password)?;
        let entry = Entry { site, user };
        let mut index = self.read_index()?;
        if !index.contains(&entry) {
            index.push(entry.clone());
            index.sort();
            self.write_index(&index)?;
        }
        Ok(entry)
    }

    pub fn remove(&self, site: &str, user: &str) -> Result<()> {
        self.store.delete(&target(site, user))?;
        if cfg!(windows) {
            self.store.delete(&target_with(LEGACY_PREFIX, site, user))?;
        }
        let mut index = self.read_index()?;
        let before = index.len();
        index.retain(|e| !(e.site == site && e.user == user));
        if index.len() != before {
            self.write_index(&index)?;
        }
        Ok(())
    }

    /// The saved login for the website serving `host`. Logins for other sites are never returned.
    pub fn login_for(&self, host: &str) -> Option<Login> {
        let host = host.to_lowercase();
        let entry = self.list().ok()?.into_iter().find(|e| serves(&e.site, &host))?;
        let password = self.password(&entry.site, &entry.user).ok()??;
        Some(Login { site: site_host(&entry.site).to_owned(), user: entry.user, password })
    }
}

pub fn list(index_dir: &Path) -> Result<Vec<Entry>> {
    Vault::new(index_dir).list()
}

pub fn save(index_dir: &Path, site: &str, user: &str, password: &str, replace: bool) -> Result<Entry> {
    Vault::new(index_dir).save(site, user, password, replace)
}

pub fn remove(index_dir: &Path, site: &str, user: &str) -> Result<()> {
    Vault::new(index_dir).remove(site, user)
}

pub fn password(index_dir: &Path, site: &str, user: &str) -> Result<Option<String>> {
    Vault::new(index_dir).password(site, user)
}

pub fn login_for(index_dir: &Path, host: &str) -> Option<Login> {
    Vault::new(index_dir).login_for(host)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::secret::MemoryStore;

    #[test]
    fn saved_login_is_only_offered_to_its_own_website() {
        assert!(serves("linkedin.com", "www.linkedin.com"));
        assert!(serves("https://www.linkedin.com/login", "www.linkedin.com"));
        assert!(!serves("linkedin.com", "notlinkedin.com"));
        assert!(!serves("linkedin.com", "linkedin.com.evil.example"));
        assert!(!serves("com", "www.linkedin.com"));
    }

    #[test]
    fn credential_names_keep_accounts_distinct_and_round_trip() {
        assert_ne!(target("seek.com.au", "Atlas"), target("seek.com.au", "atlas"));
        let entry = |site: &str, user: &str| Some(Entry { site: site.into(), user: user.into() });
        assert_eq!(labels(&target("例.jp", "a/b@example.com")), entry("例.jp", "a/b@example.com"));
        assert_eq!(labels(&target_with(LEGACY_PREFIX, "seek.com.au", "me")), entry("seek.com.au", "me"));
        assert_eq!(labels("PersonalBot/API/OpenAI"), None);
        assert_eq!(labels(&format!("{PREFIX}abc/ff")), None);
        assert_eq!(target("linkedin.com", "me"), "Silas/Vault/v1/6c696e6b6564696e2e636f6d/6d65");
    }

    #[test]
    fn vault_lists_saves_and_only_hands_a_login_to_its_site() {
        let dir = tempfile::tempdir().unwrap();
        let vault = Vault::with_store(dir.path(), MemoryStore::default());
        assert!(vault.list().unwrap().is_empty());
        vault.save(" LinkedIn.com ", " me@example.test ", "secret-1", false).unwrap();
        vault.save("seek.com.au", "other@example.test", "secret-2", false).unwrap();
        let error = vault.save("linkedin.com", "me@example.test", "again", false).unwrap_err();
        assert!(error.to_string().contains("already exists"));
        vault.save("linkedin.com", "me@example.test", "secret-3", true).unwrap();
        let entries = vault.list().unwrap();
        assert_eq!(entries.iter().map(|e| e.site.as_str()).collect::<Vec<_>>(), ["linkedin.com", "seek.com.au"]);
        let index = fs::read_to_string(dir.path().join(INDEX)).unwrap();
        assert!(!index.contains("secret"));

        let login = vault.login_for("WWW.LinkedIn.com").unwrap();
        assert_eq!((login.site.as_str(), login.user.as_str(), login.password.as_str()), ("linkedin.com", "me@example.test", "secret-3"));
        assert!(!format!("{login:?}").contains("secret"));
        assert!(vault.login_for("linkedin.com.evil.example").is_none());
        assert!(vault.login_for("example.org").is_none());

        vault.remove("linkedin.com", "me@example.test").unwrap();
        assert!(vault.login_for("www.linkedin.com").is_none());
        assert_eq!(vault.list().unwrap().len(), 1);
    }
}
