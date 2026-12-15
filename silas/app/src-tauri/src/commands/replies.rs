use std::future::Future;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use anyhow::{bail, ensure, Context, Result};
use serde::Serialize;
use serde_json::json;
use silas_ai::agent::{self, AgentEvent, AgentRequest};
use silas_ai::{Action, ConnectedTask, ReplyRequest, ToolCall};
use silas_core::model::{Bot, Chat, Message, Provider, Routine};
use silas_core::skills;
use silas_connectors::builtin::JobsConnector;
use silas_connectors::framework::Connector;
use silas_connectors::{gmail, jobs};
use tauri::{AppHandle, Emitter, State};

use crate::approval::AppApprover;
use crate::dto::{message_view, speaker_prefix, MessageView, ProposedAction, ReplyDelta, ReplyDone, ReplyError, ToolEvent, WorkspaceView};
use crate::host::{AppToolHost, ApplicationBrowser};
use crate::prompt::{system_prompt, SkillAccess};
use crate::state::{find_chat, lock, new_id, new_message, text, AppState, Pending, PendingAction, Res, Shared};

const HISTORY: usize = 40;

fn conversation(message: &Message) -> bool {
    matches!(message.role.as_str(), "user" | "assistant" | "bot")
        && matches!(message.kind.as_str(), "" | "text" | "options")
        && !message.text.trim().is_empty()
}

fn history(chat: &Chat) -> Vec<Message> {
    let messages: Vec<Message> = chat.messages.iter().filter(|m| conversation(m)).cloned().collect();
    messages[messages.len().saturating_sub(HISTORY)..].to_vec()
}

fn title_from(text: &str) -> String {
    let line = text.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut chars = line.chars();
    let mut title: String = chars.by_ref().take(56).collect();
    if chars.next().is_some() {
        title.push('…');
    }
    title
}

fn view(state: &AppState, chat_id: &str, message: &Message) -> MessageView {
    let ws = state.ws();
    let members: Vec<&Bot> = match ws.chats.iter().find(|c| c.id == chat_id) {
        Some(chat) if chat.is_group => ws.bots.iter().collect(),
        _ => Vec::new(),
    };
    message_view(message, &members)
}

fn save_user_message(state: &AppState, chat_id: &str, body: &str) -> Result<Message> {
    let message = new_message("user", body.to_owned());
    let mut ws = state.ws();
    let chat = find_chat(&mut ws, chat_id)?;
    let fresh = !chat.messages.iter().any(conversation);
    if fresh && !chat.is_group && matches!(chat.title.trim(), "" | "New chat") {
        let mut next = chat.clone();
        next.title = title_from(body);
        next.messages.push(message.clone());
        state.store.upsert_chat(&next)?;
        *chat = next;
    } else {
        state.store.append_message(chat_id, &message)?;
        chat.messages.push(message.clone());
    }
    Ok(message)
}

fn last_user_message(state: &AppState, chat_id: &str) -> Result<Message> {
    let mut ws = state.ws();
    let chat = find_chat(&mut ws, chat_id)?;
    chat.messages.iter().rev().find(|m| m.role == "user").cloned().context("Write a message first.")
}

fn begin(state: &Arc<AppState>, chat_id: &str, work: impl Future<Output = ()> + Send + 'static) -> Result<()> {
    let mut replies = lock(&state.replies);
    if replies.get(chat_id).is_some_and(|r| !r.is_finished()) {
        bail!("A reply is already on its way. Stop it or wait for it to finish.");
    }
    let state_for_cleanup = state.clone();
    let id = chat_id.to_owned();
    let handle = tokio::spawn(async move {
        work.await;
        lock(&state_for_cleanup.replies).remove(&id);
        state_for_cleanup.approvals.cancel_chat(&id);
    });
    replies.insert(chat_id.to_owned(), handle.abort_handle());
    Ok(())
}

fn emit_done(app: &AppHandle, done: ReplyDone) {
    let _ = app.emit("reply:done", done);
}

fn emit_error(app: &AppHandle, chat_id: &str, error: String) {
    let _ = app.emit("reply:error", ReplyError { chat_id: chat_id.to_owned(), error });
}

fn device_task(app: AppHandle, state: Arc<AppState>, chat_id: String, task: impl Future<Output = Result<String>> + Send + 'static) -> Result<()> {
    let id = chat_id.clone();
    let worker = state.clone();
    begin(&state, &id, async move {
        match task.await.and_then(|body| worker.append(&chat_id, new_message("app", body))) {
            Ok(message) => {
                let message = view(&worker, &chat_id, &message);
                emit_done(&app, ReplyDone { chat_id, bot_id: None, message: Some(message), actions: Vec::new(), more: false });
            }
            Err(error) => emit_error(&app, &chat_id, text(error)),
        }
    })
}

pub async fn gmail_confirmations() -> Result<String> {
    let auth = gmail::stored()?.context("Connect Gmail in Settings → Connectors first.")?;
    Ok(gmail::confirmations_summary(&gmail::search_confirmations(&auth).await?))
}

pub async fn job_scan(folder: String) -> Result<String> {
    ensure!(!folder.is_empty(), "Choose your job tracker folder in Settings → Connectors first.");
    let scan = ToolCall { id: String::new(), name: "scan".into(), arguments: json!({}) };
    JobsConnector::new(PathBuf::from(folder), true).call(&scan).await
}

fn proposed(action: &PendingAction) -> ProposedAction {
    let mut view = ProposedAction {
        id: action.id.clone(),
        kind: "",
        label: String::new(),
        title: None,
        name: None,
        prompt: None,
        schedule: None,
    };
    match &action.pending {
        Pending::Model(model) => {
            view.label = model.label().to_owned();
            match model {
                Action::CreateChat { title } => {
                    view.kind = "create_chat";
                    view.title = Some(title.clone());
                }
                Action::RenameChat { title } => {
                    view.kind = "rename_chat";
                    view.title = Some(title.clone());
                }
                Action::SaveRoutine { name, prompt, schedule } => {
                    view.kind = "save_routine";
                    view.name = Some(name.clone());
                    view.prompt = Some(prompt.clone());
                    view.schedule = schedule.clone();
                }
            }
        }
        Pending::Connector(task) => {
            view.kind = "use_connector";
            view.label = task.label().to_owned();
        }
    }
    view
}

struct Turn {
    bot: Bot,
    chat_id: String,
    own_chat: bool,
    request: AgentRequest,
}

/// What a turn left for the chat: its text and the changes that still need the person's approval.
struct TurnReply {
    text: String,
    actions: Vec<Action>,
    connected_task: Option<ConnectedTask>,
}

fn turn(state: &AppState, bot: &Bot, chat: &Chat, openai_default: &str) -> Turn {
    let notes = state.store.memory_list(&bot.id).unwrap_or_default();
    let skills = skills::list(&state.data_dir, &bot.id).unwrap_or_default();
    let access = if bot.connection.provider.is_plan() { SkillAccess::Inline } else { SkillAccess::Tools };
    Turn {
        bot: bot.clone(),
        chat_id: chat.id.clone(),
        own_chat: !chat.is_group && chat.bot_id.as_deref() == Some(&bot.id),
        request: AgentRequest {
            connection: bot.connection.clone(),
            instructions: system_prompt(&bot.instructions, &notes, &skills, access),
            history: history(chat),
            session_key: state.session_key(bot.connection.provider),
            openai_default_model: openai_default.to_owned(),
            autonomy: bot.autonomy,
            ..AgentRequest::default()
        },
    }
}

fn emit_tool(app: &AppHandle, chat_id: &str, bot_id: &str, event: AgentEvent) {
    let tool = match event {
        AgentEvent::Delta(text) => {
            let _ = app.emit("reply:delta", ReplyDelta { chat_id, bot_id, text: &text });
            return;
        }
        AgentEvent::ToolStarted { id, name, arguments } => {
            ToolEvent { chat_id, bot_id, id, name, phase: "started", ok: None, preview: None, arguments: Some(arguments) }
        }
        AgentEvent::ToolFinished { id, name, ok, output_preview } => {
            ToolEvent { chat_id, bot_id, id, name, phase: "finished", ok: Some(ok), preview: Some(output_preview), arguments: None }
        }
        AgentEvent::Declined { id, name } => {
            ToolEvent { chat_id, bot_id, id, name, phase: "declined", ok: None, preview: None, arguments: None }
        }
    };
    let _ = app.emit("agent:tool", tool);
}

async fn run_turn(app: &AppHandle, state: &Arc<AppState>, turn: Turn) -> Result<TurnReply> {
    let Turn { bot, chat_id, own_chat, request } = turn;
    let _ = app.emit("reply:delta", ReplyDelta { chat_id: &chat_id, bot_id: &bot.id, text: "" });
    if bot.connection.provider.is_plan() {
        let emitter = app.clone();
        let (id, bot_id) = (chat_id.clone(), bot.id.clone());
        let request = ReplyRequest {
            connection: request.connection,
            instructions: request.instructions,
            history: request.history,
            session_key: request.session_key,
            openai_default_model: request.openai_default_model,
        };
        let reply = silas_ai::reply(request, move |delta| {
            let _ = emitter.emit("reply:delta", ReplyDelta { chat_id: &id, bot_id: &bot_id, text: delta });
        })
        .await?;
        return Ok(TurnReply { text: reply.text, actions: reply.actions, connected_task: reply.connected_task });
    }
    let approver = AppApprover {
        approvals: state.approvals.clone(),
        chat_id: chat_id.clone(),
        bot_id: bot.id.clone(),
        notify: {
            let app = app.clone();
            Box::new(move |request| {
                let _ = app.emit("approval:request", request);
            })
        },
    };
    let emitter = app.clone();
    let (id, bot_id) = (chat_id.clone(), bot.id.clone());
    let browser = Some(state.embedded.get(app, &state.data_dir, &state.store, &bot.id));
    let application = if lock(&state.local).external_browser { ApplicationBrowser::External } else { ApplicationBrowser::Embedded };
    let job_folder = state.ws().job_folder.clone();
    let connectors = match state.connections.hub_for(&state.store, &job_folder, &bot.id).await {
        Ok(hub) => Some(hub),
        Err(error) => {
            eprintln!("Connectors are unavailable this turn: {error:#}");
            None
        }
    };
    let host = AppToolHost { app: app.clone(), state: state.clone(), chat_id, bot, own_chat, browser, application, connectors };
    let outcome = agent::run(request, &host, &approver, move |event| emit_tool(&emitter, &id, &bot_id, event)).await?;
    Ok(TurnReply { text: outcome.text, actions: Vec::new(), connected_task: outcome.connected_task })
}

#[tauri::command]
pub async fn message_send(app: AppHandle, shared: State<'_, Shared>, chat_id: String, text: String) -> Res<MessageView> {
    let state = shared.get()?;
    let body = text.trim().to_owned();
    let saved = if body.is_empty() {
        last_user_message(&state, &chat_id).map_err(crate::state::text)?
    } else {
        save_user_message(&state, &chat_id, &body).map_err(crate::state::text)?
    };
    let reply_view = view(&state, &chat_id, &saved);

    let entry = lock(&state.browsers).get(&chat_id).cloned();
    if let Some(entry) = entry.filter(|e| e.session.accepts_reply(&chat_id, &body)) {
        entry.session.resume();
        emit_done(&app, ReplyDone { chat_id, bot_id: None, message: None, actions: Vec::new(), more: false });
        return Ok(reply_view);
    }
    if gmail::gmail_request(&body) {
        device_task(app, state.clone(), chat_id, gmail_confirmations()).map_err(crate::state::text)?;
        return Ok(reply_view);
    }
    if jobs::scan_request(&body) {
        let folder = state.ws().job_folder.clone();
        device_task(app, state.clone(), chat_id, job_scan(folder)).map_err(crate::state::text)?;
        return Ok(reply_view);
    }

    let next = {
        let ws = state.ws();
        let chat = ws.chats.iter().find(|c| c.id == chat_id).ok_or("This chat no longer exists.")?;
        let bot_id = chat.bot_id.clone().ok_or("This imported chat is read only.")?;
        let bot = ws.bots.iter().find(|b| b.id == bot_id).ok_or("This chat's bot no longer exists.")?;
        turn(&state, bot, chat, &ws.openai_default_model)
    };
    let worker = state.clone();
    let id = chat_id.clone();
    begin(&state, &chat_id, async move {
        let bot_id = next.bot.id.clone();
        match run_turn(&app, &worker, next).await {
            Ok(reply) => finish_bot_reply(&app, &worker, &id, &bot_id, reply),
            Err(error) => emit_error(&app, &id, crate::state::text(error)),
        }
    })
    .map_err(crate::state::text)?;
    Ok(reply_view)
}

fn finish_bot_reply(app: &AppHandle, state: &AppState, chat_id: &str, bot_id: &str, reply: TurnReply) {
    let mut message = None;
    if !reply.text.trim().is_empty() {
        match state.append(chat_id, new_message("assistant", reply.text)) {
            Ok(saved) => message = Some(view(state, chat_id, &saved)),
            Err(error) => return emit_error(app, chat_id, format!("The reply arrived but could not be saved: {error:#}")),
        }
    }
    let mut pending: Vec<PendingAction> =
        reply.actions.into_iter().map(|a| PendingAction { id: new_id(), pending: Pending::Model(a) }).collect();
    if let Some(task) = reply.connected_task {
        pending.push(PendingAction { id: new_id(), pending: Pending::Connector(task) });
    }
    let actions: Vec<ProposedAction> = pending.iter().map(proposed).collect();
    lock(&state.actions).entry(chat_id.to_owned()).or_default().extend(pending);
    emit_done(app, ReplyDone { chat_id: chat_id.to_owned(), bot_id: Some(bot_id.to_owned()), message, actions, more: false });
}

#[tauri::command]
pub async fn group_send(app: AppHandle, shared: State<'_, Shared>, chat_id: String, text: String) -> Res<MessageView> {
    let state = shared.get()?;
    let body = text.trim().to_owned();
    let members: Vec<Bot> = {
        let ws = state.ws();
        let chat = ws.chats.iter().find(|c| c.id == chat_id).ok_or("This chat no longer exists.")?;
        chat.member_ids.iter().filter_map(|id| ws.bots.iter().find(|b| &b.id == id).cloned()).collect()
    };
    if members.is_empty() {
        return Err("Add at least one bot under Members to chat in this group.".into());
    }
    let saved = if body.is_empty() {
        last_user_message(&state, &chat_id).map_err(crate::state::text)?
    } else {
        save_user_message(&state, &chat_id, &body).map_err(crate::state::text)?
    };
    let worker = state.clone();
    let id = chat_id.clone();
    begin(&state, &chat_id, async move {
        let mut skipped = Vec::new();
        let count = members.len();
        for (index, bot) in members.into_iter().enumerate() {
            let next = {
                let ws = worker.ws();
                let Some(chat) = ws.chats.iter().find(|c| c.id == id) else { return };
                turn(&worker, &bot, chat, &ws.openai_default_model)
            };
            let more = index + 1 < count;
            match run_turn(&app, &worker, next).await {
                Ok(reply) if !reply.text.trim().is_empty() => {
                    let stored = format!("{}{}", speaker_prefix(&bot.name), reply.text.trim_start());
                    match worker.append(&id, new_message("assistant", stored)) {
                        Ok(saved) => {
                            let message = Some(view(&worker, &id, &saved));
                            emit_done(&app, ReplyDone { chat_id: id.clone(), bot_id: Some(bot.id.clone()), message, actions: Vec::new(), more });
                        }
                        Err(error) => return emit_error(&app, &id, crate::state::text(error)),
                    }
                }
                Ok(_) => emit_done(&app, ReplyDone { chat_id: id.clone(), bot_id: Some(bot.id.clone()), message: None, actions: Vec::new(), more }),
                Err(error) => {
                    skipped.push(format!("{}: {error:#}", bot.name));
                    emit_done(&app, ReplyDone { chat_id: id.clone(), bot_id: Some(bot.id.clone()), message: None, actions: Vec::new(), more });
                }
            }
        }
        if !skipped.is_empty() {
            emit_error(&app, &id, format!("Some members could not reply. {}", skipped.join(" · ")));
        }
    })
    .map_err(crate::state::text)?;
    Ok(view(&state, &chat_id, &saved))
}

#[tauri::command]
pub async fn reply_stop(shared: State<'_, Shared>, chat_id: String) -> Res<()> {
    let state = shared.get()?;
    if let Some(handle) = lock(&state.replies).remove(&chat_id) {
        handle.abort();
    }
    state.approvals.cancel_chat(&chat_id);
    Ok(())
}

#[tauri::command]
pub async fn approval_resolve(shared: State<'_, Shared>, request_id: String, approve: bool) -> Res<()> {
    shared.get()?.approvals.resolve(&request_id, approve).map_err(text)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionOutcome {
    workspace: WorkspaceView,
    message: Option<MessageView>,
    open_chat_id: Option<String>,
}

#[tauri::command]
pub async fn actions_resolve(
    app: AppHandle,
    shared: State<'_, Shared>,
    chat_id: String,
    action_id: String,
    approve: bool,
) -> Res<ActionOutcome> {
    let state = shared.get()?;
    let action = {
        let mut all = lock(&state.actions);
        let list = all.get_mut(&chat_id).ok_or("This request was already handled.")?;
        let index = list.iter().position(|a| a.id == action_id).ok_or("This request was already handled.")?;
        list.remove(index)
    };
    let outcome = |state: &AppState, message: Option<Message>, open_chat_id: Option<String>| ActionOutcome {
        message: message.map(|m| view(state, &chat_id, &m)),
        workspace: state.view(&state.ws()),
        open_chat_id,
    };
    if !approve {
        return Ok(outcome(&state, None, None));
    }
    match action.pending {
        Pending::Connector(task) => {
            let folder = state.ws().job_folder.clone();
            let data_dir = state.data_dir.clone();
            let work = async move {
                match task {
                    ConnectedTask::GmailConfirmations => gmail_confirmations().await,
                    ConnectedTask::JobScan => job_scan(folder).await,
                    ConnectedTask::LinkedInJobs | ConnectedTask::SeekJobs => {
                        let (site, url) = silas_browser::ACCOUNT_SITES[usize::from(task == ConnectedTask::SeekJobs)];
                        silas_browser::open_account_site(url, &data_dir.join("browser-profile"))?;
                        Ok(format!("Opened {site} in Chrome. Sign in there once; the app reuses that profile."))
                    }
                }
            };
            device_task(app, state.clone(), chat_id.clone(), work).map_err(text)?;
            Ok(outcome(&state, None, None))
        }
        Pending::Model(model) => {
            let (message, open) = apply_model_action(&state, &chat_id, model).map_err(text)?;
            Ok(outcome(&state, Some(message), open))
        }
    }
}

fn apply_model_action(state: &AppState, chat_id: &str, action: Action) -> Result<(Message, Option<String>)> {
    let bot = {
        let ws = state.ws();
        let chat = ws.chats.iter().find(|c| c.id == chat_id).context("This chat no longer exists.")?;
        let bot_id = chat.bot_id.clone().context("Only a bot's own chat can apply app actions.")?;
        ws.bots.iter().find(|b| b.id == bot_id).context("This chat's bot no longer exists.")?.clone()
    };
    ensure!(
        bot.connection.provider != Provider::Ollama && bot.connection.workspace_actions,
        "App actions are turned off for this bot."
    );
    let applied = apply_action(state, chat_id, &bot.id, action)?;
    let message = state.append(chat_id, new_message("app", applied.note))?;
    Ok((message, applied.opened))
}

pub struct Applied {
    pub note: String,
    pub opened: Option<String>,
}

/// Creates a chat for the bot, renames `chat_id` or saves a paused routine for the bot.
pub fn apply_action(state: &AppState, chat_id: &str, bot_id: &str, action: Action) -> Result<Applied> {
    let mut ws = state.ws();
    ensure!(ws.bots.iter().any(|b| b.id == bot_id), "This chat's bot no longer exists.");
    let mut opened = None;
    let note = match action {
        Action::CreateChat { title } => {
            let created = Chat { id: new_id(), title: title.clone(), bot_id: Some(bot_id.to_owned()), ..Chat::default() };
            state.store.upsert_chat(&created)?;
            opened = Some(created.id.clone());
            ws.chats.push(created);
            format!("Created the chat “{title}”.")
        }
        Action::RenameChat { title } => {
            let target = find_chat(&mut ws, chat_id)?;
            let mut next = target.clone();
            next.title = title.clone();
            state.store.upsert_chat(&next)?;
            *target = next;
            format!("Renamed this chat to “{title}”.")
        }
        Action::SaveRoutine { name, prompt, schedule } => {
            let before = ws.routines.clone();
            ws.routines.push(Routine {
                id: new_id(),
                name: name.clone(),
                prompt,
                bot_id: Some(bot_id.to_owned()),
                schedule: schedule.map_or(serde_json::Value::Null, |s| json!({ "suggested": s })),
                was_enabled: false,
                created_here: true,
            });
            if let Err(error) = state.store.save(&ws) {
                ws.routines = before;
                return Err(error);
            }
            format!("Saved the paused routine “{name}”.")
        }
    };
    Ok(Applied { note, opened })
}

const ATTACHMENT_LIMIT: usize = 32 * 1024;

pub fn attachment(path: &Path) -> Result<String> {
    let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("File");
    ensure!(path.is_file(), "File is no longer available.");
    let text_like = matches!(
        path.extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase).as_deref(),
        Some("md" | "txt" | "markdown" | "csv" | "json")
    );
    if !text_like {
        return Ok(format!("File reference: {name} (contents not included)"));
    }
    let mut bytes = Vec::new();
    std::fs::File::open(path)?.take(ATTACHMENT_LIMIT as u64 + 1).read_to_end(&mut bytes)?;
    ensure!(bytes.len() <= ATTACHMENT_LIMIT, "Choose a text file of 32 KiB or less.");
    Ok(format!("{name}\n\n{}", std::str::from_utf8(&bytes).context("This file is not UTF-8 text.")?))
}

#[tauri::command]
pub async fn attachment_read(path: String) -> Res<String> {
    attachment(Path::new(&path)).map_err(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn titles_come_from_the_first_line_of_words_and_are_bounded() {
        assert_eq!(title_from("  plan   my\nweek "), "plan my week");
        let long = "word ".repeat(30);
        assert!(title_from(&long).ends_with('…'));
        assert_eq!(title_from(&long).chars().count(), 57);
    }

    #[test]
    fn text_files_are_included_and_other_files_are_references() {
        let dir = tempfile::tempdir().unwrap();
        let page = dir.path().join("tasks.MD");
        let pdf = dir.path().join("report.pdf");
        std::fs::write(&page, "Review notes").unwrap();
        std::fs::write(&pdf, [0xff]).unwrap();
        assert_eq!(attachment(&page).unwrap(), "tasks.MD\n\nReview notes");
        assert!(attachment(&pdf).unwrap().contains("contents not included"));
        std::fs::write(&page, vec![b'a'; ATTACHMENT_LIMIT + 1]).unwrap();
        assert!(attachment(&page).is_err());
    }

    #[test]
    fn history_keeps_recent_conversation_messages_only() {
        let mut chat = Chat::default();
        chat.messages.push(new_message("app", "Renamed".into()));
        for i in 0..50 {
            chat.messages.push(new_message(if i % 2 == 0 { "user" } else { "assistant" }, format!("m{i}")));
        }
        let kept = history(&chat);
        assert_eq!(kept.len(), HISTORY);
        assert_eq!(kept.last().unwrap().text, "m49");
        assert!(kept.iter().all(|m| m.role != "app"));
    }
}
