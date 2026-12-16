//! API keys in the OS keychain: Windows Credential Manager, macOS Keychain or the Secret Service.
use anyhow::{bail, Context, Result};
use keyring::Entry;
use silas_core::model::Provider;

pub use crate::provider::{key_page, validate_key, KeyCheckOutcome};

pub const SERVICE: &str = "Silas";

pub fn account(provider: Provider) -> Result<&'static str> {
    Ok(match provider {
        Provider::OpenAi => "openai",
        Provider::Anthropic => "anthropic",
        Provider::Gemini => "gemini",
        Provider::Xai => "xai",
        Provider::OpenRouter => "openrouter",
        Provider::OpenAiCompatible => "openai_compatible",
        Provider::ChatGptPlan | Provider::ClaudePlan => bail!("Subscription plans use their signed-in CLI."),
        Provider::Ollama | Provider::LmStudio => bail!("{} uses the local connection.", provider.label()),
    })
}

/// Windows Credential Manager targets written by the earlier PersonalBot app, as UTF-8 blobs.
pub fn legacy_target(provider: Provider) -> Option<&'static str> {
    match provider {
        Provider::OpenAi => Some("PersonalBot/API/OpenAI"),
        Provider::Anthropic => Some("PersonalBot/API/Anthropic"),
        Provider::Gemini => Some("PersonalBot/API/Gemini"),
        Provider::Xai => Some("PersonalBot/API/xAI"),
        _ => None,
    }
}

fn entry(provider: Provider) -> Result<Entry> {
    Entry::new(SERVICE, account(provider)?).context("Could not open the system keychain")
}

fn not_found(result: keyring::Result<()>) -> keyring::Result<()> {
    match result {
        Err(keyring::Error::NoEntry) => Ok(()),
        other => other,
    }
}

#[cfg(windows)]
fn legacy_entry(provider: Provider) -> Option<Entry> {
    Entry::new_with_target(legacy_target(provider)?, "PersonalBot", "PersonalBot").ok()
}

#[cfg(windows)]
fn read_legacy(provider: Provider) -> Result<Option<String>> {
    let Some(entry) = legacy_entry(provider) else { return Ok(None) };
    match entry.get_secret() {
        Ok(bytes) if bytes.is_empty() => Ok(None),
        Ok(bytes) => Ok(Some(String::from_utf8(bytes).context("Invalid stored credential format")?)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(error).context("Could not read Windows Credential Manager"),
    }
}

#[cfg(not(windows))]
fn read_legacy(_: Provider) -> Result<Option<String>> {
    Ok(None)
}

fn read_blocking(provider: Provider) -> Result<Option<String>> {
    match entry(provider)?.get_password() {
        Ok(key) => return Ok(Some(key).filter(|key| !key.is_empty())),
        Err(keyring::Error::NoEntry) => {}
        Err(error) => return Err(error).context("Could not read the system keychain"),
    }
    let legacy = read_legacy(provider)?;
    if let Some(key) = legacy.as_deref().and_then(|key| validate_key(key).ok()) {
        let _ = entry(provider)?.set_password(key);
    }
    Ok(legacy)
}

fn save_blocking(provider: Provider, key: &str) -> Result<()> {
    let key = validate_key(key)?;
    entry(provider)?.set_password(key).context("Could not save the key in the system keychain")
}

fn remove_blocking(provider: Provider) -> Result<()> {
    not_found(entry(provider)?.delete_credential()).context("Could not remove the key from the system keychain")?;
    #[cfg(windows)]
    if let Some(entry) = legacy_entry(provider) {
        not_found(entry.delete_credential()).context("Could not remove the old key from Windows Credential Manager")?;
    }
    Ok(())
}

async fn blocking<T: Send + 'static>(job: impl FnOnce() -> Result<T> + Send + 'static) -> Result<T> {
    tokio::task::spawn_blocking(job).await.context("The keychain request stopped.")?
}

pub async fn read(provider: Provider) -> Result<Option<String>> {
    blocking(move || read_blocking(provider)).await
}

pub async fn save(provider: Provider, key: String) -> Result<()> {
    blocking(move || save_blocking(provider, &key)).await
}

pub async fn remove(provider: Provider) -> Result<()> {
    blocking(move || remove_blocking(provider)).await
}

pub async fn verify(provider: Provider, key: &str) -> KeyCheckOutcome {
    crate::provider::verify_key(provider, key, "").await
}

/// For [`Provider::OpenAiCompatible`], whose server address comes from the bot connection.
pub async fn verify_at(provider: Provider, key: &str, base_url: &str) -> KeyCheckOutcome {
    crate::provider::verify_key(provider, key, base_url).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_key_provider_has_its_own_account_and_plans_have_none() {
        let providers = [
            Provider::OpenAi,
            Provider::Anthropic,
            Provider::Gemini,
            Provider::Xai,
            Provider::OpenRouter,
            Provider::OpenAiCompatible,
        ];
        let mut accounts: Vec<_> = providers.iter().map(|p| account(*p).unwrap()).collect();
        accounts.sort_unstable();
        accounts.dedup();
        assert_eq!(accounts.len(), providers.len());
        for provider in [Provider::Ollama, Provider::LmStudio, Provider::ChatGptPlan, Provider::ClaudePlan] {
            assert!(account(provider).is_err());
        }
        assert_eq!(legacy_target(Provider::Xai), Some("PersonalBot/API/xAI"));
        assert_eq!(legacy_target(Provider::OpenRouter), None);
    }

    #[tokio::test]
    async fn rejects_keys_that_could_break_a_header_before_touching_the_keychain() {
        assert!(save(Provider::OpenAi, "bad\r\nkey".into()).await.is_err());
        assert!(save(Provider::Ollama, "sk-fine".into()).await.is_err());
    }

    #[tokio::test]
    #[ignore = "requires an unlocked system keychain"]
    async fn keychain_round_trip() {
        save(Provider::OpenAiCompatible, "sk-silas-test".into()).await.unwrap();
        assert_eq!(read(Provider::OpenAiCompatible).await.unwrap().as_deref(), Some("sk-silas-test"));
        remove(Provider::OpenAiCompatible).await.unwrap();
        assert_eq!(read(Provider::OpenAiCompatible).await.unwrap(), None);
        remove(Provider::OpenAiCompatible).await.unwrap();
    }
}
