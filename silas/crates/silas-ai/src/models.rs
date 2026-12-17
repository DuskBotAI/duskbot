use anyhow::{ensure, Context, Result};
use serde::{Deserialize, Serialize};
use silas_core::model::Provider;

use crate::{
    http, keys, ollama,
    provider::{lm_studio_base, validate_key},
};

const MAX_LIST_BYTES: usize = 4_000_000;
const OPENAI_MODELS_URL: &str = "https://api.openai.com/v1/models";

/// Models installed in the local Ollama, without cloud aliases.
pub async fn ollama_models() -> Result<Vec<String>> {
    ollama::models_at(ollama::OLLAMA_URL).await
}

/// Whether the local server of Ollama or LM Studio answers on this computer at its default address.
pub async fn local_server_running(provider: Provider) -> bool {
    let check = async {
        match provider {
            Provider::Ollama => ollama_models().await.is_ok(),
            Provider::LmStudio => fetch(&format!("{}/models", crate::provider::LM_STUDIO_URL)).await.is_ok(),
            _ => false,
        }
    };
    tokio::time::timeout(LOCAL_CHECK, check).await.unwrap_or(false)
}

const LOCAL_CHECK: std::time::Duration = std::time::Duration::from_secs(3);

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

/// A chat model LM Studio has downloaded. The capability flags come from LM Studio's own REST API;
/// they are `None` when only its OpenAI-compatible list answered.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalModel {
    pub id: String,
    pub loaded: bool,
    pub vision: Option<bool>,
    pub tools: Option<bool>,
    pub max_context: Option<u64>,
    pub loaded_context: Option<u64>,
}

/// The chat models of the LM Studio server at `base_url` (empty means this computer), loaded first.
pub async fn lm_studio_models(base_url: &str) -> Result<Vec<LocalModel>> {
    let base = lm_studio_base(base_url)?;
    let root = base.strip_suffix("/v1").unwrap_or(&base);
    if let Ok(bytes) = fetch(&format!("{root}/api/v0/models")).await {
        if let Ok(models) = parse_lm_studio(&bytes) {
            return Ok(models);
        }
    }
    let bytes = fetch(&format!("{base}/models")).await?;
    let ids = parse(&bytes).context("LM Studio has no models downloaded. Download one in LM Studio's Discover tab.")?;
    Ok(ids.into_iter().filter(|id| !is_embedding(id)).map(|id| LocalModel { id, ..LocalModel::default() }).collect())
}

async fn fetch(url: &str) -> Result<Vec<u8>> {
    let response = http::client(url).get(url).send().await.map_err(|_| {
        anyhow::anyhow!("Could not reach LM Studio. Open LM Studio, go to the Developer tab and turn on Start server.")
    })?;
    let status = response.status().as_u16();
    ensure!(status == 200, "LM Studio returned HTTP {status} for its model list.");
    http::read_limited(response, MAX_LIST_BYTES, "Model list is too large.").await
}

fn is_embedding(id: &str) -> bool {
    id.to_ascii_lowercase().contains("embed")
}

fn parse_lm_studio(bytes: &[u8]) -> Result<Vec<LocalModel>> {
    #[derive(Deserialize)]
    struct Model {
        id: String,
        #[serde(default, rename = "type")]
        kind: String,
        #[serde(default)]
        state: String,
        max_context_length: Option<u64>,
        loaded_context_length: Option<u64>,
        capabilities: Option<Vec<String>>,
    }
    #[derive(Deserialize)]
    struct List {
        data: Vec<Model>,
    }
    let list: List = serde_json::from_slice(bytes).context("LM Studio returned an unexpected model list.")?;
    let mut models: Vec<LocalModel> = list
        .data
        .into_iter()
        .filter(|m| m.kind != "embeddings" && !m.id.trim().is_empty() && !is_embedding(&m.id))
        .map(|m| LocalModel {
            loaded: m.state == "loaded",
            vision: Some(m.kind == "vlm"),
            tools: m.capabilities.map(|caps| caps.iter().any(|c| c == "tool_use")),
            max_context: m.max_context_length,
            loaded_context: m.loaded_context_length,
            id: m.id,
        })
        .collect();
    ensure!(!models.is_empty(), "LM Studio has no chat models downloaded. Download one in LM Studio's Discover tab.");
    models.sort_by(|a, b| b.loaded.cmp(&a.loaded).then_with(|| a.id.cmp(&b.id)));
    Ok(models)
}

#[cfg(test)]
mod lm_studio_tests {
    use super::*;
    use crate::http::mock;

    const LIST: &str = r#"{"object":"list","data":[
        {"id":"text-embedding-nomic","type":"embeddings","state":"not-loaded"},
        {"id":"qwen2.5-7b","type":"llm","state":"not-loaded","max_context_length":32768,"capabilities":["tool_use"]},
        {"id":"gemma-3-4b","type":"vlm","state":"loaded","max_context_length":131072,"loaded_context_length":4096}
    ]}"#;

    #[test]
    fn lists_chat_models_with_their_capabilities_loaded_first() {
        let models = parse_lm_studio(LIST.as_bytes()).unwrap();
        assert_eq!(models.iter().map(|m| m.id.as_str()).collect::<Vec<_>>(), ["gemma-3-4b", "qwen2.5-7b"]);
        assert_eq!(models[0], LocalModel { id: "gemma-3-4b".into(), loaded: true, vision: Some(true), tools: None, max_context: Some(131072), loaded_context: Some(4096) });
        assert_eq!(models[1].tools, Some(true));
        assert_eq!(models[1].vision, Some(false));
    }

    #[tokio::test]
    async fn reads_the_rest_api_and_falls_back_to_the_openai_list() {
        let (base, server) = mock::serve(200, "application/json", LIST).await;
        assert_eq!(lm_studio_models(&format!("{base}/v1")).await.unwrap().len(), 2);
        assert!(server.await.unwrap().starts_with("GET /api/v0/models "));
        let (base, _server) = mock::serve_many(vec![
            (404, "application/json".into(), b"{}".to_vec()),
            (200, "application/json".into(), br#"{"data":[{"id":"llama-3.2"},{"id":"nomic-embed-text"}]}"#.to_vec()),
        ])
        .await;
        let models = lm_studio_models(&format!("{base}/v1")).await.unwrap();
        assert_eq!(models, [LocalModel { id: "llama-3.2".into(), ..LocalModel::default() }]);
    }
}
