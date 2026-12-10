use std::io::Read;
use std::sync::OnceLock;
use std::time::Duration;

use anyhow::{bail, ensure, Context, Result};
use serde::{de::DeserializeOwned, Deserialize, Serialize};

use crate::model::Message;

const OLLAMA_URL: &str = "http://127.0.0.1:11434";
const MAX_RESPONSE_BYTES: usize = 1024 * 1024;
const MAX_CONTEXT_BYTES: usize = 32 * 1024;
const MAX_INSTRUCTIONS_BYTES: usize = 8 * 1024;
const MAX_CONTEXT_MESSAGES: usize = 24;
const MAX_RESPONSE_TOKENS: u32 = 1536;

#[derive(Deserialize)]
struct InstalledModels {
    models: Vec<InstalledModel>,
}

#[derive(Deserialize)]
struct InstalledModel {
    name: String,
    model: Option<String>,
    remote_host: Option<String>,
    remote_model: Option<String>,
}

impl InstalledModel {
    fn is_local(&self) -> bool {
        !self.name.trim().is_empty()
            && self.remote_host.as_deref().unwrap_or_default().trim().is_empty()
            && self.remote_model.as_deref().unwrap_or_default().trim().is_empty()
            && !cloud_name(&self.name)
            && !self.model.as_deref().is_some_and(cloud_name)
    }
}

fn cloud_name(name: &str) -> bool {
    let basename = name.rsplit('/').next().unwrap_or(name).to_ascii_lowercase();
    basename
        .split(':')
        .any(|part| part == "cloud" || part.ends_with("-cloud"))
}

#[derive(Serialize)]
pub(crate) struct Turn {
    pub(crate) role: &'static str,
    pub(crate) content: String,
}

#[derive(Serialize)]
pub struct ChatRequest {
    model: String,
    messages: Vec<Turn>,
    stream: bool,
    options: GenerationOptions,
}

#[derive(Serialize)]
struct GenerationOptions {
    num_predict: u32,
}

#[derive(Deserialize)]
struct ChatResponse {
    message: AssistantMessage,
}

#[derive(Deserialize)]
struct AssistantMessage {
    role: String,
    content: String,
}

fn agent() -> &'static ureq::Agent {
    static AGENT: OnceLock<ureq::Agent> = OnceLock::new();
    AGENT.get_or_init(|| {
        ureq::AgentBuilder::new()
            .try_proxy_from_env(false)
            .redirects(0)
            .timeout_connect(Duration::from_secs(3))
            .timeout(Duration::from_secs(120))
            .build()
    })
}

fn response<T: DeserializeOwned>(request: std::result::Result<ureq::Response, ureq::Error>) -> Result<T> {
    let response = match request {
        Ok(response) => response,
        Err(ureq::Error::Status(status, _)) => bail!("Ollama returned HTTP {status}."),
        Err(ureq::Error::Transport(error)) => {
            bail!("Could not reach local Ollama ({:?}). Check that Ollama is running.", error.kind())
        }
    };
    ensure!(response.status() == 200, "Ollama returned HTTP {}.", response.status());
    read_response(response.into_reader())
}

fn read_response<T: DeserializeOwned>(body: impl Read) -> Result<T> {
    let mut bytes = Vec::new();
    body.take((MAX_RESPONSE_BYTES + 1) as u64)
        .read_to_end(&mut bytes)
        .context("Could not read the local Ollama response.")?;
    ensure!(bytes.len() <= MAX_RESPONSE_BYTES, "The Ollama response exceeded the size limit.");
    serde_json::from_slice(&bytes).context("The local Ollama response was not in the expected format.")
}

fn installed_names(installed: InstalledModels) -> Vec<String> {
    let mut names: Vec<_> = installed
        .models
        .into_iter()
        .filter(InstalledModel::is_local)
        .map(|model| model.name)
        .collect();
    names.sort_unstable();
    names.dedup();
    names
}

pub fn models() -> Result<Vec<String>> {
    let installed = response(agent().get(&format!("{OLLAMA_URL}/api/tags")).call())?;
    Ok(installed_names(installed))
}

fn clip(text: &str, max_bytes: usize) -> &str {
    let mut end = text.len().min(max_bytes);
    while !text.is_char_boundary(end) {
        end -= 1;
    }
    &text[..end]
}

fn chat_turn(message: &Message) -> Option<(&'static str, &str)> {
    if !matches!(message.kind.as_str(), "" | "text") {
        return None;
    }
    let role = match message.role.as_str() {
        "user" => "user",
        "bot" | "assistant" => "assistant",
        _ => return None,
    };
    let content = message.text.trim();
    (!content.is_empty()).then_some((role, content))
}

pub(crate) fn prompt(instructions: &str, history: &[Message]) -> Result<Vec<Turn>> {
    let instructions = clip(instructions.trim(), MAX_INSTRUCTIONS_BYTES);
    let mut remaining = MAX_CONTEXT_BYTES - instructions.len();
    let mut history = history.iter().rev().filter_map(chat_turn);
    let (role, content) = history.next().context("Enter a message to send.")?;
    ensure!(role == "user", "The latest chat message must be from you.");
    ensure!(content.len() <= remaining, "This message is too long for the local context limit.");
    remaining -= content.len();

    let mut turns = vec![Turn { role, content: content.to_owned() }];
    for (role, content) in history.take(MAX_CONTEXT_MESSAGES - 1) {
        if content.len() > remaining {
            break;
        }
        remaining -= content.len();
        turns.push(Turn { role, content: content.to_owned() });
    }
    if !instructions.is_empty() {
        turns.push(Turn { role: "system", content: instructions.to_owned() });
    }
    turns.reverse();
    Ok(turns)
}

pub fn prepare_reply(model: &str, instructions: &str, history: &[Message]) -> Result<ChatRequest> {
    Ok(ChatRequest {
        model: model.trim().to_owned(),
        messages: prompt(instructions, history)?,
        stream: false,
        options: GenerationOptions { num_predict: MAX_RESPONSE_TOKENS },
    })
}

pub fn reply(request: ChatRequest) -> Result<String> {
    let model = &request.model;
    ensure!(
        !model.is_empty() && !cloud_name(model) && models()?.iter().any(|name| name == model),
        "Select an installed local Ollama model."
    );
    let chat: ChatResponse = response(agent().post(&format!("{OLLAMA_URL}/api/chat")).send_json(request))?;
    ensure!(chat.message.role == "assistant", "Ollama did not return an assistant message.");
    ensure!(!chat.message.content.trim().is_empty(), "Ollama returned an empty reply.");
    Ok(chat.message.content)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn message(role: &str, kind: &str, text: &str) -> Message {
        Message { role: role.into(), kind: kind.into(), text: text.into(), ..Message::default() }
    }

    #[test]
    fn excludes_cloud_aliases_and_models_with_remote_metadata() {
        let payload = br#"{"models":[{"name":"local:latest"},{"name":"local:latest"},{"name":"cloudy:latest","remote_host":"https://example.invalid"},{"name":"remote-alias:latest","remote_model":"other"},{"name":"sample-cloud:latest"},{"name":"sample:120b-cloud"},{"name":"indirect:latest","model":"sample:cloud"}]}"#;
        let data = read_response(&payload[..]).unwrap();
        assert_eq!(installed_names(data), vec!["local:latest"]);
    }

    #[test]
    fn builds_ordered_conversational_context_and_ignores_traces() {
        let history = [
            message("user", "text", "Question"),
            message("bot", "tool", "Internal trace"),
            message("bot", "text", "Answer"),
            message("assistant", "tool", "Internal trace"),
            message("user", "text", "Follow-up"),
        ];
        let turns = prompt("Instructions", &history).unwrap();
        let roles_and_content: Vec<_> = turns.iter()
            .map(|turn| (turn.role, turn.content.as_str()))
            .collect();
        assert_eq!(roles_and_content, vec![
            ("system", "Instructions"), ("user", "Question"),
            ("assistant", "Answer"), ("user", "Follow-up"),
        ]);
    }

    #[test]
    fn retains_the_latest_user_turn_when_the_previous_turn_is_oversized() {
        let history = [
            message("assistant", "text", &"x".repeat(MAX_CONTEXT_BYTES)),
            message("user", "text", "Newest request"),
        ];
        let turns = prompt("", &history).unwrap();
        assert_eq!(turns.len(), 1);
        assert_eq!(turns[0].content, "Newest request");
    }

    #[test]
    fn rejects_incomplete_requests_and_oversized_responses() {
        let history = [message("assistant", "text", "Previous reply")];
        assert!(prompt("", &history).is_err());
        let history = [message("user", "text", &"x".repeat(MAX_CONTEXT_BYTES + 1))];
        assert!(prompt("", &history).is_err());
        assert!(read_response::<InstalledModels>(std::io::repeat(b' ')).is_err());
        assert_eq!(clip("éclair", 1), "");
    }
}
