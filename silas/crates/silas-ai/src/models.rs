use anyhow::{ensure, Context, Result};
use serde::Deserialize;
use silas_core::model::Provider;

use crate::{http, keys, ollama, provider::validate_key};

const MAX_LIST_BYTES: usize = 4_000_000;
const OPENAI_MODELS_URL: &str = "https://api.openai.com/v1/models";

/// Models installed in the local Ollama, without cloud aliases.
pub async fn ollama_models() -> Result<Vec<String>> {
    ollama::models_at(ollama::OLLAMA_URL).await
}

/// Model IDs the OpenAI key can use. Without a session key, the saved key is used.
pub async fn openai_models(key: Option<String>) -> Result<Vec<String>> {
    let key = match key {
        Some(key) => key,
        None => keys::read(Provider::OpenAi).await?.context("Add an OpenAI API key in Providers.")?,
    };
    openai_models_at(OPENAI_MODELS_URL, validate_key(&key)?).await
}

async fn openai_models_at(url: &str, key: &str) -> Result<Vec<String>> {
    let response = http::client(url)
        .get(url)
        .bearer_auth(key)
        .send()
        .await
        .map_err(|_| anyhow::anyhow!("Could not reach OpenAI. Check your internet connection."))?;
    let status = response.status().as_u16();
    ensure!(status == 200, "OpenAI returned HTTP {status}. Check your key and its model-list permissions.");
    parse(&http::read_limited(response, MAX_LIST_BYTES, "Model list is too large.").await?)
}

fn parse(bytes: &[u8]) -> Result<Vec<String>> {
    #[derive(Deserialize)]
    struct Model {
        id: String,
    }
    #[derive(Deserialize)]
    struct List {
        data: Vec<Model>,
    }
    let list: List = serde_json::from_slice(bytes).context("OpenAI returned an unexpected model list.")?;
    let mut ids: Vec<_> = list.data.into_iter().map(|m| m.id).filter(|id| !id.trim().is_empty()).collect();
    ids.sort();
    ids.dedup();
    ensure!(!ids.is_empty(), "This key returned no models.");
    Ok(ids)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::http::mock;

    #[test]
    fn model_list_uses_returned_ids_and_rejects_empty_results() {
        assert_eq!(parse(br#"{"data":[{"id":"b"},{"id":"a"},{"id":"a"}]}"#).unwrap(), ["a", "b"]);
        assert!(parse(br#"{"data":[]}"#).is_err());
    }

    #[tokio::test]
    async fn fetches_the_list_with_the_key_and_reports_http_errors() {
        let (base, server) = mock::serve(200, "application/json", r#"{"data":[{"id":"gpt-x"}]}"#).await;
        assert_eq!(openai_models_at(&format!("{base}/v1/models"), "sk-test").await.unwrap(), ["gpt-x"]);
        assert!(server.await.unwrap().to_ascii_lowercase().contains("authorization: bearer sk-test"));
        let (base, _server) = mock::serve(401, "application/json", "{}").await;
        assert!(openai_models_at(&base, "sk").await.unwrap_err().to_string().contains("HTTP 401"));
        assert!(openai_models(Some("bad key".into())).await.is_err());
    }
}
