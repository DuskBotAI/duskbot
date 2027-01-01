use std::sync::Arc;

use async_trait::async_trait;
use silas_ai::{Approver, ToolCall, ToolSpec};
use tauri::{AppHandle, Emitter};

use crate::apps::AppTools;
use crate::approval::{AppApprover, ApprovalRequest};
use crate::sign_in::SignIns;
use crate::state::{lock, AppState};

/// Asks the person in the routine's chat, as a normal turn does, and also calls `on_wait` when the
/// run stops to ask and `on_answer` when it goes on, because nobody may be watching.
pub struct RoutineApprover {
    inner: AppApprover,
    state: Arc<AppState>,
    on_answer: Box<dyn Fn() + Send + Sync>,
}

impl RoutineApprover {
    #[allow(clippy::too_many_arguments)]
    pub fn new(app: &AppHandle, state: &Arc<AppState>, chat_id: &str, bot_id: &str, apps: Option<Arc<AppTools>>, sign_ins: SignIns, use_rules: bool, on_wait: impl Fn(&ApprovalRequest) + Send + Sync + 'static, on_answer: impl Fn() + Send + Sync + 'static) -> Self {
        let notify = {
            let (app, state) = (app.clone(), state.clone());
            Box::new(move |request: ApprovalRequest| {
                lock(&state.routines.waiting).insert(request.call_id.clone(), request.clone());
                on_wait(&request);
                let _ = app.emit("approval:request", request);
            })
        };
        let inner = AppApprover { approvals: state.approvals.clone(), chat_id: chat_id.to_owned(), bot_id: bot_id.to_owned(), apps, sign_ins: Some(sign_ins), rules: use_rules.then(|| state.store.clone()), notify };
        Self { inner, state: state.clone(), on_answer: Box::new(on_answer) }
    }
}

#[async_trait]
impl Approver for RoutineApprover {
    async fn approve(&self, call: &ToolCall, spec: &ToolSpec) -> bool {
        let answer = self.inner.approve(call, spec).await;
        if lock(&self.state.routines.waiting).remove(&call.id).is_some() {
            (self.on_answer)();
        }
        answer
    }
}
