//! Bot replies from Ollama, cloud APIs and subscription CLIs, plus API keys and model lists.
pub mod engine;
mod http;
pub mod keys;
pub mod models;
pub mod ollama;
pub mod provider;
mod stream;
pub mod subscription;

pub use engine::{reply, ReplyRequest};
pub use provider::{Action, ConnectedTask, KeyCheckOutcome, Reply};
