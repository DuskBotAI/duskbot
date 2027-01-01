use std::sync::Mutex;

use anyhow::Result;
use async_trait::async_trait;
use serde_json::{json, Value};
use silas_ai::{Effect, Risk, ToolCall, ToolHost, ToolOutput, ToolSpec};

use super::run::clip;
use crate::state::lock;

pub const TOOL: &str = "routine_blocked";
const NEEDS_CHARS: usize = 240;

/// The tools of a routine's run, with one that ends it honestly when only the person can unblock it.
pub struct RoutineHost<'a> {
    inner: &'a dyn ToolHost,
    needs: Mutex<Option<String>>,
}

impl<'a> RoutineHost<'a> {
    pub fn new(inner: &'a dyn ToolHost) -> Self {
        Self { inner, needs: Mutex::default() }
    }

    /// What the bot said the person must do before the routine can work.
    pub fn needs(&self) -> Option<String> {
        lock(&self.needs).clone()
    }

    fn block(&self, arguments: &Value) -> String {
        let needs = clip(arguments["needs"].as_str().unwrap_or_default(), NEEDS_CHARS);
        *lock(&self.needs) = Some(if needs.is_empty() { "Open the routine's chat to see what stopped it.".to_owned() } else { needs });
        "Noted; the person is told. Stop here: use no more tools, and end with a short reply that gives what you did find and what is missing.".to_owned()
    }
}

fn spec() -> ToolSpec {
    ToolSpec {
        name: TOOL.into(),
        description: "Say that this run can't do its task until the person does something: a captcha, a sign-in that wasn't finished, a connection that needs signing in, a missing file or permission. The run is recorded as failed and the person is told.".into(),
        parameters: json!({
            "type": "object",
            "properties": { "needs": { "type": "string", "description": "What the person must do, in one short sentence, such as \"Reconnect Google in Settings > Connectors\"." } },
            "required": ["needs"],
            "additionalProperties": false
        }),
        risk: Risk::Safe,
    }
}

#[async_trait]
impl ToolHost for RoutineHost<'_> {
    fn specs(&self) -> Vec<ToolSpec> {
        let mut specs = self.inner.specs();
        specs.push(spec());
        specs
    }

    async fn call(&self, call: &ToolCall) -> Result<String> {
        if call.name == TOOL {
            return Ok(self.block(&call.arguments));
        }
        self.inner.call(call).await
    }

    async fn output(&self, call: &ToolCall) -> Result<ToolOutput> {
        if call.name == TOOL {
            return Ok(self.block(&call.arguments).into());
        }
        self.inner.output(call).await
    }

    fn may_retry(&self, call: &ToolCall) -> bool {
        self.inner.may_retry(call)
    }

    fn always_asks(&self, call: &ToolCall) -> bool {
        call.name != TOOL && self.inner.always_asks(call)
    }

    fn effect(&self, call: &ToolCall) -> Effect {
        if call.name == TOOL { Effect::Other } else { self.inner.effect(call) }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct NoTools;

    #[async_trait]
    impl ToolHost for NoTools {
        fn specs(&self) -> Vec<ToolSpec> {
            Vec::new()
        }
        async fn call(&self, call: &ToolCall) -> Result<String> {
            Ok(format!("ran {}", call.name))
        }
        fn always_asks(&self, _: &ToolCall) -> bool {
            true
        }
    }

    #[tokio::test]
    async fn a_blocked_run_keeps_what_the_person_must_do_and_never_asks_for_approval() {
        let host = RoutineHost::new(&NoTools);
        let call = |name: &str, arguments: Value| ToolCall { id: "c".into(), name: name.into(), arguments };
        assert_eq!(host.output(&call("files_list", json!({}))).await.unwrap().text, "ran files_list");
        assert_eq!(host.needs(), None);
        let blocked = call(TOOL, json!({ "needs": " Reconnect Google\nin Settings " }));
        assert!(!host.always_asks(&blocked) && host.always_asks(&call("files_list", json!({}))));
        assert!(host.output(&blocked).await.unwrap().text.contains("Stop here"));
        assert_eq!(host.needs().as_deref(), Some("Reconnect Google in Settings"));
        host.output(&call(TOOL, json!({}))).await.unwrap();
        assert!(host.needs().unwrap().contains("routine's chat"));
    }
}
