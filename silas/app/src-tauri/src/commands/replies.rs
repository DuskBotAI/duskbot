use std::future::Future;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use anyhow::{bail, ensure, Context, Result};
use serde::Serialize;
use serde_json::json;
use silas_ai::agent::{self, AgentEvent, AgentRequest};
use silas_ai::{Action, ConnectedTask, ReplyRequest, ToolCall};
use silas_core::model::{Attachment, Bot, Chat, Message, Provider, Routine};
use silas_browser::AccountBrowser;
use silas_core::skills;
use silas_connectors::builtin::JobsConnector;
use silas_connectors::framework::Connector;
use silas_connectors::{gmail, jobs};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_opener::OpenerExt;

use crate::approval::AppApprover;
use crate::attachments;
use crate::dto::{message_view, AttachmentView, MessageView, ProposedAction, ReplyDelta, ReplyDone, ReplyError, ToolEvent, WorkspaceView};
use crate::host::{AppToolHost, ApplicationBrowser};
use crate::local_settings::{LocalSettings, SiteBrowser};
use crate::prompt::{system_prompt, SkillAccess};
use crate::tool_lessons::with_note;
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

pub(crate) fn view(state: &AppState, chat_id: &str, message: &Message) -> MessageView {
    let ws = state.ws();
    let members: Vec<&Bot> = match ws.chats.iter().find(|c| c.id == chat_id) {
        Some(chat) if chat.is_group => ws.bots.iter().collect(),
        _ => Vec::new(),
    };
    message_view(message, &members)
}

/// Takes the staged attachments a send names; an id that was not staged is an error.
pub(crate) fn take_staged(state: &AppState, ids: &[String]) -> Result<Vec<Attachment>> {
    let mut staged = lock(&state.staged);
    ensure!(ids.iter().all(|id| staged.contains_key(id)), "An attached file is no longer available. Attach it again.");
    Ok(ids.iter().filter_map(|id| staged.remove(id)).collect())
}

/// Saves the person's message, or returns their last one to answer again when they send nothing.
pub(crate) fn save_or_resend(state: &AppState, chat_id: &str, body: &str, attachments: Vec<Attachment>) -> Result<Message> {
    if body.is_empty() && attachments.is_empty() {
        last_user_message(state, chat_id)
    } else {
        save_user_message(state, chat_id, body, attachments)
    }
}

pub(crate) fn save_user_message(state: &AppState, chat_id: &str, body: &str, attachments: Vec<Attachment>) -> Result<Message> {
    let title = if body.is_empty() { attachments.first().map(|a| a.name.clone()).unwrap_or_default() } else { body.to_owned() };
    let message = Message { attachments, ..new_message("user", body.to_owned()) };
    let mut ws = state.ws();
    let chat = find_chat(&mut ws, chat_id)?;
    let fresh = !chat.messages.iter().any(conversation);
    if fresh && !chat.is_group && matches!(chat.title.trim(), "" | "New chat") {
        let mut next = chat.clone();
        next.title = title_from(&title);
        next.messages.push(message.clone());
        state.store.upsert_chat(&next)?;
        *chat = next;
    } else {
        state.store.append_message(chat_id, &message)?;
        chat.messages.push(message.clone());
    }
    Ok(message)
}

pub(crate) fn last_user_message(state: &AppState, chat_id: &str) -> Result<Message> {
    let mut ws = state.ws();
    let chat = find_chat(&mut ws, chat_id)?;
    chat.messages.iter().rev().find(|m| m.role == "user").cloned().context("Write a message first.")
}

pub(crate) fn begin(state: &Arc<AppState>, chat_id: &str, work: impl Future<Output = ()> + Send + 'static) -> Result<()> {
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

pub(crate) fn emit_done(app: &AppHandle, done: ReplyDone) {
    let _ = app.emit("reply:done", done);
}

pub(crate) fn emit_error(app: &AppHandle, chat_id: &str, error: String) {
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
        task: None,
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
            view.task = Some(*task);
            view.label = task.label().to_owned();
        }
    }
    view
}

pub(crate) struct Turn {
    bot: Bot,
    chat_id: String,
    own_chat: bool,
    /// Another bot asked this one: nothing streams into the chat, and it can't ask a bot in turn.
    asked: bool,
    pub(crate) request: AgentRequest,
}

/// What a turn left for the chat: its text and the changes that still need the person's approval.
pub(crate) struct TurnReply {
    pub(crate) text: String,
    actions: Vec<Action>,
    connected_task: Option<ConnectedTask>,
}

pub(crate) fn turn(state: &AppState, bot: &Bot, chat: &Chat, openai_default: &str) -> Turn {
    let notes = state.store.memory_list(&bot.id).unwrap_or_default();
    let user_name = state.user_name();
    let skills = skills::list(&state.data_dir, &bot.id).unwrap_or_default();
    let access = if bot.connection.provider.is_plan() { SkillAccess::Inline } else { SkillAccess::Tools };
    Turn {
        bot: bot.clone(),
        chat_id: chat.id.clone(),
        own_chat: !chat.is_group && chat.bot_id.as_deref() == Some(&bot.id),
        asked: false,
        request: AgentRequest {
            connection: bot.connection.clone(),
            instructions: system_prompt(&bot.instructions, &user_name, &notes, &skills, access),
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

pub(crate) async fn run_turn(app: &AppHandle, state: &Arc<AppState>, turn: Turn) -> Result<TurnReply> {
    let Turn { bot, chat_id, own_chat, asked, mut request } = turn;
    request.instructions = with_note(&request.instructions, &state.tool_lessons.note(&bot.id));
    if !asked {
        let _ = app.emit("reply:delta", ReplyDelta { chat_id: &chat_id, bot_id: &bot.id, text: "" });
    }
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
            if !asked {
                let _ = emitter.emit("reply:delta", ReplyDelta { chat_id: &id, bot_id: &bot_id, text: delta });
            }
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
    let host = AppToolHost { app: app.clone(), state: state.clone(), chat_id, bot, own_chat, browser, application, connectors, can_ask_bots: !asked };
    let outcome = agent::run(request, &host, &approver, move |event| {
        if !asked {
            emit_tool(&emitter, &id, &bot_id, event);
        }
    })
    .await?;
    state.tool_lessons.learn(&host.bot.id, &outcome.steps);
    Ok(TurnReply { text: outcome.text, actions: Vec::new(), connected_task: outcome.connected_task })
}

/// Runs one turn of `target` on a question from `asker`, outside any chat's history, and returns its answer.
pub(crate) async fn ask_bot(app: &AppHandle, state: &Arc<AppState>, chat_id: &str, asker: &Bot, target: &Bot, question: &str) -> Result<String> {
    let user_name = state.user_name();
    let person = if user_name.is_empty() { "the person".to_owned() } else { user_name };
    let asking = format!(
        "{asker} is another of {person}'s bots. {asker} asks you:\n\n{question}\n\nAnswer {asker} directly and briefly, with any links, names or numbers it needs. {person} is not reading this.",
        asker = asker.name
    );
    let chat = Chat { id: chat_id.to_owned(), messages: vec![new_message("user", asking)], ..Chat::default() };
    let openai_default = state.ws().openai_default_model.clone();
    let mut next = turn(state, target, &chat, &openai_default);
    next.asked = true;
    let answer = run_turn(app, state, next).await?.text;
    ensure!(!answer.trim().is_empty(), "{} gave no answer.", target.name);
    Ok(answer)
}

#[tauri::command]
pub async fn message_send(
    app: AppHandle,
    shared: State<'_, Shared>,
    chat_id: String,
    text: String,
    attachments: Option<Vec<String>>,
) -> Res<MessageView> {
    let state = shared.get()?;
    let body = text.trim().to_owned();
    let files = take_staged(&state, &attachments.unwrap_or_default()).map_err(crate::state::text)?;
    let saved = save_or_resend(&state, &chat_id, &body, files).map_err(crate::state::text)?;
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
pub async fn group_send(
    app: AppHandle,
    shared: State<'_, Shared>,
    chat_id: String,
    text: String,
    attachments: Option<Vec<String>>,
) -> Res<MessageView> {
    crate::commands::rooms::send(app, shared.get()?, chat_id, text, attachments.unwrap_or_default()).await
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
    /// The bot's browser pane should open: LinkedIn or SEEK opened there.
    open_pane: bool,
}

#[tauri::command]
pub async fn actions_resolve(
    app: AppHandle,
    shared: State<'_, Shared>,
    chat_id: String,
    action_id: String,
    approve: bool,
    browser: Option<SiteBrowser>,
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
        open_pane: false,
    };
    if !approve {
        return Ok(outcome(&state, None, None));
    }
    match action.pending {
        Pending::Connector(task @ (ConnectedTask::LinkedInJobs | ConnectedTask::SeekJobs)) => {
            let choice = match browser {
                Some(choice) => remember_site_browser(&state, choice).map_err(text)?,
                None => lock(&state.local).site_browser,
            };
            let site = silas_browser::ACCOUNT_SITES[usize::from(task == ConnectedTask::SeekJobs)];
            let opened = open_site(&app, &state, &chat_id, site, choice).await.map_err(text)?;
            let message = state.append(&chat_id, new_message("app", opened)).map_err(text)?;
            Ok(ActionOutcome { open_pane: choice == SiteBrowser::Silas, ..outcome(&state, Some(message), None) })
        }
        Pending::Connector(task) => {
            let folder = state.ws().job_folder.clone();
            let work = async move {
                match task {
                    ConnectedTask::JobScan => job_scan(folder).await,
                    _ => gmail_confirmations().await,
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

fn remember_site_browser(state: &AppState, choice: SiteBrowser) -> Result<SiteBrowser> {
    let mut local = lock(&state.local);
    if local.site_browser != choice {
        let next = LocalSettings { site_browser: choice, ..local.clone() };
        next.save(&state.data_dir)?;
        *local = next;
    }
    Ok(choice)
}

/// Opens LinkedIn or SEEK where the person chose and says where it opened.
async fn open_site(app: &AppHandle, state: &AppState, chat_id: &str, (site, url): (&str, &str), choice: SiteBrowser) -> Result<String> {
    let profile = |name: &str| state.data_dir.join(name);
    match choice {
        SiteBrowser::Silas => {
            let bot_id = state.ws().chats.iter().find(|c| c.id == chat_id).and_then(|c| c.bot_id.clone());
            let bot_id = bot_id.context("Only a bot's own chat has a browser pane.")?;
            let driver = state.embedded.get(app, &state.data_dir, &state.store, &bot_id).driver;
            driver.open(url::Url::parse(url)?).await?;
            Ok(format!("Opened {site} in the browser beside this chat. Sign in there once; it stays signed in."))
        }
        SiteBrowser::Chrome => {
            silas_browser::open_account_site(url, AccountBrowser::Chrome, &profile("browser-profile"))?;
            Ok(format!("Opened {site} in Chrome. Sign in there once; the app reuses that profile."))
        }
        SiteBrowser::Edge => {
            silas_browser::open_account_site(url, AccountBrowser::Edge, &profile("browser-profile-edge"))?;
            Ok(format!("Opened {site} in Microsoft Edge. Sign in there once; the app reuses that profile."))
        }
        SiteBrowser::System => {
            app.opener().open_url(url, None::<&str>)?;
            Ok(format!("Opened {site} in your default browser."))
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
                ..crate::routines::from_tool(bot_id, name.clone(), prompt, schedule.as_deref(), false, crate::state::now_ms())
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

fn staged_view(state: &AppState, attachment: Attachment) -> AttachmentView {
    let view = AttachmentView::from(&attachment);
    lock(&state.staged).insert(attachment.id.clone(), attachment);
    view
}

/// Adds a file the person picked to the draft.
#[tauri::command]
pub async fn attachment_add(shared: State<'_, Shared>, path: String) -> Res<AttachmentView> {
    let state = shared.get()?;
    let data_dir = state.data_dir.clone();
    let added = tokio::task::spawn_blocking(move || attachments::add_file(&data_dir, Path::new(&path))).await.map_err(|e| e.to_string())?.map_err(text)?;
    Ok(staged_view(&state, added))
}

/// Adds a pasted file, sent as base64, to the draft.
#[tauri::command]
pub async fn attachment_paste(shared: State<'_, Shared>, name: String, data: String) -> Res<AttachmentView> {
    let state = shared.get()?;
    let data_dir = state.data_dir.clone();
    let added = tokio::task::spawn_blocking(move || attachments::add_pasted(&data_dir, &name, &data)).await.map_err(|e| e.to_string())?.map_err(text)?;
    Ok(staged_view(&state, added))
}

/// Takes a file off the draft before it is sent.
#[tauri::command]
pub async fn attachment_remove(shared: State<'_, Shared>, id: String) -> Res<()> {
    let state = shared.get()?;
    if let Some(removed) = lock(&state.staged).remove(&id) {
        if let Some(dir) = Path::new(&removed.path).parent() {
            let _ = std::fs::remove_dir_all(dir);
        }
    }
    Ok(())
}

/// An attached image as a data URL, for the chat to show.
#[tauri::command]
pub async fn attachment_image(shared: State<'_, Shared>, path: String) -> Res<String> {
    let state = shared.get()?;
    attachments::image_data_url(&state.data_dir, &path).map_err(text)
}

/// Opens an attached file with the computer's default app.
#[tauri::command]
pub async fn attachment_open(app: AppHandle, shared: State<'_, Shared>, path: String) -> Res<()> {
    let state = shared.get()?;
    let path = attachments::stored_path(&state.data_dir, &path).map_err(text)?;
    app.opener().open_path(path.to_string_lossy(), None::<&str>).map_err(|e| e.to_string())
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
