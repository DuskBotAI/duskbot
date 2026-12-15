use anyhow::{Context, Result};

/// A place to keep small secrets under a stable name.
pub trait SecretStore {
    fn read(&self, name: &str) -> Result<Option<String>>;
    fn write(&self, name: &str, secret: &str) -> Result<()>;
    fn delete(&self, name: &str) -> Result<()>;
}

/// The operating system keychain: Credential Manager, Keychain or the Secret Service.
#[derive(Clone, Copy, Debug, Default)]
pub struct Keychain;

const SERVICE: &str = "Silas";

// Windows identifies a credential by its target name alone, so the name is used as the target
// to keep entries written by the earlier app readable. Elsewhere the target selects a keychain,
// so the name goes in the account field.
fn entry(name: &str) -> keyring::Result<keyring::Entry> {
    if cfg!(windows) {
        keyring::Entry::new_with_target(name, SERVICE, SERVICE)
    } else {
        keyring::Entry::new(SERVICE, name)
    }
}

impl SecretStore for Keychain {
    fn read(&self, name: &str) -> Result<Option<String>> {
        match entry(name).and_then(|e| e.get_secret()) {
            Ok(bytes) if bytes.is_empty() => Ok(None),
            Ok(bytes) => Ok(Some(String::from_utf8(bytes).context("Invalid stored credential format")?)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(e).context("Read the system keychain"),
        }
    }

    fn write(&self, name: &str, secret: &str) -> Result<()> {
        entry(name)
            .and_then(|e| e.set_secret(secret.as_bytes()))
            .context("Save in the system keychain")
    }

    fn delete(&self, name: &str) -> Result<()> {
        match entry(name).and_then(|e| e.delete_credential()) {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(e).context("Remove from the system keychain"),
        }
    }
}

#[cfg(test)]
#[derive(Default)]
pub(crate) struct MemoryStore(pub std::sync::Mutex<std::collections::BTreeMap<String, String>>);

#[cfg(test)]
impl SecretStore for MemoryStore {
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

/// Target names of Credential Manager entries that start with `prefix`.
#[cfg(windows)]
pub fn windows_targets(prefix: &str) -> Result<Vec<String>> {
    use std::{ptr, slice};
    use windows_sys::Win32::{Foundation::ERROR_NOT_FOUND, Security::Credentials::{CredEnumerateW, CredFree}};
    let filter: Vec<u16> = format!("{prefix}*").encode_utf16().chain([0]).collect();
    let mut count = 0;
    let mut entries = ptr::null_mut();
    // The filter is NUL-terminated and outlives the call; CredEnumerateW fills both outputs on success.
    if unsafe { CredEnumerateW(filter.as_ptr(), 0, &mut count, &mut entries) } == 0 {
        let error = std::io::Error::last_os_error();
        if error.raw_os_error() == Some(ERROR_NOT_FOUND as i32) {
            return Ok(Vec::new());
        }
        return Err(error).context("List local vault entries");
    }
    let mut names = Vec::new();
    // The returned array and its NUL-terminated target names share one allocation freed by CredFree.
    unsafe {
        for entry in slice::from_raw_parts(entries, count as usize) {
            let name = (**entry).TargetName;
            let mut len = 0;
            while *name.add(len) != 0 {
                len += 1;
            }
            names.push(String::from_utf16_lossy(slice::from_raw_parts(name, len)));
        }
        CredFree(entries.cast());
    }
    names.sort();
    Ok(names)
}
