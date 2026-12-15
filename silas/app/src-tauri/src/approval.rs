use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use anyhow::{Context, Result};
use async_trait::async_trait;
use serde::Serialize;
use serde_json::Value;
use silas_ai::{Approver, Risk, ToolCall, ToolSpec};
use tokio::sync::oneshot;

use crate::state::{lock, new_id};

struct Waiting {
    chat_id: String,
    answer: oneshot::Sender<bool>,
}

/// Tool calls waiting for the person's answer, by request id.
#[derive(Default)]
pub struct Approvals(Mutex<HashMap<String, Waiting>>);

impl Approvals {
    fn ask(&self, chat_id: &str) -> (String, oneshot::Receiver<bool>) {
        let (answer, receiver) = oneshot::channel();
        let request_id = new_id();
        lock(&self.0).insert(request_id.clone(), Waiting { chat_id: chat_id.to_owned(), answer });
        (request_id, receiver)
    }

    pub fn resolve(&self, request_id: &str, approve: bool) -> Result<()> {
        let waiting = lock(&self.0).remove(request_id).context("This step was already answered or the reply stopped.")?;
        waiting.answer.send(approve).ok().context("This reply stopped before the step could run.")
    }

    /// Declines everything the chat's turn is still waiting on.
    pub fn cancel_chat(&self, chat_id: &str) {
        lock(&self.0).retain(|_, waiting| waiting.chat_id != chat_id);
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApprovalRequest {
    pub request_id: String,
    pub call_id: String,
    pub chat_id: String,
    pub bot_id: String,
    pub tool: String,
    pub arguments: Value,
    pub risk: Risk,
}

pub struct AppApprover {
    pub approvals: Arc<Approvals>,
    pub chat_id: String,
    pub bot_id: String,
    pub notify: Box<dyn Fn(ApprovalRequest) + Send + Sync>,
}

#[async_trait]
impl Approver for AppApprover {
    async fn approve(&self, call: &ToolCall, spec: &ToolSpec) -> bool {
        let (request_id, answer) = self.approvals.ask(&self.chat_id);
        (self.notify)(ApprovalRequest {
            request_id,
            call_id: call.id.clone(),
            chat_id: self.chat_id.clone(),
            bot_id: self.bot_id.clone(),
            tool: call.name.clone(),
            arguments: call.arguments.clone(),
            risk: spec.risk,
        });
        answer.await.unwrap_or(false)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn approver(approvals: &Arc<Approvals>, chat_id: &str) -> (AppApprover, tokio::sync::mpsc::UnboundedReceiver<ApprovalRequest>) {
        let (sender, requests) = tokio::sync::mpsc::unbounded_channel();
        let approver = AppApprover {
            approvals: approvals.clone(),
            chat_id: chat_id.into(),
            bot_id: "bot".into(),
            notify: Box::new(move |request| {
                let _ = sender.send(request);
            }),
        };
        (approver, requests)
    }

    fn call() -> (ToolCall, ToolSpec) {
        let call = ToolCall { id: "call-1".into(), name: "rename_chat".into(), arguments: json!({ "title": "Plan" }) };
        let spec = ToolSpec { name: "rename_chat".into(), description: String::new(), parameters: json!({}), risk: Risk::Risky };
        (call, spec)
    }

    #[tokio::test]
    async fn the_answer_for_the_request_id_reaches_the_waiting_call() {
        let approvals = Arc::new(Approvals::default());
        for approve in [true, false] {
            let (approver, mut requests) = approver(&approvals, "chat");
            let (call, spec) = call();
            let waiting = tokio::spawn(async move { approver.approve(&call, &spec).await });
            let request = requests.recv().await.unwrap();
            assert_eq!((request.call_id.as_str(), request.tool.as_str(), request.risk), ("call-1", "rename_chat", Risk::Risky));
            assert_eq!(request.arguments["title"], "Plan");
            assert!(approvals.resolve("someone-else", true).is_err());
            approvals.resolve(&request.request_id, approve).unwrap();
            assert_eq!(waiting.await.unwrap(), approve);
            assert!(approvals.resolve(&request.request_id, approve).is_err(), "a request is answered once");
        }
    }

    #[tokio::test]
    async fn stopping_a_chat_declines_only_its_own_requests() {
        let approvals = Arc::new(Approvals::default());
        let (stopped, mut stopped_requests) = approver(&approvals, "stopped");
        let (other, mut other_requests) = approver(&approvals, "other");
        let (call, spec) = call();
        let (call2, spec2) = (call.clone(), spec.clone());
        let first = tokio::spawn(async move { stopped.approve(&call, &spec).await });
        let second = tokio::spawn(async move { other.approve(&call2, &spec2).await });
        stopped_requests.recv().await.unwrap();
        let kept = other_requests.recv().await.unwrap();
        approvals.cancel_chat("stopped");
        assert!(!first.await.unwrap());
        approvals.resolve(&kept.request_id, true).unwrap();
        assert!(second.await.unwrap());
    }
}
