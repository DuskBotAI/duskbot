//! The multi-step agent turn: model, tool calls, approvals, results, model again.
mod wire;
#[cfg(test)]
mod tests;

use std::collections::HashMap;

use anyhow::{bail, Result};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use silas_core::model::{Autonomy, BotConnection, Message, Provider};

use crate::{
    engine::{self, ReplyRequest},
    ollama,
    provider::{self, connector_request, ConnectedTask, BROWSER_NOTE, DEVICE_NOTE},
    tools::{needs_approval, Approver, Risk, ToolCall, ToolHost, ToolSpec},
};
use wire::{Conversation, ModelCall, ToolResult};

pub const DEFAULT_MAX_STEPS: usize = 12;
pub const MAX_TOOL_OUTPUT_BYTES: usize = 16 * 1024;
pub const DECLINED_OUTPUT: &str = "The user declined this step.";
const MAX_CALLS_PER_STEP: usize = 16;
const PREVIEW_BYTES: usize = 300;
const CLIPPED_NOTE: &str = "\n[Output clipped at 16 KiB.]";
const CONNECTOR_TOOL: &str = "use_connector";
const BROWSER_OPEN: &str = "browser_open";

#[derive(Clone, Debug, Deserialize)]
#[serde(default)]
pub struct AgentRequest {
    pub connection: BotConnection,
    /// The bot's instructions; the agent adds the note about the app's device connections.
    pub instructions: String,
    pub history: Vec<Message>,
    /// A key the user entered for this session only; it takes precedence over the keychain.
    pub session_key: Option<String>,
    /// Used when an OpenAI bot has no model of its own.
    pub openai_default_model: String,
    pub autonomy: Autonomy,
    /// The most model requests in one turn; a turn still asking for tools at the limit ends with a note.
    pub max_steps: usize,
}

impl Default for AgentRequest {
    fn default() -> Self {
        Self {
            connection: BotConnection::default(),
            instructions: String::new(),
            history: Vec::new(),
            session_key: None,
            openai_default_model: String::new(),
            autonomy: Autonomy::default(),
            max_steps: DEFAULT_MAX_STEPS,
        }
    }
}

/// Emitted in the order things happen. The `Delta`s of a turn concatenate to the outcome's text
/// before the connector marker is removed and the text trimmed.
#[derive(Clone, Debug, PartialEq)]
pub enum AgentEvent {
    Delta(String),
    ToolStarted { id: String, name: String, arguments: Value },
    ToolFinished { id: String, name: String, ok: bool, output_preview: String },
    Declined { id: String, name: String },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StepStatus {
    Done,
    Failed,
    Declined,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct ToolStep {
    pub id: String,
    pub name: String,
    /// The call's arguments, or the raw text the model sent when it was not a JSON object.
    pub arguments: Value,
    pub status: StepStatus,
    /// What the model was told, clipped to [`MAX_TOOL_OUTPUT_BYTES`].
    pub output: String,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct AgentOutcome {
    pub text: String,
    pub steps: Vec<ToolStep>,
    pub connected_task: Option<ConnectedTask>,
}

/// Runs one bot turn. API and Ollama connections get native tool calling; subscription connections
/// reply through [`engine::reply`] without tools.
pub async fn run(
    req: AgentRequest,
    host: &dyn ToolHost,
    approver: &dyn Approver,
    mut on_event: impl FnMut(AgentEvent) + Send,
) -> Result<AgentOutcome> {
    let AgentRequest { connection, instructions, history, session_key, openai_default_model, autonomy, max_steps } = req;
    if connection.provider.is_plan() {
        let request = ReplyRequest { connection, instructions, history, session_key, openai_default_model };
        let reply = engine::reply(request, |delta| on_event(AgentEvent::Delta(delta.to_owned()))).await?;
        return Ok(AgentOutcome { text: reply.text, steps: Vec::new(), connected_task: reply.connected_task });
    }
    let specs = with_connector_tool(host.specs());
    let browser = drives_browser(&specs);
    let instructions = format!("{}\n\n{}", instructions.trim(), if browser { BROWSER_NOTE } else { DEVICE_NOTE });
    let model = connection.effective_model(&openai_default_model).clone();
    let conversation = if connection.provider == Provider::Ollama {
        Conversation::ollama(ollama::OLLAMA_URL, &model, &instructions, &history, &specs).await?
    } else {
        let mut conversation = Conversation::api(&connection, &model, &instructions, &history, &specs, None)?;
        conversation.key = provider::resolve_key(connection.provider, session_key).await?;
        conversation
    };
    drive(conversation, Policy::new(autonomy, max_steps, specs), host, approver, &mut on_event).await
}

fn drives_browser(specs: &[ToolSpec]) -> bool {
    specs.iter().any(|spec| spec.name == BROWSER_OPEN)
}

fn with_connector_tool(mut specs: Vec<ToolSpec>) -> Vec<ToolSpec> {
    if !specs.iter().any(|spec| spec.name == CONNECTOR_TOOL) {
        specs.push(connector_spec(drives_browser(&specs)));
    }
    specs
}

/// With a browser of its own the bot searches LinkedIn and SEEK there, so those two are not offered.
fn connector_spec(browser: bool) -> ToolSpec {
    let (description, tasks) = if browser {
        ("Use for requests needing Gmail application confirmations or a job scan. The app asks the user and starts it after your reply.", json!(["gmail_confirmations", "job_scan"]))
    } else {
        (
            "Use for requests needing Gmail application confirmations, a job scan, LinkedIn Jobs, or SEEK Jobs. The app asks the user and starts it after your reply.",
            json!(["gmail_confirmations", "job_scan", "linked_in_jobs", "seek_jobs"]),
        )
    };
    ToolSpec {
        name: CONNECTOR_TOOL.into(),
        description: description.into(),
        parameters: json!({
            "type": "object",
            "properties": {"task": {"type": "string", "enum": tasks}},
            "required": ["task"],
            "additionalProperties": false
        }),
        risk: Risk::Safe,
    }
}

struct Policy {
    autonomy: Autonomy,
    max_steps: usize,
    specs: Vec<ToolSpec>,
    builtin_connector: bool,
    browser: bool,
}

impl Policy {
    fn new(autonomy: Autonomy, max_steps: usize, specs: Vec<ToolSpec>) -> Self {
        let browser = drives_browser(&specs);
        let builtin_connector = specs.iter().any(|spec| *spec == connector_spec(browser));
        Self { autonomy, max_steps: max_steps.max(1), specs, builtin_connector, browser }
    }
}

/// The turn's text so far, kept equal to the concatenated `Delta` events.
struct Transcript<'a, F: FnMut(AgentEvent)> {
    text: String,
    on_event: &'a mut F,
}

impl<F: FnMut(AgentEvent)> Transcript<'_, F> {
    fn push(&mut self, delta: &str) {
        self.text.push_str(delta);
        (self.on_event)(AgentEvent::Delta(delta.to_owned()));
    }

    fn emit(&mut self, event: AgentEvent) {
        (self.on_event)(event);
    }
}

async fn drive<F: FnMut(AgentEvent) + Send>(
    mut conversation: Conversation,
    policy: Policy,
    host: &dyn ToolHost,
    approver: &dyn Approver,
    on_event: &mut F,
) -> Result<AgentOutcome> {
    let mut transcript = Transcript { text: String::new(), on_event };
    let mut steps = Vec::new();
    let mut failed: HashMap<String, String> = HashMap::new();
    let mut connected_task = None;
    let max_steps = policy.max_steps;
    for step in 1..=max_steps {
        let separate = !transcript.text.is_empty();
        let mut begun = false;
        let turn = conversation
            .step(&mut |delta: &str| {
                if separate && !begun {
                    transcript.push("\n\n");
                }
                begun = true;
                transcript.push(delta);
            })
            .await?;
        if turn.calls.is_empty() {
            break;
        }
        if step == max_steps {
            let separator = if transcript.text.is_empty() { "" } else { "\n\n" };
            transcript.push(&format!(
                "{separator}I stopped after {max_steps} steps before finishing. Send a message if you want me to continue."
            ));
            break;
        }
        let mut results = Vec::with_capacity(turn.calls.len());
        for (position, call) in turn.calls.iter().enumerate() {
            let key = call_key(call);
            let (step, ok) = if position >= MAX_CALLS_PER_STEP {
                skipped(call, &mut transcript)
            } else if let Some(earlier) = failed.get(&key) {
                repeated(call, earlier, &mut transcript)
            } else {
                let ran = run_call(call, &policy, host, approver, &mut transcript, &mut connected_task).await;
                if ran.0.status == StepStatus::Failed {
                    failed.insert(key, ran.0.output.clone());
                }
                ran
            };
            results.push(ToolResult { id: step.id.clone(), name: step.name.clone(), output: step.output.clone(), ok });
            steps.push(step);
        }
        conversation.record(&turn, &results);
    }
    let mut text = transcript.text;
    let marker = connector_request(&mut text).filter(|task| !(policy.browser && task.is_job_site()));
    let connected_task = connected_task.or(marker);
    if text.trim().is_empty() && steps.is_empty() && connected_task.is_none() {
        bail!("The provider returned an empty reply.");
    }
    Ok(AgentOutcome { text: text.trim().to_owned(), steps, connected_task })
}

fn finished<F: FnMut(AgentEvent)>(
    transcript: &mut Transcript<'_, F>,
    call: ToolCall,
    status: StepStatus,
    output: String,
) -> (ToolStep, bool) {
    let output = clip_output(output);
    let ok = status == StepStatus::Done;
    if status == StepStatus::Declined {
        transcript.emit(AgentEvent::Declined { id: call.id.clone(), name: call.name.clone() });
    } else {
        transcript.emit(AgentEvent::ToolFinished {
            id: call.id.clone(),
            name: call.name.clone(),
            ok,
            output_preview: ollama::clip(&output, PREVIEW_BYTES).to_owned(),
        });
    }
    (ToolStep { id: call.id, name: call.name, arguments: call.arguments, status, output }, ok)
}

fn started<F: FnMut(AgentEvent)>(transcript: &mut Transcript<'_, F>, call: &ToolCall) {
    transcript.emit(AgentEvent::ToolStarted { id: call.id.clone(), name: call.name.clone(), arguments: call.arguments.clone() });
}

fn skipped<F: FnMut(AgentEvent)>(call: &ModelCall, transcript: &mut Transcript<'_, F>) -> (ToolStep, bool) {
    let call = ToolCall { id: call.id.clone(), name: call.name.clone(), arguments: arguments_of(call) };
    started(transcript, &call);
    let output = format!("Skipped: at most {MAX_CALLS_PER_STEP} tool calls run in one step.");
    finished(transcript, call, StepStatus::Failed, output)
}

fn call_key(call: &ModelCall) -> String {
    let arguments = match &call.arguments {
        Ok(value) => value.to_string(),
        Err(raw) => raw.clone(),
    };
    format!("{}\u{0}{arguments}", call.name)
}

fn repeated<F: FnMut(AgentEvent)>(call: &ModelCall, earlier: &str, transcript: &mut Transcript<'_, F>) -> (ToolStep, bool) {
    let call = ToolCall { id: call.id.clone(), name: call.name.clone(), arguments: arguments_of(call) };
    started(transcript, &call);
    let output = format!(
        "Not run: this exact call already failed in this reply ({earlier}). Repeating it won't help. \
         Try something different, or tell the person what is missing."
    );
    finished(transcript, call, StepStatus::Failed, output)
}

fn arguments_of(call: &ModelCall) -> Value {
    match &call.arguments {
        Ok(value) => value.clone(),
        Err(raw) => Value::String(ollama::clip(raw, MAX_TOOL_OUTPUT_BYTES).to_owned()),
    }
}

async fn run_call<F: FnMut(AgentEvent) + Send>(
    model_call: &ModelCall,
    policy: &Policy,
    host: &dyn ToolHost,
    approver: &dyn Approver,
    transcript: &mut Transcript<'_, F>,
    connected_task: &mut Option<ConnectedTask>,
) -> (ToolStep, bool) {
    let call = ToolCall { id: model_call.id.clone(), name: model_call.name.clone(), arguments: arguments_of(model_call) };
    let Some(spec) = policy.specs.iter().find(|spec| spec.name == call.name) else {
        started(transcript, &call);
        let output = format!("There is no tool named \"{}\". Use only the tools provided.", ollama::clip(&call.name, 100));
        return finished(transcript, call, StepStatus::Failed, output);
    };
    if model_call.arguments.is_err() {
        started(transcript, &call);
        let output = "The arguments were not a valid JSON object, so the tool did not run. Call it again with valid JSON.";
        return finished(transcript, call, StepStatus::Failed, output.into());
    }
    if policy.builtin_connector && call.name == CONNECTOR_TOOL {
        started(transcript, &call);
        let (status, output) = request_connection(&call.arguments, policy.browser, connected_task);
        return finished(transcript, call, status, output);
    }
    if needs_approval(policy.autonomy, spec.risk) && !approver.approve(&call, spec).await {
        return finished(transcript, call, StepStatus::Declined, DECLINED_OUTPUT.into());
    }
    started(transcript, &call);
    match host.call(&call).await {
        Ok(output) => finished(transcript, call, StepStatus::Done, output),
        Err(error) => finished(transcript, call, StepStatus::Failed, format!("The tool failed: {error:#}")),
    }
}

fn request_connection(arguments: &Value, browser: bool, connected_task: &mut Option<ConnectedTask>) -> (StepStatus, String) {
    let Ok(task) = serde_json::from_value::<ConnectedTask>(arguments["task"].clone()) else {
        return (StepStatus::Failed, "Unknown connection task.".into());
    };
    if browser && task.is_job_site() {
        return (StepStatus::Failed, format!("You have your own browser: open {} with browser_open and search there yourself.", task.site_url().unwrap_or_default()));
    }
    match connected_task {
        Some(existing) if *existing != task => (StepStatus::Failed, "Only one connection can start per reply.".into()),
        _ => {
            *connected_task = Some(task);
            (StepStatus::Done, format!("The app will offer \"{}\" to the user after your reply.", task.label()))
        }
    }
}

fn clip_output(output: String) -> String {
    if output.len() <= MAX_TOOL_OUTPUT_BYTES {
        return output;
    }
    let mut clipped = ollama::clip(&output, MAX_TOOL_OUTPUT_BYTES - CLIPPED_NOTE.len()).to_owned();
    clipped.push_str(CLIPPED_NOTE);
    clipped
}
