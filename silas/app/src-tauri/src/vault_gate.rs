use std::path::Path;
use std::sync::Arc;

use anyhow::Result;

use silas_browser::agent::{LoginLookup, TotpLookup};
use silas_connectors::secret::{Keychain, SecretStore};
use silas_connectors::vault::{self, Entry, Login, Vault};
use silas_core::vault_access::{VaultAction, VaultGrant, VaultUse};
use silas_core::Store;

const GRANTS_MIGRATED: &str = "vault-grants-migrated";

/// Logins saved before grants existed were open to every bot; once per data dir, they are granted
/// to every bot that exists now so upgrading takes nothing away. Later logins start with no bot.
pub fn grant_existing_logins(index_dir: &Path, store: &Store, bot_ids: &[String]) -> Result<bool> {
    let marker = index_dir.join(GRANTS_MIGRATED);
    if marker.exists() {
        return Ok(false);
    }
    let granted = store.vault_grants_list()?;
    for entry in vault::list(index_dir)? {
        if granted.iter().any(|g| g.site.eq_ignore_ascii_case(&entry.site) && g.user == entry.user) {
            continue;
        }
        store.vault_grants_upsert(&VaultGrant { site: entry.site, user: entry.user, bot_ids: bot_ids.to_vec() })?;
    }
    std::fs::create_dir_all(index_dir)?;
    std::fs::write(&marker, b"")?;
    Ok(true)
}

/// How [`remember`] changed the vault.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Remembered {
    Added,
    Updated,
    Unchanged,
}

/// Saves a login for `site` (or replaces its password) and grants it to `bot_id`, keeping any
/// other bot's grant.
pub fn remember<S: SecretStore>(vault: &Vault<S>, store: &Store, bot_id: &str, site: &str, user: &str, password: &str) -> Result<Remembered> {
    let outcome = match vault.password(site, user)? {
        Some(saved) if saved == password => Remembered::Unchanged,
        Some(_) => Remembered::Updated,
        None => Remembered::Added,
    };
    if outcome != Remembered::Unchanged {
        vault.save(site, user, password, true)?;
    }
    let mut grant = store.vault_grants_get(site, user)?;
    if !grant.allows_bot(bot_id) {
        grant.site = site.to_owned();
        grant.user = user.to_owned();
        grant.bot_ids.push(bot_id.to_owned());
        store.vault_grants_upsert(&grant)?;
    }
    Ok(outcome)
}

/// Takes a login away from one bot; it stays in the vault and with other bots.
pub fn revoke(store: &Store, bot_id: &str, site: &str, user: &str) -> Result<()> {
    let mut grant = store.vault_grants_get(site, user)?;
    if grant.allows_bot(bot_id) {
        grant.bot_ids.retain(|id| id != bot_id);
        store.vault_grants_upsert(&grant)?;
    }
    Ok(())
}

/// The vault as one bot sees it: only logins the person granted to that bot, and every use
/// written to the audit log.
pub struct VaultGate<S: SecretStore = Keychain> {
    vault: Vault<S>,
    store: Arc<Store>,
    bot_id: String,
}

impl VaultGate<Keychain> {
    pub fn new(index_dir: &Path, store: Arc<Store>, bot_id: &str) -> Self {
        Self::with_vault(Vault::new(index_dir), store, bot_id)
    }
}

impl<S: SecretStore + Send + Sync + 'static> VaultGate<S> {
    pub fn with_vault(vault: Vault<S>, store: Arc<Store>, bot_id: &str) -> Self {
        Self { vault, store, bot_id: bot_id.to_owned() }
    }

    fn granted(&self, host: &str) -> Vec<Entry> {
        let host = host.to_lowercase();
        let entries = self.vault.list().unwrap_or_default();
        entries
            .into_iter()
            .filter(|entry| vault::serves(&entry.site, &host))
            .filter(|entry| self.store.vault_grants_get(&entry.site, &entry.user).is_ok_and(|grant| grant.allows_bot(&self.bot_id)))
            .collect()
    }

    fn record(&self, entry: &Entry, action: VaultAction) {
        let used = VaultUse { at: 0, bot_id: self.bot_id.clone(), site: entry.site.clone(), user: entry.user.clone(), action };
        if let Err(error) = self.store.vault_audit_append(&used) {
            eprintln!("Could not write the vault usage log: {error:#}");
        }
    }

    pub fn allows(&self, host: &str) -> bool {
        !self.granted(host).is_empty()
    }

    /// The user name of the login [`Self::login`] fills on `host`.
    pub fn user(&self, host: &str) -> Option<String> {
        self.granted(host).into_iter().next().map(|entry| entry.user)
    }

    pub fn login(&self, host: &str) -> Option<Login> {
        self.granted(host).into_iter().find_map(|entry| {
            let password = self.vault.password(&entry.site, &entry.user).ok()??;
            self.record(&entry, VaultAction::Fill);
            Some(Login { site: entry.site, user: entry.user, password })
        })
    }

    pub fn totp_code(&self, host: &str) -> Option<String> {
        self.granted(host).into_iter().find_map(|entry| {
            let (code, _) = self.vault.totp(&entry.site, &entry.user).ok()??.code_now();
            self.record(&entry, VaultAction::Totp);
            Some(code)
        })
    }

    pub fn lookups(self) -> (LoginLookup, TotpLookup) {
        let gate = Arc::new(self);
        let logins = gate.clone();
        (Arc::new(move |host: &str| logins.login(host)), Arc::new(move |host: &str| gate.totp_code(host)))
    }
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;
    use std::sync::Mutex;

    use super::*;

    #[derive(Clone, Default)]
    struct Memory(Arc<Mutex<BTreeMap<String, String>>>);

    impl SecretStore for Memory {
        fn read(&self, name: &str) -> Result<Option<String>> {
            Ok(self.0.lock().unwrap().get(name).cloned())
        }
        fn write(&self, name: &str, secret: &str) -> Result<()> {
            self.0.lock().unwrap().insert(name.into(), secret.into());
            Ok(())
        }
        fn delete(&self, name: &str) -> Result<()> {
            self.0.lock().unwrap().remove(name);
            Ok(())
        }
    }

    struct Fixture {
        _dir: tempfile::TempDir,
        index: std::path::PathBuf,
        secrets: Memory,
        store: Arc<Store>,
    }

    impl Fixture {
        fn new() -> Self {
            let dir = tempfile::tempdir().unwrap();
            let store = Arc::new(Store::open(&dir.path().join("silas.db")).unwrap());
            let index = dir.path().to_owned();
            let fixture = Self { _dir: dir, index, secrets: Memory::default(), store };
            let vault = fixture.vault();
            vault.save("jobs.example.org", "first@example.test", "first-secret", true).unwrap();
            vault.save("jobs.example.org", "second@example.test", "second-secret", true).unwrap();
            vault.save("other.example.net", "first@example.test", "other-secret", true).unwrap();
            vault.totp_save("jobs.example.org", "second@example.test", "JBSWY3DPEHPK3PXP").unwrap();
            fixture
        }

        fn vault(&self) -> Vault<Memory> {
            Vault::with_store(&self.index, self.secrets.clone())
        }

        fn gate(&self, bot_id: &str) -> VaultGate<Memory> {
            VaultGate::with_vault(self.vault(), self.store.clone(), bot_id)
        }

        fn grant(&self, site: &str, user: &str, bots: &[&str]) {
            let grant = VaultGrant { site: site.into(), user: user.into(), bot_ids: bots.iter().map(|b| (*b).to_owned()).collect() };
            self.store.vault_grants_upsert(&grant).unwrap();
        }
    }

    #[test]
    fn remembered_logins_are_saved_once_and_granted_to_the_bot_that_typed_them() {
        let fixture = Fixture::new();
        fixture.grant("jobs.example.org", "first@example.test", &["rivet"]);
        let vault = fixture.vault();
        let remember = |user: &str, password: &str| remember(&vault, &fixture.store, "nova", "jobs.example.org", user, password).unwrap();

        assert_eq!(remember("first@example.test", "first-secret"), Remembered::Unchanged);
        assert_eq!(remember("first@example.test", "changed-secret"), Remembered::Updated);
        assert_eq!(remember("new@example.test", "new-secret"), Remembered::Added);
        assert_eq!(vault.password("jobs.example.org", "first@example.test").unwrap().as_deref(), Some("changed-secret"));
        let grant = fixture.store.vault_grants_get("jobs.example.org", "first@example.test").unwrap();
        assert_eq!(grant.bot_ids, ["nova", "rivet"]);
        assert_eq!(fixture.gate("nova").login("jobs.example.org").map(|l| l.password).as_deref(), Some("changed-secret"));
    }

    #[test]
    fn a_login_a_site_refused_is_taken_from_that_bot_only() {
        let fixture = Fixture::new();
        fixture.grant("jobs.example.org", "first@example.test", &["nova", "rivet"]);
        revoke(&fixture.store, "nova", "jobs.example.org", "first@example.test").unwrap();
        remember(&fixture.vault(), &fixture.store, "nova", "jobs.example.org", "new@example.test", "new-secret").unwrap();
        assert_eq!(fixture.gate("nova").user("jobs.example.org").as_deref(), Some("new@example.test"));
        assert_eq!(fixture.gate("rivet").user("jobs.example.org").as_deref(), Some("first@example.test"));
        assert!(fixture.vault().password("jobs.example.org", "first@example.test").unwrap().is_some());
    }

    #[test]
    fn a_login_without_a_grant_is_never_filled() {
        let fixture = Fixture::new();
        assert!(fixture.gate("nova").login("jobs.example.org").is_none());
        assert!(fixture.gate("nova").totp_code("jobs.example.org").is_none());
        assert!(!fixture.gate("nova").allows("jobs.example.org"));
        assert!(fixture.store.vault_audit_list(10).unwrap().is_empty());
    }

    #[test]
    fn each_bot_gets_only_the_logins_granted_to_it_and_every_use_is_logged() {
        let fixture = Fixture::new();
        fixture.grant("jobs.example.org", "second@example.test", &["rivet"]);
        fixture.grant("other.example.net", "first@example.test", &["nova"]);

        let login = fixture.gate("rivet").login("www.jobs.example.org").expect("granted login");
        assert_eq!((login.user.as_str(), login.password.as_str()), ("second@example.test", "second-secret"));
        assert!(fixture.gate("nova").login("jobs.example.org").is_none());
        assert!(fixture.gate("rivet").login("other.example.net").is_none());

        let code = fixture.gate("rivet").totp_code("jobs.example.org").expect("granted code");
        assert_eq!(code.len(), 6);
        assert!(fixture.gate("nova").totp_code("jobs.example.org").is_none());

        let log = fixture.store.vault_audit_list(10).unwrap();
        let uses: Vec<_> = log.iter().map(|u| (u.bot_id.as_str(), u.user.as_str(), u.action)).collect();
        assert_eq!(uses, [("rivet", "second@example.test", VaultAction::Totp), ("rivet", "second@example.test", VaultAction::Fill)]);
    }

    #[test]
    fn the_browser_lookups_enforce_the_same_grants() {
        let fixture = Fixture::new();
        fixture.grant("jobs.example.org", "first@example.test", &["rivet"]);
        let (logins, totp) = fixture.gate("rivet").lookups();
        assert_eq!(logins("jobs.example.org").map(|l| l.user), Some("first@example.test".to_owned()));
        assert_eq!(totp("jobs.example.org"), None, "the granted login has no code; the other login's code stays hidden");
        let (logins, _) = fixture.gate("echo").lookups();
        assert!(logins("jobs.example.org").is_none());
    }

    #[test]
    fn logins_saved_before_grants_go_to_every_existing_bot_once() {
        let fixture = Fixture::new();
        fixture.grant("other.example.net", "first@example.test", &["nova"]);
        let bots = ["nova".to_owned(), "rivet".to_owned()];

        assert!(grant_existing_logins(&fixture.index, &fixture.store, &bots).unwrap());
        assert!(fixture.store.vault_audit_list(10).unwrap().is_empty(), "the migration logs no use");
        assert!(fixture.gate("rivet").login("jobs.example.org").is_some());
        assert!(fixture.gate("nova").login("jobs.example.org").is_some());
        assert!(fixture.gate("rivet").login("other.example.net").is_none(), "an existing grant is kept");
        assert!(fixture.gate("echo").login("jobs.example.org").is_none(), "bots made later get nothing");

        fixture.vault().save("new.example.org", "me@example.test", "new-secret", true).unwrap();
        assert!(!grant_existing_logins(&fixture.index, &fixture.store, &bots).unwrap(), "runs once");
        assert!(fixture.gate("rivet").login("new.example.org").is_none(), "later logins start with no bot");
    }
}
