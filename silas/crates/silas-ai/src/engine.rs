use anyhow::Result;
use serde::Deserialize;
use silas_core::model::{BotConnection, Message, Provider};

use crate::{
    ollama,
    provider::{self, connector_request, Reply, DEVICE_NOTE},
    subscription,
};

#[derive(Clone, Debug, Default, Deserialize)]
pub struct ReplyRequest {
    pub connection: BotConnection,
    /// The bot's instructions; the engine adds the note about the app's device connections.
    pub instructions: String,
    pub history: Vec<Message>,
    /// A key the user entered for this session only; it takes precedence over the keychain.
    pub session_key: Option<String>,
    /// Used when an OpenAI bot has no model of its own.
    pub openai_default_model: String,
}

/// Produces one bot reply, calling `on_delta` with each visible piece of text as it arrives.
/// The returned text has any connector marker removed; that request is in `connected_task`.
pub async fn reply(req: ReplyRequest, mut on_delta: impl FnMut(&str) + Send) -> Result<Reply> {
    let ReplyRequest { connection, instructions, history, session_key, openai_default_model } = req;
    let instructions = format!("{}\n\n{}", instructions.trim(), DEVICE_NOTE);
    let model = connection.effective_model(&openai_default_model).clone();
    let mut reply = match connection.provider {
        Provider::Ollama => {
            let text = ollama::reply(&model, &instructions, &history, on_delta).await?;
            Reply { text, ..Reply::default() }
        }
        Provider::ChatGptPlan | Provider::ClaudePlan => {
            subscription::reply(connection.provider, &model, &instructions, &history, on_delta).await?
        }
        _ => {
            let request = provider::prepare(&connection, &model, &instructions, &history)?;
            provider::execute(request, session_key, &mut on_delta).await?
        }
    };
    let requested = connector_request(&mut reply.text);
    if reply.connected_task.is_none() && reply.actions.is_empty() {
        reply.connected_task = requested;
    }
    Ok(reply)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{http::mock, provider::ConnectedTask};

    fn request(provider: Provider, base_url: String) -> ReplyRequest {
        ReplyRequest {
            connection: BotConnection { provider, model: "local-model".into(), workspace_actions: false, base_url },
            instructions: "Be kind".into(),
            history: vec![Message { role: "user".into(), text: "Find me jobs".into(), ..Message::default() }],
            session_key: Some("sk-session".into()),
            openai_default_model: String::new(),
        }
    }

    #[tokio::test]
    async fn routes_api_providers_and_lifts_the_connector_marker() {
        let sse = "data: {\"choices\":[{\"delta\":{\"content\":\"Opening SEEK.\\n[[connector:seek_jobs]]\"}}]}\n\ndata: [DONE]\n\n";
        let (base, server) = mock::serve(200, "text/event-stream", sse).await;
        let mut streamed = String::new();
        let reply = reply(request(Provider::OpenAiCompatible, format!("{base}/v1")), |s| streamed.push_str(s)).await.unwrap();
        assert_eq!(reply.text, "Opening SEEK.");
        assert_eq!(reply.connected_task, Some(ConnectedTask::SeekJobs));
        assert!(streamed.contains("Opening SEEK."));
        let raw = server.await.unwrap();
        assert!(raw.starts_with("POST /v1/chat/completions"));
        assert!(raw.contains("Be kind") && raw.contains("[[connector:job_scan]]"));
        assert!(raw.to_ascii_lowercase().contains("authorization: bearer sk-session"));
    }

    #[tokio::test]
    async fn reports_setup_problems_before_any_network_call() {
        let mut openai = request(Provider::OpenAi, String::new());
        openai.connection.model.clear();
        let error = reply(openai, |_| {}).await.unwrap_err();
        assert!(error.to_string().contains("Enter a model ID"));
        let error = reply(request(Provider::OpenAiCompatible, String::new()), |_| {}).await.unwrap_err();
        assert!(error.to_string().contains("server address"));
    }
}
