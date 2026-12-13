#[path = "transcript.rs"]
mod transcript;
#[path = "bot_panel.rs"]
mod bot_panel;
#[path = "job_connections.rs"]
mod job_connections;
#[path = "vault.rs"]
mod vault;
#[path = "openai_models.rs"]
mod openai_models;
#[path = "browser.rs"]
mod browser;
#[path = "migration.rs"]
mod migration;

use std::{
    collections::{HashMap, HashSet},
    path::PathBuf,
    sync::mpsc::{self, Receiver, TryRecvError},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use eframe::egui::{
    self, Align, Button, Color32, Context, Frame, Layout, Margin, RichText, ScrollArea, Stroke,
    TextEdit, Ui, Vec2,
};
use uuid::Uuid;

use crate::{
    chat,
    model::{Bot, BotConnection, Chat, Message, Provider, Routine, Workspace},
    provider::{self, Action, Reply},
    storage,
};

const BACKGROUND: Color32 = Color32::from_rgb(11, 12, 15);
const RAIL: Color32 = Color32::from_rgb(17, 19, 24);
const SURFACE: Color32 = Color32::from_rgb(24, 27, 34);
const BORDER: Color32 = Color32::from_rgb(42, 46, 58);
const TEXT: Color32 = Color32::from_rgb(242, 244, 248);
const MUTED: Color32 = Color32::from_rgb(148, 156, 172);
const ACCENT: Color32 = Color32::from_rgb(91, 228, 155);
const WARNING: Color32 = Color32::from_rgb(243, 187, 121);
const USER_SURFACE: Color32 = Color32::from_rgb(33, 38, 49);
const MESSAGE_PAGE: usize = 100;
const CHAT_ROW_HEIGHT: f32 = 54.0;
const CHAT_CONTENT_WIDTH: f32 = 740.0;

#[derive(Clone, Copy, PartialEq, Eq)]
enum View {
    Chats,
    Bots,
    Routines,
    Providers,
    Connections,
    Import,
    Vault,
}

impl View {
    fn label(self) -> &'static str {
        match self {
            Self::Chats => "Chats",
            Self::Bots => "Bot profiles",
            Self::Routines => "Routines",
            Self::Providers => "Providers",
            Self::Connections => "Account connections",
            Self::Import => "Move to Silas",
            Self::Vault => "Password vault",
        }
    }
}

#[derive(Clone, Copy, Debug, Hash, PartialEq, Eq)]
enum ChatScope {
    All,
    Bot(usize),
    Groups,
    Other,
}

impl ChatScope {
    fn label(self, bots: &[Bot]) -> &str {
        match self {
            Self::All => "All chats",
            Self::Bot(index) => &bots[index].name,
            Self::Groups => "Group chats",
            Self::Other => "Unassigned chats",
        }
    }

    fn includes(self, scope: Self) -> bool {
        self == Self::All || self == scope
    }
}

#[derive(Default)]
struct ChatSession {
    draft: String,
    first_visible_page: Option<usize>,
    older_page_anchor: Option<usize>,
    jump_to_latest: bool,
    layout_width: f32,
    row_heights: HashMap<usize, f32>,
    composing_ime: bool,
    pending: Option<Receiver<Result<Reply, String>>>,
    progress: Option<Receiver<String>>,
    partial_text: String,
    actions: Vec<Action>,
    failed: bool,
    unsaved_reply: Option<Message>,
    error: Option<String>,
    queued_drafts: Vec<String>,
    group_queue: Vec<usize>,
    replying_bot: Option<usize>,
    working_since: Option<f64>,
    writing_since: Option<f64>,
    seen_rows: Option<usize>,
    arrival: Option<(usize, f64)>,
}

struct RenameBot {
    index: usize,
    name: String,
    error: Option<String>,
}

enum ReplyRequest {
    Local(chat::ChatRequest),
    Cloud(provider::Request),
    Plan(Provider, String, Vec<chat::Turn>),
}

pub struct App {
    vault: vault::Vault,
    job_tools: job_connections::JobTools,
    browser: browser::Browser,
    bot_panel: bot_panel::Panel,
    migration: migration::Wizard,
    display_name: String,
    workspace: Workspace,
    data_path: PathBuf,
    view: View,
    scope: ChatScope,
    chat_scopes: Vec<ChatScope>,
    bot_avatars: Vec<usize>,
    header_opened: Option<(usize, f64)>,
    selected_chats: HashMap<ChatScope, usize>,
    sessions: HashMap<usize, ChatSession>,
    selected_bot: Option<String>,
    selected_routine: Option<String>,
    search: String,
    matching_chats: Vec<usize>,
    search_dirty: bool,
    models: Vec<String>,
    openai_default_draft: String,
    openai_models: openai_models::Catalog,
    model_picker: Option<(usize, BotConnection)>,
    configured_keys: HashSet<Provider>,
    session_keys: HashMap<Provider, String>,
    selected_provider: Provider,
    key_input: String,
    key_feedback: Option<(String, bool)>,
    key_check: Option<(Provider, Receiver<provider::KeyCheckOutcome>)>,
    login_check: Option<(Provider, Receiver<Result<(), String>>)>,
    login_status: HashMap<Provider, (String, bool)>,
    connection_edit: Option<(usize, BotConnection)>,
    connection_feedback: Option<(String, bool)>,
    review_chat: Option<usize>,
    model_error: Option<String>,
    model_request: Option<Receiver<Result<Vec<String>, String>>>,
    create_error: Option<String>,
    new_bot: Option<Bot>,
    rename: Option<RenameBot>,
    styled: bool,
}

impl App {
    pub(crate) fn with_display_name(workspace: Workspace, path: PathBuf, name: String) -> Self {
        let mut app = Self::new(workspace, path);
        app.display_name = name;
        app
    }

    pub(crate) fn set_session_key(&mut self, provider: Provider, key: String) {
        self.session_keys.insert(provider, key);
    }

    fn rebuild_workspace_indexes(&mut self) {
        let bot_indices: HashMap<_, _> = self
            .workspace
            .bots
            .iter()
            .enumerate()
            .map(|(index, bot)| (bot.id.as_str(), index))
            .collect();
        self.chat_scopes = self
            .workspace
            .chats
            .iter()
            .map(|chat| {
                if chat.is_group || !chat.member_ids.is_empty() {
                    return ChatScope::Groups;
                }
                chat.bot_id
                    .as_deref()
                    .and_then(|id| bot_indices.get(id))
                    .map_or(ChatScope::Other, |&index| ChatScope::Bot(index))
            })
            .collect();
        self.bot_avatars = assign_avatars(&self.workspace.bots);
        self.selected_chats.retain(|_, idx| *idx < self.workspace.chats.len());
        for (index, &owner) in self.chat_scopes.iter().enumerate() {
            self.selected_chats.entry(owner).or_insert(index);
        }
        self.search_dirty = true;
    }

    fn hint_seen(&self, id: &str) -> bool {
        self.workspace.seen_hints.iter().any(|h| h == id)
    }

    fn mark_hint_seen(&mut self, id: &str) {
        if !self.hint_seen(id) {
            self.workspace.seen_hints.push(id.to_owned());
            let _ = storage::save(&self.data_path, &self.workspace);
        }
    }
    pub fn new(mut workspace: Workspace, data_path: PathBuf) -> Self {
        if workspace.job_folder.is_empty() {
            if let Some(path) = job_connections::discover_folder() { workspace.job_folder = path.display().to_string(); }
        }
        let bot_indices: HashMap<_, _> = workspace
            .bots
            .iter()
            .enumerate()
            .map(|(index, bot)| (bot.id.as_str(), index))
            .collect();
        let chat_scopes: Vec<_> = workspace
            .chats
            .iter()
            .map(|chat| {
                if chat.is_group || !chat.member_ids.is_empty() {
                    return ChatScope::Groups;
                }
                chat.bot_id
                    .as_deref()
                    .and_then(|id| bot_indices.get(id))
                    .map_or(ChatScope::Other, |&index| ChatScope::Bot(index))
            })
            .collect();
        let scope = if workspace.bots.is_empty() {
            ChatScope::All
        } else {
            chat_scopes
                .iter()
                .copied()
                .enumerate()
                .filter(|&(_, scope)| matches!(scope, ChatScope::Bot(_)))
                .max_by_key(|&(index, _)| chat_activity(&workspace.chats[index]))
                .map_or(ChatScope::Bot(0), |(_, scope)| scope)
        };
        let selected_bot = match scope {
            ChatScope::Bot(index) => Some(workspace.bots[index].id.clone()),
            _ => workspace.bots.first().map(|bot| bot.id.clone()),
        };
        let selected_routine = workspace.routines.first().map(|routine| routine.id.clone());
        let mut selected_chats: HashMap<ChatScope, usize> = HashMap::new();
        for (index, &owner) in chat_scopes.iter().enumerate() {
            let current = selected_chats.entry(owner).or_insert(index);
            if chat_activity(&workspace.chats[index]) >= chat_activity(&workspace.chats[*current]) {
                *current = index;
            }
        }
        let bot_avatars = assign_avatars(&workspace.bots);
        let mut app = Self {
            vault: Default::default(),
            job_tools: Default::default(),
            browser: Default::default(),
            bot_panel: Default::default(),
            migration: migration::Wizard::new(),
            bot_avatars,
            header_opened: None,
            display_name: String::new(),
            openai_default_draft: workspace.openai_default_model.clone(),
            workspace,
            data_path,
            view: View::Chats,
            scope,
            chat_scopes,
            selected_chats,
            sessions: HashMap::new(),
            selected_bot,
            selected_routine,
            search: String::new(),
            matching_chats: Vec::new(),
            search_dirty: true,
            models: Vec::new(),
            openai_models: Default::default(),
            model_picker: None,
            configured_keys: HashSet::new(),
            session_keys: HashMap::new(),
            selected_provider: Provider::OpenAi,
            key_input: String::new(),
            key_feedback: None,
            key_check: None,
            login_check: None,
            login_status: HashMap::new(),
            connection_edit: None,
            connection_feedback: None,
            review_chat: None,
            model_error: None,
            model_request: None,
            create_error: None,
            new_bot: None,
            rename: None,
            styled: false,
        };
        app.refresh_search();
        app
    }

    fn refresh_models(&mut self) {
        if self.model_request.is_some() {
            return;
        }

        let (sender, receiver) = mpsc::channel();
        self.model_error = None;
        match thread::Builder::new().name("local-model-list".into()).spawn(move || {
            let _ = sender.send(chat::models().map_err(|error| error.to_string()));
        }) {
            Ok(_) => self.model_request = Some(receiver),
            Err(error) => self.model_error = Some(format!("Could not check local models: {error}")),
        }
    }

    fn poll_models(&mut self) {
        let Some(receiver) = &self.model_request else {
            return;
        };
        let result = match receiver.try_recv() {
            Ok(result) => result,
            Err(TryRecvError::Empty) => return,
            Err(TryRecvError::Disconnected) => Err("The local model check ended early.".into()),
        };
        self.model_request = None;
        match result {
            Ok(models) => self.models = models,
            Err(error) => {
                self.models.clear();
                self.model_error = Some(error);
            }
        }
    }

    fn poll_replies(&mut self, ctx: &Context) {
        let mut completed = Vec::new();
        for (&index, session) in &mut self.sessions {
            if let Some(progress) = &session.progress {
                for delta in progress.try_iter() {
                    session.partial_text.push_str(&delta);
                }
            }
            let Some(receiver) = &session.pending else {
                continue;
            };
            let result = match receiver.try_recv() {
                Ok(result) => result,
                Err(TryRecvError::Empty) => continue,
                Err(TryRecvError::Disconnected) => Err("The model stopped responding.".into()),
            };
            session.pending = None;
            session.progress = None;
            session.partial_text.clear();
            completed.push((index, result));
        }

        for (index, result) in completed {
            match result {
                Ok(mut reply) => {
                    let session = self.sessions.entry(index).or_default();
                    let requested = provider::connector_request(&mut reply.text);
                    session.actions = reply.actions;
                    if let Some(task) = requested.filter(|_| session.actions.is_empty()) {
                        session.actions.push(Action::UseConnector { task });
                        self.review_chat = Some(index);
                    }
                    let speaker = session.replying_bot.take()
                        .filter(|_| self.chat_scopes.get(index) == Some(&ChatScope::Groups))
                        .and_then(|bot| self.workspace.bots.get(bot))
                        .map(|bot| bot.name.clone());
                    if !reply.text.trim().is_empty() {
                        let text = match speaker {
                            Some(name) => format!("**{name}:** {}", reply.text),
                            None => reply.text,
                        };
                        self.save_reply(index, new_message("assistant", text));
                    }
                    self.continue_group(index, ctx);
                    let next_queued = self.sessions.get_mut(&index).and_then(|s| {
                        if s.queued_drafts.is_empty() { None } else { Some(s.queued_drafts.remove(0)) }
                    });
                    if let Some(queued_text) = next_queued {
                        self.sessions.entry(index).or_default().draft = queued_text;
                    }
                }
                Err(error) => {
                    let session = self.sessions.entry(index).or_default();
                    session.failed = true;
                    session.error = Some(error);
                    session.group_queue.clear();
                    session.replying_bot = None;
                }
            }
        }
    }

    fn reply_model(&self, bot_index: usize) -> Option<String> {
        let bot = &self.workspace.bots[bot_index];
        let provider = bot.connection.provider;
        if provider == Provider::Ollama {
            let installed = |model: &&String| self.models.contains(model);
            return if bot.connection.model.is_empty() {
                Some(&bot.model).filter(installed).or_else(|| self.models.first())
            } else {
                Some(&bot.connection.model).filter(installed)
            }.cloned();
        }
        let has_key = self.configured_keys.contains(&provider) || self.session_keys.contains_key(&provider);
        Some(bot.connection.effective_model(&self.workspace.openai_default_model))
            .filter(|model| provider.is_plan() || (has_key && !model.trim().is_empty()))
            .cloned()
    }

    fn group_members(&self, index: usize) -> Vec<usize> {
        self.workspace.chats[index].member_ids.iter()
            .filter_map(|id| self.workspace.bots.iter().position(|bot| &bot.id == id))
            .collect()
    }

    fn continue_group(&mut self, index: usize, ctx: &Context) {
        let mut skipped = Vec::new();
        loop {
            let session = self.sessions.entry(index).or_default();
            if session.pending.is_some() || session.group_queue.is_empty() {
                break;
            }
            let bot_index = session.group_queue.remove(0);
            if bot_index >= self.workspace.bots.len() {
                continue;
            }
            match self.reply_model(bot_index) {
                Some(model) => {
                    self.sessions.entry(index).or_default().replying_bot = Some(bot_index);
                    self.launch_reply(index, bot_index, model, ctx);
                }
                None => skipped.push(self.workspace.bots[bot_index].name.clone()),
            }
        }
        if !skipped.is_empty() {
            self.sessions.entry(index).or_default().error =
                Some(format!("{} skipped: connect an AI model in the bot's profile.", skipped.join(", ")));
        }
    }

    fn send_group_message(&mut self, index: usize, ctx: &Context) {
        let members = self.group_members(index);
        let session = self.sessions.entry(index).or_default();
        let text = session.draft.trim().to_owned();
        if text.is_empty() {
            return;
        }
        if members.is_empty() {
            session.error = Some("Add at least one bot under Members to chat in this group.".into());
            return;
        }
        self.workspace.chats[index].messages.push(new_message("user", text));
        if let Err(error) = storage::save(&self.data_path, &self.workspace) {
            self.workspace.chats[index].messages.pop();
            session.error = Some(format!("Could not save your message: {error}"));
            return;
        }
        session.draft.clear();
        session.jump_to_latest = true;
        session.error = None;
        session.group_queue = members;
        self.search_dirty = true;
        self.continue_group(index, ctx);
    }

    fn create_group(&mut self) {
        let index = self.workspace.chats.len();
        self.workspace.chats.push(Chat {
            id: Uuid::new_v4().to_string(),
            title: "Group chat".into(),
            is_group: true,
            member_ids: self.workspace.bots.iter().map(|bot| bot.id.clone()).collect(),
            ..Chat::default()
        });
        if let Err(error) = storage::save(&self.data_path, &self.workspace) {
            self.workspace.chats.pop();
            self.create_error = Some(format!("Could not save the new group: {error}"));
            return;
        }
        self.chat_scopes.push(ChatScope::Groups);
        self.select_scope(ChatScope::Groups);
        self.selected_chats.insert(ChatScope::Groups, index);
        self.search.clear();
        self.search_dirty = true;
        self.create_error = None;
        self.view = View::Chats;
    }

    fn render_group_composer(&mut self, ui: &mut Ui, index: usize) {
        let members = self.group_members(index);
        let names = members.iter().map(|&bot| self.workspace.bots[bot].name.as_str()).collect::<Vec<_>>().join(", ");
        let mut send = false;
        let mut stop = false;
        let session = self.sessions.entry(index).or_default();
        let streaming = session.pending.is_some();
        panel_frame(SURFACE, Margin::symmetric(14, 12))
            .stroke(Stroke::new(1.0_f32, BORDER))
            .corner_radius(22)
            .show(ui, |ui| {
                let enter = compose_draft(ui, index, session, "the group");
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    if streaming {
                        let button = Button::new(RichText::new("Stop").strong().color(BACKGROUND))
                            .fill(WARNING).corner_radius(16).min_size(Vec2::new(56.0, 29.0));
                        stop = ui.add(button).clicked();
                    } else {
                        let can_send = !session.draft.trim().is_empty();
                        let button = Button::new(RichText::new("Send").strong().color(BACKGROUND))
                            .fill(ACCENT).corner_radius(16).min_size(Vec2::new(58.0, 29.0));
                        send = ui.add_enabled(can_send, button).clicked() || (can_send && enter);
                    }
                    ui.with_layout(Layout::left_to_right(Align::Center), |ui| {
                        let summary = if names.is_empty() { "No bots in this group yet".to_owned() } else { format!("Replies from {names}") };
                        ui.add(egui::Label::new(RichText::new(summary).small().color(MUTED)).truncate());
                    });
                });
                show_error(ui, session.error.as_deref());
            });
        if stop {
            session.pending = None;
            session.progress = None;
            session.partial_text.clear();
            session.group_queue.clear();
            session.replying_bot = None;
            session.error = Some("Reply stopped.".into());
        } else if send {
            self.send_group_message(index, ui.ctx());
        }
    }

    fn save_reply(&mut self, index: usize, reply: Message) {
        self.workspace.chats[index].messages.push(reply);
        let session = self.sessions.entry(index).or_default();
        match storage::save(&self.data_path, &self.workspace) {
            Ok(()) => {
                session.error = None;
                self.search_dirty = true;
            }
            Err(error) => {
                session.unsaved_reply = self.workspace.chats[index].messages.pop();
                session.error = Some(format!("The reply is ready, but could not be saved: {error}"));
            }
        }
    }

    fn select_scope(&mut self, scope: ChatScope) {
        if let ChatScope::Bot(index) = scope {
            self.selected_bot = Some(self.workspace.bots[index].id.clone());
        }
        if self.scope != scope {
            self.scope = scope;
            self.search.clear();
            self.search_dirty = true;
            self.create_error = None;
        }
    }

    fn create_chat(&mut self, bot_index: usize) {
        let bot = &self.workspace.bots[bot_index];
        let index = self.workspace.chats.len();
        self.workspace.chats.push(new_bot_chat(&bot.id, format!("Chat with {}", bot.name)));

        if let Err(error) = storage::save(&self.data_path, &self.workspace) {
            self.workspace.chats.pop();
            self.create_error = Some(format!("Could not save the new chat: {error}"));
            return;
        }

        let scope = ChatScope::Bot(bot_index);
        self.chat_scopes.push(scope);
        self.select_scope(scope);
        self.selected_chats.insert(scope, index);
        self.search.clear();
        self.search_dirty = true;
        self.create_error = None;
        self.view = View::Chats;
    }

    fn launch_reply(&mut self, index: usize, bot_index: usize, model: String, ctx: &Context) {
        let bot = &self.workspace.bots[bot_index];
        let instructions = &format!("{}\n\n{}", bot.instructions.trim(), provider::DEVICE_NOTE);
        let history = &self.workspace.chats[index].messages[..];
        let history = if self.chat_scopes.get(index) == Some(&ChatScope::Groups) {
            let end = history.iter().rposition(|m| m.role == "user").map_or(history.len(), |p| p + 1);
            &history[..end]
        } else { history };
        let session = self.sessions.entry(index).or_default();
        let mut connection = bot.connection.clone();
        connection.model = model;
        let session_key = self.session_keys.get(&connection.provider).cloned();
        let request = if connection.provider == Provider::Ollama {
            chat::prepare_reply(&connection.model, instructions, history).map(ReplyRequest::Local)
        } else if connection.provider.is_plan() {
            crate::subscription::prepare(instructions, history)
                .map(|turns| ReplyRequest::Plan(connection.provider, connection.model, turns))
        } else {
            provider::prepare(&connection, instructions, history).map(ReplyRequest::Cloud)
        };
        let request = match request {
            Ok(request) => request,
            Err(error) => {
                session.failed = true;
                session.error = Some(error.to_string());
                return;
            }
        };
        let ctx = ctx.clone();
        let (sender, receiver) = mpsc::channel();
        let (progress, deltas) = mpsc::channel();
        session.failed = false;
        session.error = None;
        match thread::Builder::new().name("model-reply".into()).spawn(move || {
            let publish = |delta: &str| {
                let _ = progress.send(delta.to_owned());
                ctx.request_repaint();
            };
            let result = match request {
                ReplyRequest::Local(request) => chat::reply(request, publish)
                    .map(|text| Reply { text, ..Reply::default() }),
                ReplyRequest::Cloud(request) => provider::execute(request, session_key, publish),
                ReplyRequest::Plan(provider, model, turns) =>
                    crate::subscription::reply(provider, &model, turns, publish),
            }.map_err(|error| format!("{error:#}"));
            let _ = sender.send(result);
            ctx.request_repaint();
        }) {
            Ok(_) => {
                session.pending = Some(receiver);
                session.progress = Some(deltas);
                session.partial_text.clear();
            }
            Err(error) => {
                session.failed = true;
                session.error = Some(format!("Could not start a reply: {error}"));
            }
        }
    }

    fn send_message(&mut self, index: usize, bot_index: usize, model: String, ctx: &Context) {
        let session = self.sessions.entry(index).or_default();
        let text = session.draft.trim().to_owned();
        if text.is_empty() {
            return;
        }

        if job_connections::gmail_request(&text) {
            if self.job_tools.idle() {
                session.draft.clear();
                self.chat_job("gmail",index,ctx);
            }
            return;
        }
        if job_connections::scan_request(&text) {
            if self.job_tools.idle() {
                session.draft.clear();
                self.chat_job("scan",index,ctx);
            }
            return;
        }
        if self.browser.accepts_reply(index, &text) {
            self.browser.resume();
            session.draft.clear();
            return;
        }
        if let Some(url) = browser::application_request(&text) {
            self.bot_panel.open_computer(bot_index);
            self.browser.open(index, url);
            session.draft.clear();
            return;
        }

        let conversation = &mut self.workspace.chats[index];
        let default_title = format!("Chat with {}", self.workspace.bots[bot_index].name);
        let old_title = if conversation.messages.is_empty() && conversation.title == default_title {
            Some(std::mem::replace(&mut conversation.title, title_from_message(&text)))
        } else {
            None
        };
        conversation.messages.push(new_message("user", text));
        if let Err(error) = storage::save(&self.data_path, &self.workspace) {
            let conversation = &mut self.workspace.chats[index];
            conversation.messages.pop();
            if let Some(title) = old_title {
                conversation.title = title;
            }
            session.error = Some(format!("Could not save your message: {error}"));
            return;
        }

        session.draft.clear();
        session.jump_to_latest = true;
        self.search_dirty = true;
        self.launch_reply(index, bot_index, model, ctx);
    }

    fn refresh_search(&mut self) {
        if !self.search_dirty {
            return;
        }

        self.search_dirty = false;
        let query = self.search.trim().to_lowercase();
        self.matching_chats = self
            .workspace
            .chats
            .iter()
            .enumerate()
            .filter(|&(index, chat)| {
                self.scope.includes(self.chat_scopes[index])
                    && (query.is_empty()
                        || display_chat_title(chat).to_lowercase().contains(&query)
                        || chat.messages.iter().filter(|m| conversation_message(m)).any(|item| item.text.to_lowercase().contains(&query)))
            })
            .map(|(index, _)| index)
            .collect();
        self.matching_chats.sort_by_key(|&index| {
            std::cmp::Reverse((chat_activity(&self.workspace.chats[index]), index))
        });

        // Searching limits the list without discarding the open conversation or draft.
        if query.is_empty() {
            if let Some(&index) = self.matching_chats.first() {
                self.selected_chats.entry(self.scope).or_insert(index);
            }
        }
    }

    fn change_view(&mut self, view: View) {
        if self.view != view {
            self.key_input.clear();
            self.vault = Default::default();
            self.view = view;
            self.header_opened = None;
        }
    }

    fn render_sidebar(&mut self, ctx: &Context) {
        egui::SidePanel::left("sidebar")
            .default_width(278.0)
            .width_range(242.0..=338.0)
            .frame(panel_frame(RAIL, Margin::same(12)))
            .show(ctx, |ui| {
                ui.horizontal(|ui| {
                    crate::brand::show(ui, 28.0);
                    ui.label(RichText::new(crate::brand::APP_NAME).strong().size(19.0));
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        if self.view != View::Chats && ui.button("Back to chats").clicked() {
                            self.change_view(View::Chats);
                        }
                    });
                });
                if matches!(self.view, View::Chats | View::Bots) {
                    ui.add_space(6.0);
                    ui.horizontal(|ui| {
                        self.render_new_chat(ui);
                        let new_bot_btn = Button::new(RichText::new("+ New bot").size(12.5).color(TEXT))
                            .fill(SURFACE)
                            .stroke(Stroke::new(1.0_f32, BORDER))
                            .corner_radius(18)
                            .min_size(Vec2::new(86.0, 30.0));
                        if ui.add(new_bot_btn).clicked() {
                            self.new_bot = Some(Bot::default());
                            self.create_error = None;
                        }
                    });
                }
                ui.add_space(4.0);
                ui.horizontal(|ui| {
                    if nav_button(ui, "Connectors", self.view == View::Connections).clicked() {
                        self.change_view(View::Connections);
                    }
                    if nav_button(ui, "Move to Silas", self.view == View::Import).clicked() {
                        self.change_view(View::Import);
                    }
                });
                ui.add_space(5.0);
                egui::TopBottomPanel::bottom("sidebar-footer")
                    .exact_height(44.0)
                    .frame(panel_frame(RAIL, Margin::symmetric(0, 6)))
                    .show_inside(ui, |ui| {
                        ui.horizontal(|ui| {
                            ui.menu_button("Settings", |ui| {
                                if !self.display_name.is_empty() {
                                    ui.label(RichText::new(&self.display_name).strong());
                                    ui.separator();
                                }
                                for view in [View::Bots, View::Providers, View::Connections, View::Import, View::Vault] {
                                    if ui.selectable_label(self.view == view, view.label()).clicked() {
                                        self.change_view(view);
                                        ui.close_menu();
                                    }
                                }
                                ui.separator();
                                if ui.checkbox(&mut self.workspace.reduced_motion, "Reduce motion").changed() {
                                    let _ = storage::save(&self.data_path, &self.workspace);
                                }
                            });
                            if nav_button(ui, View::Routines.label(), self.view == View::Routines).clicked() {
                                self.change_view(View::Routines);
                            }
                        });
                    });
                match self.view {
                    View::Chats => self.render_sidebar_chats(ui),
                    View::Bots => self.render_bot_list(ui),
                    View::Routines => self.render_routine_list(ui),
                    View::Providers => self.render_provider_list(ui),
                    View::Connections => self.connector_sections(ui),
                    View::Import => { ui.heading("Move to Silas"); ui.weak("ChatGPT, Claude, or notes"); }
                    View::Vault => {ui.heading("Local passwords");},
                }
            });
    }

    fn render_new_chat(&mut self, ui: &mut Ui) {
        let owner = if self.view == View::Bots {
            self.workspace.bots.iter().position(|b| Some(&b.id) == self.selected_bot.as_ref())
        } else if let ChatScope::Bot(i) = self.scope { Some(i) } else { None };
        if self.view == View::Chats && self.scope == ChatScope::Groups && !self.workspace.bots.is_empty() {
            if ui.button("New group").on_hover_text("Start a group chat with your bots").clicked() {
                self.create_group();
            }
        } else if let Some(index) = owner {
            if ui.button("New chat").on_hover_text(format!("Start a chat with {}", self.workspace.bots[index].name)).clicked() {
                self.create_chat(index);
            }
        } else if self.workspace.bots.is_empty() {
            if ui.button("New chat").on_hover_text("Create your first bot to start chatting").clicked() {
                self.new_bot = Some(Bot::default());
                self.create_error = None;
            }
        } else {
            let mut choice = None;
            ui.menu_button("New chat", |ui| {
                for (index, bot) in self.workspace.bots.iter().enumerate() {
                    if ui.button(&bot.name).clicked() {
                        choice = Some(index);
                        ui.close_menu();
                    }
                }
            });
            if let Some(index) = choice {
                self.create_chat(index);
            }
        }
    }

    fn render_sidebar_chats(&mut self, ui: &mut Ui) {
        let search_hint = match self.scope {
            ChatScope::Bot(_) => "Search this bot's chats",
            ChatScope::Groups => "Search group chats",
            ChatScope::Other => "Search unassigned chats",
            ChatScope::All => "Search all chats",
        };
        let search = TextEdit::singleline(&mut self.search)
            .id_salt(("chat-search", self.scope))
            .hint_text(search_hint)
            .desired_width(f32::INFINITY);
        self.search_dirty |= ui.add(search).changed();
        ui.horizontal_wrapped(|ui| {
            if !self.workspace.bots.is_empty()
                && nav_button(ui, "Bots", matches!(self.scope, ChatScope::Bot(_))).clicked()
            {
                let index = self.selected_bot.as_ref()
                    .and_then(|id| self.workspace.bots.iter().position(|bot| &bot.id == id))
                    .unwrap_or(0);
                self.select_scope(ChatScope::Bot(index));
            }
            if nav_button(ui, "All chats", self.scope == ChatScope::All).clicked() {
                self.select_scope(ChatScope::All);
            }
            if nav_button(ui, "Groups", self.scope == ChatScope::Groups).clicked() {
                self.select_scope(ChatScope::Groups);
            }
            if self.chat_scopes.contains(&ChatScope::Other)
                && nav_button(ui, "Unassigned", self.scope == ChatScope::Other).clicked()
            {
                self.select_scope(ChatScope::Other);
            }
        });
        ui.separator();
        show_error(ui, self.create_error.as_deref());
        self.refresh_search();

        if matches!(self.scope, ChatScope::Bot(_)) && self.search.trim().is_empty() {
            self.render_bot_rows(ui);
        } else {
            self.render_chat_rows(ui);
        }
    }

    fn render_bot_rows(&mut self, ui: &mut Ui) {
        let mut clicked = None;
        ScrollArea::vertical().id_salt("sidebar-bots").show_rows(
            ui, CHAT_ROW_HEIGHT, self.workspace.bots.len(), |ui, rows| {
                for index in rows {
                    let bot = &self.workspace.bots[index];
                    let scope = ChatScope::Bot(index);
                    let subtitle = self.selected_chats.get(&scope)
                        .map(|&chat| {
                            let thread = &self.workspace.chats[chat];
                            if self.sessions.get(&chat).is_some_and(|s| s.pending.is_some()) {
                                return "Replying…".to_owned();
                            }
                            thread.messages.iter().rev().find(|m| conversation_message(m))
                                .map(|m| {
                                    let text = m.text.trim_start();
                                    let line = preview_line(text.trim_start_matches('#').trim_start(), 60);
                                    if m.role == "user" { format!("You · {line}") } else { line }
                                }).unwrap_or_else(|| display_chat_title(thread).to_owned())
                        }).unwrap_or_else(|| bot.connection.provider.label().into());
                    if sidebar_row(ui, &bot_display_name(bot), &subtitle, Avatar::Bot(self.bot_avatars[index]), self.scope == scope).clicked() {
                        clicked = Some(scope);
                    }
                }
            },
        );
        if let Some(scope) = clicked {
            self.select_scope(scope);
            self.refresh_search();
        }
    }

    fn render_chat_rows(&mut self, ui: &mut Ui) {
        if self.matching_chats.is_empty() {
            let text = if self.search.trim().is_empty() { "No chats yet." } else { "No matching chats." };
            ui.label(RichText::new(text).color(MUTED));
            return;
        }

        let mut clicked = None;
        let selected = self.selected_chats.get(&self.scope).copied();
        ScrollArea::vertical()
            .id_salt(("sidebar-chats", self.scope))
            .show_rows(ui, CHAT_ROW_HEIGHT, self.matching_chats.len(), |ui, rows| {
                for row in rows {
                    let index = self.matching_chats[row];
                    let chat = &self.workspace.chats[index];
                    let title = display_chat_title(chat);
                    let scope = self.chat_scopes[index];
                    let owner = scope.label(&self.workspace.bots);
                    let badge = Avatar::for_scope(scope, &self.bot_avatars);
                    if sidebar_row(ui, title, owner, badge, selected == Some(index)).clicked() {
                        clicked = Some(index);
                    }
                }
            });
        if let Some(index) = clicked {
            self.select_chat(index);
        }
    }

    fn select_chat(&mut self, index: usize) {
        let owner = self.chat_scopes[index];
        self.selected_chats.insert(self.scope, index);
        self.selected_chats.insert(owner, index);
        if let ChatScope::Bot(bot_index) = owner {
            self.selected_bot = Some(self.workspace.bots[bot_index].id.clone());
        }
    }

    fn render_bot_list(&mut self, ui: &mut Ui) {
        section_title(ui, "WORKSPACE", "Bot profiles");
        ui.add_space(12.0);
        ScrollArea::vertical().id_salt("bot-list").show(ui, |ui| {
            for (i, bot) in self.workspace.bots.iter().enumerate() {
                if sidebar_row(ui, &bot.name, &bot.title, Avatar::Bot(self.bot_avatars[i]), self.selected_bot.as_ref() == Some(&bot.id)).clicked() {
                    self.selected_bot = Some(bot.id.clone());
                }
            }
        });
    }

    fn render_routine_list(&mut self, ui: &mut Ui) {
        section_title(ui, "WORKSPACE", "Routines");
        ui.add_space(12.0);
        ui.label(RichText::new("Routines are paused.").color(WARNING));
        ui.add_space(10.0);
        ScrollArea::vertical().id_salt("routine-list").show(ui, |ui| {
            for routine in &self.workspace.routines {
                if rail_button(ui, &routine.name, self.selected_routine.as_ref() == Some(&routine.id))
                    .clicked()
                {
                    self.selected_routine = Some(routine.id.clone());
                }
            }
        });
    }

    fn render_chat_header(&mut self, ui: &mut Ui, index: usize) {
        let scope = self.chat_scopes[index];
        let current = &self.workspace.chats[index];
        let title = display_chat_title(current);
        let owner = scope.label(&self.workspace.bots);
        let mut toggle_member = None;
        let mut profile = None;
        let mut next_chat = None;
        let now = ui.input(|input| input.time);
        let (active, opened) = self.header_opened.get_or_insert((index, now));
        if *active != index { *active = index; *opened = now; }
        let progress = entrance_pulse(now - *opened, ui.style().animation_time);
        if progress.is_some() { ui.ctx().request_repaint(); }
        ui.horizontal(|ui| {
            avatar(ui, Avatar::for_scope(scope, &self.bot_avatars), 35.0, progress.unwrap_or(0.0));
            if let ChatScope::Bot(bot_index) = scope {
                ui.vertical(|ui| {
                    ui.set_max_width(226.0);
                    let name = bot_display_name(&self.workspace.bots[bot_index]);
                    ui.add(egui::Label::new(RichText::new(&name).size(17.0).strong()).truncate()).on_hover_text(name);
                    egui::ComboBox::from_id_salt(("conversation-switch", bot_index))
                        .selected_text(preview_line(title, 31))
                        .width(196.0)
                        .height(345.0)
                        .show_ui(ui, |ui| {
                            let mut threads: Vec<_> = self.chat_scopes.iter().enumerate()
                                .filter_map(|(index, &owner)| (owner == scope).then_some(index))
                                .collect();
                            threads.sort_by_key(|&index| std::cmp::Reverse((chat_activity(&self.workspace.chats[index]), index)));
                            for thread in threads {
                                let title = display_chat_title(&self.workspace.chats[thread]);
                                if ui.selectable_label(thread == index, preview_line(title, 44))
                                    .on_hover_text(title).clicked()
                                {
                                    next_chat = Some(thread);
                                    ui.close_menu();
                                }
                            }
                        })
                        .response
                        .on_hover_text("Switch conversation");
                });
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    if ui.button("Computer").clicked() {
                        self.bot_panel.open_computer(bot_index);
                    }
                    if ui.small_button("Profile").clicked() {
                        profile = Some(bot_index);
                    }
                });
            } else {
                ui.vertical(|ui| {
                    ui.add(egui::Label::new(RichText::new(title).size(16.0).strong()).truncate());
                    let names: Vec<_> = current.member_ids.iter()
                        .filter_map(|id| self.workspace.bots.iter().find(|bot| &bot.id == id))
                        .map(|bot| bot.name.as_str())
                        .collect();
                    let subtitle = if names.is_empty() { owner.to_owned() } else { names.join(", ") };
                    ui.add(egui::Label::new(RichText::new(subtitle).small().color(MUTED)).truncate());
                });
                if scope == ChatScope::Groups {
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        ui.menu_button("Members", |ui| {
                            for bot in &self.workspace.bots {
                                let mut member = current.member_ids.contains(&bot.id);
                                if ui.checkbox(&mut member, &bot.name).changed() {
                                    toggle_member = Some(bot.id.clone());
                                }
                            }
                        });
                    });
                }
            }
        });
        ui.separator();
        if let Some(id) = toggle_member {
            let members = &mut self.workspace.chats[index].member_ids;
            match members.iter().position(|m| m == &id) {
                Some(position) => { members.remove(position); }
                None => members.push(id),
            }
            self.workspace.chats[index].is_group = true;
            if let Err(error) = storage::save(&self.data_path, &self.workspace) {
                self.sessions.entry(index).or_default().error = Some(format!("Could not save group members: {error}"));
            }
        }
        if let Some(index) = next_chat {
            self.select_chat(index);
        }
        if let Some(bot_index) = profile {
            self.selected_bot = Some(self.workspace.bots[bot_index].id.clone());
            self.change_view(View::Bots);
        }
    }

    fn render_chat(&mut self, ui: &mut Ui) {
        let Some(&index) = self.selected_chats.get(&self.scope) else {
            self.header_opened = None;
            let title = self.scope.label(&self.workspace.bots);
            if let ChatScope::Bot(i) = self.scope {
                avatar(ui, Avatar::Bot(self.bot_avatars[i]), 54.0, 0.0);
            }
            ui.heading(title);
            if let ChatScope::Bot(bot_index) = self.scope {
                if ui.button("Start chat").clicked() {
                    self.create_chat(bot_index);
                }
            } else {
                ui.label(RichText::new("Choose a bot or start a new chat.").color(MUTED));
            }
            return;
        };
        self.render_chat_header(ui, index);
        let index = self.selected_chats[&self.scope];
        self.chat_connection_prompt(ui,index);
        let scope = self.chat_scopes[index];
        let current = &self.workspace.chats[index];
        let last_is_user = current.messages.last().is_some_and(|message| message.role == "user");
        let footer_height = if let ChatScope::Bot(bot_index) = scope {
            let extra = self.sessions.get(&index).is_some_and(|s| s.error.is_some() || s.unsaved_reply.is_some() || !s.actions.is_empty());
            let missing_model = self.workspace.bots[bot_index].connection.provider == Provider::Ollama && self.models.is_empty();
            if extra { 218.0 } else if missing_model { 167.0 } else { 138.0 }
        } else if scope == ChatScope::Groups {
            if self.sessions.get(&index).is_some_and(|s| s.error.is_some()) { 168.0 } else { 132.0 }
        } else { 44.0 };
        egui::TopBottomPanel::bottom(egui::Id::new(("chat-actions", index)))
            .exact_height(footer_height)
            .show_separator_line(false)
            .frame(panel_frame(BACKGROUND, Margin::symmetric(0, 8)))
            .show_inside(ui, |ui| {
                chat_column(ui, |ui| {
                    if let ChatScope::Bot(bot_index) = scope {
                        self.render_composer(ui, index, bot_index, last_is_user);
                    } else if scope == ChatScope::Groups {
                        self.render_group_composer(ui, index);
                    } else {
                        ui.label(RichText::new("Imported history \u{00b7} Read only").small().color(MUTED));
                    }
                });
            });

        let current = &self.workspace.chats[index];
        let visible_messages: Vec<_> = current.messages.iter().filter(|m| conversation_message(m)).collect();
        let count = visible_messages.len();
        let session = self.sessions.entry(index).or_default();
        let bot_label = match scope {
            ChatScope::Bot(bot_index) => self.workspace.bots[bot_index].name.as_str(),
            ChatScope::Groups => session.replying_bot.and_then(|bot| self.workspace.bots.get(bot))
                .map_or("The group", |bot| bot.name.as_str()),
            _ => "Assistant",
        };
        let start = *session.first_visible_page.get_or_insert_with(|| count.saturating_sub(MESSAGE_PAGE));
        let anchor = session.older_page_anchor.take();
        let now = ui.input(|input| input.time);
        let streamed = session.writing_since.is_some();
        if session.seen_rows.is_some_and(|seen| count > seen) && ui.style().animation_time > 0.0 && !streamed {
            session.arrival = Some((count - 1, now));
        }
        session.seen_rows = Some(count);
        let working_bot = match scope {
            ChatScope::Bot(bot_index) => Some(bot_index),
            ChatScope::Groups => session.replying_bot,
            _ => None,
        }.and_then(|bot| self.bot_avatars.get(bot).copied());
        let jump = std::mem::take(&mut session.jump_to_latest);
        let scroll = ScrollArea::vertical()
            .id_salt(("messages", &current.id))
            .auto_shrink([false, false])
            .stick_to_bottom(true)
            .show(ui, |ui| {
                chat_column(ui, |ui| {
                    let width = ui.available_width();
                    if width != session.layout_width {
                        session.row_heights.clear();
                        session.layout_width = width;
                    }
                    ui.add_space(8.0);
                    if start > 0 && ui.button(format!("Show older messages ({start})")).clicked() {
                        session.first_visible_page = Some(start.saturating_sub(MESSAGE_PAGE));
                        session.older_page_anchor = Some(start);
                    }
                    if count == 0 {
                        ui.add_space(44.0);
                        ui.vertical_centered(|ui| {
                            avatar(ui, Avatar::for_scope(scope, &self.bot_avatars), 68.0, 0.0);
                            ui.add_space(14.0);
                            let headline = match scope {
                                ChatScope::Bot(_) => format!("What can {bot_label} help with?"),
                                ChatScope::Groups => "Message the group — each bot replies in turn.".to_owned(),
                                _ => "This conversation is empty.".to_owned(),
                            };
                            ui.label(RichText::new(headline).size(23.0).strong().color(TEXT));
                            if let ChatScope::Bot(bot_index) = scope {
                                let bot = &self.workspace.bots[bot_index];
                                let active_model = bot.connection.effective_model(&self.workspace.openai_default_model);
                                let subtitle = if active_model.is_empty() {
                                    bot.connection.provider.label().to_owned()
                                } else {
                                    format!("{} · {}", bot.connection.provider.label(), active_model)
                                };
                                ui.add_space(4.0);
                                ui.label(RichText::new(subtitle).size(12.5).color(MUTED));
                            }
                        });
                        if let ChatScope::Bot(bot_index) = scope {
                            let provider = self.workspace.bots[bot_index].connection.provider;
                            let starters = starter_jobs_for(provider, !self.workspace.job_folder.is_empty());
                            ui.add_space(22.0);
                            let card_width = ((ui.available_width() - 12.0) * 0.5).clamp(180.0, 340.0);
                            egui::Grid::new(("starter-grid", bot_index))
                                .num_columns(2)
                                .spacing(Vec2::new(10.0, 10.0))
                                .show(ui, |ui| {
                                    for (idx, (label, prompt)) in starters.iter().enumerate() {
                                        let card = Button::new(
                                            RichText::new(format!("{label}\n{}", preview_line(prompt, 44)))
                                                .size(12.5)
                                                .color(TEXT),
                                        )
                                        .fill(SURFACE)
                                        .stroke(Stroke::new(1.0_f32, BORDER))
                                        .corner_radius(14)
                                        .min_size(Vec2::new(card_width, 56.0));
                                        if ui.add(card).clicked() {
                                            session.draft = (*prompt).to_owned();
                                        }
                                        if idx % 2 == 1 {
                                            ui.end_row();
                                        }
                                    }
                                });
                        }
                    }
                    let visible = ui.clip_rect().expand(64.0);
                    for (offset, message) in visible_messages[start..].iter().enumerate() {
                        let position = start + offset;
                        let top = ui.cursor().top();
                        if anchor == Some(position) {
                            ui.scroll_to_cursor_animation(Some(Align::Min), egui::style::ScrollAnimation::none());
                        }
                        // Off-screen messages keep their measured space without laying out Markdown.
                        if let Some(&height) = session.row_heights.get(&position) {
                            if top + height < visible.top() || top > visible.bottom() {
                                ui.add_space(height);
                                continue;
                            }
                        }
                        let entrance = session.arrival.filter(|&(row, _)| row == position)
                            .and_then(|(_, at)| row_entrance((now - at) as f32));
                        ui.push_id(position, |ui| {
                            if let Some((rise, alpha)) = entrance {
                                ui.add_space(rise);
                                if message.role != "user" { ui.multiply_opacity(alpha); }
                            }
                            #[cfg(windows)]
                            if let Some((time, date)) = group_time(position.checked_sub(1).map(|i| visible_messages[i]), message) {
                                ui.vertical_centered(|ui| {
                                    ui.label(RichText::new(format!("{date}   {time}")).small().color(MUTED));
                                });
                            }
                            render_message(ui, message);
                        });
                        let rise = entrance.map_or(0.0, |(rise, _)| rise);
                        if entrance.is_some() { ui.ctx().request_repaint(); }
                        session.row_heights.insert(position, ui.cursor().top() - top - rise);
                    }
                    if session.pending.is_some() {
                        let since = *session.working_since.get_or_insert(now);
                        if session.partial_text.is_empty() {
                            working_row(ui, working_bot, (now - since) as f32)
                                .on_hover_text(format!("{bot_label} is thinking…"));
                        } else {
                            let started = *session.writing_since.get_or_insert(now);
                            let entrance = row_entrance((now - started) as f32);
                            ui.push_id("in-progress", |ui| {
                                if let Some((rise, alpha)) = entrance {
                                    ui.add_space(rise);
                                    ui.multiply_opacity(alpha);
                                    ui.ctx().request_repaint();
                                }
                                panel_frame(BACKGROUND, Margin::symmetric(4, 10)).corner_radius(12)
                                    .show(ui, |ui| transcript::show(ui, &session.partial_text));
                            });
                        }
                    } else {
                        session.working_since = None;
                        session.writing_since = None;
                    }
                    if jump {
                        ui.scroll_to_cursor(Some(Align::Max));
                    }
                });
            });
        let distance_to_end = scroll.content_size.y - scroll.state.offset.y - scroll.inner_rect.height();
        if distance_to_end > scroll.inner_rect.height() * 0.75 {
            let center = scroll.inner_rect.center_bottom() - egui::vec2(0.0, 19.0);
            let rect = egui::Rect::from_center_size(center, Vec2::new(112.0, 27.0));
            let button = Button::new("Go to latest").fill(SURFACE).corner_radius(13);
            if ui.put(rect, button).clicked() {
                session.jump_to_latest = true;
                ui.ctx().request_repaint();
            }
        }
    }

    fn render_composer(&mut self, ui: &mut Ui, index: usize, bot_index: usize, last_is_user: bool) {
        let bot = &self.workspace.bots[bot_index];
        let provider = bot.connection.provider;
        let local = provider == Provider::Ollama;
        let has_key = self.configured_keys.contains(&provider) || self.session_keys.contains_key(&provider);
        let is_available = |model: &&String| self.models.contains(model);
        let model = if local {
            if bot.connection.model.is_empty() {
                Some(&bot.model).filter(is_available).or_else(|| self.models.first())
            } else {
                Some(&bot.connection.model).filter(is_available)
            }
        } else {
            Some(bot.connection.effective_model(&self.workspace.openai_default_model)).filter(|model| provider.is_plan() || (has_key && !model.trim().is_empty()))
        };

        if self.job_tools.scanning_chat(index) { ui.label("Checking job connections…"); }
        let mut open_providers = false;
        let mut change_model = false;
        let mut quick_model: Option<(Provider, String)> = None;
        let mut send = false;
        let mut queue_send = false;
        let mut stop_reply = false;
        let mut edit_failed = false;
        let mut dismiss_hint: Option<&'static str> = None;
        let mut retry = false;
        let mut retry_save = false;
        let mut review = false;
        let seen_stream_hint = self.hint_seen("streaming_stop_queue");
        let models_snapshot = self.models.clone();
        let openai_default = self.workspace.openai_default_model.clone();
        let session = self.sessions.entry(index).or_default();
        let streaming = session.pending.is_some();
        panel_frame(SURFACE, Margin::symmetric(14, 12))
            .stroke(Stroke::new(1.0_f32, BORDER))
            .corner_radius(22)
            .show(ui, |ui| {
                if streaming && !seen_stream_hint {
                    ui.horizontal_wrapped(|ui| {
                        ui.label(
                            RichText::new("Tip: keep typing to queue your next message, or click Stop to cancel this reply.")
                                .small()
                                .color(ACCENT),
                        );
                        if ui.small_button("Got it").clicked() {
                            dismiss_hint = Some("streaming_stop_queue");
                        }
                    });
                }
                if !session.queued_drafts.is_empty() {
                    let mut remove_idx = None;
                    let mut edit_idx = None;
                    for (qi, queued) in session.queued_drafts.iter().enumerate() {
                        ui.horizontal(|ui| {
                            ui.label(RichText::new(format!("Queued: {}", preview_line(queued, 54))).small().color(MUTED));
                            if ui.small_button("Edit").clicked() { edit_idx = Some(qi); }
                            if ui.small_button("Remove").clicked() { remove_idx = Some(qi); }
                        });
                    }
                    if let Some(qi) = edit_idx {
                        session.draft = session.queued_drafts.remove(qi);
                    } else if let Some(qi) = remove_idx {
                        session.queued_drafts.remove(qi);
                    }
                }
                let enter = compose_draft(ui, index, session, &bot_display_name(bot));

                let persisted = session.unsaved_reply.is_none();
                let ready = !streaming && persisted && session.actions.is_empty() && model.is_some();
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    if streaming {
                        let stop_btn = Button::new(RichText::new("Stop").strong().color(BACKGROUND))
                            .fill(WARNING)
                            .corner_radius(16)
                            .min_size(Vec2::new(56.0, 29.0));
                        if ui.add(stop_btn).on_hover_text("Cancel the in-progress reply").clicked() {
                            stop_reply = true;
                        }
                        let can_queue = !session.draft.trim().is_empty();
                        let q_btn = Button::new(RichText::new("Queue").strong().color(BACKGROUND))
                            .fill(ACCENT)
                            .corner_radius(16)
                            .min_size(Vec2::new(60.0, 29.0));
                        if ui.add_enabled(can_queue, q_btn).clicked() || (can_queue && enter) {
                            queue_send = true;
                        }
                    } else {
                        let button = Button::new(RichText::new("Send").strong().color(BACKGROUND))
                            .fill(ACCENT)
                            .corner_radius(16)
                            .min_size(Vec2::new(58.0, 29.0));
                        let browser_command = browser::application_request(&session.draft).is_some();
                        let can_send = ((job_connections::scan_request(&session.draft) || job_connections::gmail_request(&session.draft)) && self.job_tools.idle()) || browser_command || self.browser.accepts_reply(index, &session.draft) || (ready && !session.draft.trim().is_empty());
                        send = ui.add_enabled(can_send, button).on_hover_text("Enter to send · Shift+Enter for a new line").clicked()
                            || (can_send && enter);
                    }
                    ui.with_layout(Layout::left_to_right(Align::Center), |ui| {
                        if ui.button("+").on_hover_text("Add a file from this bot's library").clicked() {
                            self.bot_panel.open_library(bot_index);
                        }
                        let active = if !bot.connection.model.is_empty() { &bot.connection.model } else { model.filter(|m| !m.is_empty()).map_or(provider.label(), |m| m.as_str()) };
                        ui.menu_button(format!("Model · {}", preview_line(active, 22)), |ui| {
                            ui.label(RichText::new("Switch model").small().color(MUTED));
                            for m in models_snapshot.iter().take(5) {
                                if ui.selectable_label(provider == Provider::Ollama && active == m, format!("Ollama · {m}")).clicked() {
                                    quick_model = Some((Provider::Ollama, m.clone()));
                                    ui.close_menu();
                                }
                            }
                            for p in Provider::CLOUD {
                                let default_m = if p == Provider::OpenAi && !openai_default.is_empty() {
                                    openai_default.clone()
                                } else {
                                    provider::default_model(p).to_owned()
                                };
                                if ui.selectable_label(provider == p && active == default_m, format!("{} · {default_m}", p.label())).clicked() {
                                    quick_model = Some((p, default_m));
                                    ui.close_menu();
                                }
                            }
                            ui.separator();
                            if ui.button("All providers & custom model…").clicked() {
                                change_model = true;
                                ui.close_menu();
                            }
                        }).response.on_hover_text("Switch active model for this bot");
                        if !local && !provider.is_plan() && !has_key {
                            open_providers = ui.button("Add API key").clicked();
                        } else if provider.is_plan() {
                            open_providers = ui.small_button("Account").clicked();
                        }
                    });
                });
                if local && self.models.is_empty() && self.model_request.is_none() {
                    let hint = self.model_error.as_deref().unwrap_or("Install a local Ollama model and refresh.");
                    show_error(ui, Some(hint));
                }
                if local && !self.models.is_empty() && model.is_none() {
                    show_error(ui, Some("Selected model is unavailable. Choose an installed model."));
                }
                if session.failed || !persisted || !session.actions.is_empty() {
                    ui.horizontal_wrapped(|ui| {
                        if session.failed && last_is_user {
                            retry = ui.add_enabled(ready, Button::new("Retry reply")).clicked();
                            if ui.add_enabled(ready, Button::new("Edit & resend")).clicked() {
                                edit_failed = true;
                            }
                        }
                        if !persisted {
                            retry_save = ui.button("Retry saving reply").clicked();
                        } else if !session.actions.is_empty() {
                            review = ui.button(format!("Review actions ({})", session.actions.len())).clicked();
                        }
                    });
                }
                show_error(ui, session.error.as_deref());
            });
        let chosen_model = model.cloned();
        if let Some(hint_id) = dismiss_hint {
            self.mark_hint_seen(hint_id);
        }
        if retry_save {
            if let Some(reply) = self.sessions.entry(index).or_default().unsaved_reply.take() {
                self.save_reply(index, reply);
            }
        } else if stop_reply {
            let session = self.sessions.entry(index).or_default();
            session.pending = None;
            session.progress = None;
            session.partial_text.clear();
            session.error = Some("Reply stopped.".into());
        } else if queue_send {
            let session = self.sessions.entry(index).or_default();
            let text = session.draft.trim().to_owned();
            if !text.is_empty() {
                session.queued_drafts.push(text);
                session.draft.clear();
            }
        } else if edit_failed {
            if let Some(last) = self.workspace.chats[index].messages.pop() {
                let _ = storage::save(&self.data_path, &self.workspace);
                let session = self.sessions.entry(index).or_default();
                session.draft = last.text;
                session.failed = false;
                session.error = None;
            }
        } else if send || retry {
            let draft_is_special = send && {
                let draft = &self.sessions.entry(index).or_default().draft;
                job_connections::scan_request(draft)
                    || job_connections::gmail_request(draft)
                    || self.browser.accepts_reply(index, draft)
                    || browser::application_request(draft).is_some()
            };
            if draft_is_special {
                self.send_message(index, bot_index, String::new(), ui.ctx());
            } else if let Some(model) = chosen_model {
                if send {
                    self.send_message(index, bot_index, model, ui.ctx());
                } else {
                    self.launch_reply(index, bot_index, model, ui.ctx());
                }
            }
        }
        if let Some((new_provider, new_model)) = quick_model {
            self.workspace.bots[bot_index].connection.provider = new_provider;
            self.workspace.bots[bot_index].connection.model = new_model;
            let _ = storage::save(&self.data_path, &self.workspace);
        }
        if review {
            self.review_chat = Some(index);
        }
        if change_model {
            self.connection_feedback = None;
            self.model_picker = Some((bot_index, self.workspace.bots[bot_index].connection.clone()));
        }
        if open_providers {
            self.key_input.clear();
            self.key_feedback = None;
            self.selected_provider = provider;
            self.view = View::Providers;
        }
    }

    fn render_provider_list(&mut self, ui: &mut Ui) {
        ui.heading("Connections");
        for provider in [Provider::ChatGptPlan, Provider::ClaudePlan].into_iter().chain(Provider::CLOUD) {
            if rail_button(ui, provider.label(), self.selected_provider == provider).clicked()
                && provider != self.selected_provider
            {
                self.selected_provider = provider;
                self.key_input.clear();
                self.key_feedback = None;
            }
        }
    }

    fn render_provider(&mut self, ui: &mut Ui) {
        let provider = self.selected_provider;
        if provider.is_plan() {
            section_title(ui, "SUBSCRIPTION", provider.label());
            let (client, install) = if provider == Provider::ChatGptPlan {
                ("Codex CLI", "https://developers.openai.com/codex/cli/")
            } else {
                ("Claude Code", "https://code.claude.com/docs/en/quickstart")
            };
            ui.label(format!("Use an eligible subscription through {client}. Once signed in, choose this connection in a bot’s profile."));
            ui.hyperlink_to(format!("Get {client}"), install);
            ui.add_space(8.0);
            if ui.add_enabled(self.login_check.is_none(), Button::new("Check connection")).clicked() {
                let (sender, receiver) = mpsc::channel();
                let ctx = ui.ctx().clone();
                match thread::Builder::new().name("subscription-status".into()).spawn(move || {
                    let _ = sender.send(crate::subscription::check_login(provider).map_err(|e| format!("{e:#}")));
                    ctx.request_repaint();
                }) {
                    Ok(_) => self.login_check = Some((provider, receiver)),
                    Err(error) => { self.login_status.insert(provider, (error.to_string(), true)); }
                }
            }
            if self.login_check.as_ref().is_some_and(|(p, _)| *p == provider) {
                ui.spinner();
            } else {
                show_feedback(ui, self.login_status.get(&provider));
            }
            if ui.button(format!("Sign in with {client}")).clicked() {
                self.key_feedback = Some(match crate::subscription::sign_in(provider) {
                    Ok(()) => ("Sign-in started. Complete the provider’s prompts, then open your bot’s chat.".into(), false),
                    Err(error) => (format!("{error:#}"), true),
                });
            }
            show_feedback(ui, self.key_feedback.as_ref());
            return;
        }
        section_title(ui, "PROVIDER API KEY", provider.label());
        ui.hyperlink_to(format!("1. Get your {} API key", provider.label()), provider::key_page(provider));
        ui.label("2. Paste it below and click Connect.");
        let saved = self.configured_keys.contains(&provider);
        let temporary = self.session_keys.contains_key(&provider);
        let status = if temporary { "Using a session key" } else if saved { "Key saved" } else { "No key configured" };
        ui.label(RichText::new(status).color(MUTED));
        ui.label("Save a key in Windows Credential Manager or use it until you close the app. Your provider applies its API billing and model access.");
        ui.add_space(10.0);
        let mut edit = TextEdit::singleline(&mut self.key_input)
            .id_salt(("api-key", provider))
            .password(true)
            .char_limit(2560)
            .hint_text(if saved || temporary { "Paste a replacement API key" } else { "Paste API key" })
            .desired_width(360.0)
            .show(ui);
        edit.state.clear_undoer();
        edit.state.store(ui.ctx(), edit.response.id);
        ui.horizontal_wrapped(|ui| {
            let has_input = !self.key_input.trim().is_empty();
            let checking = self.key_check.is_some();
            if ui.add_enabled(has_input && !checking, Button::new(RichText::new("Connect").strong())).on_hover_text("Checks the key with the provider, then saves it").clicked() {
                let key = self.key_input.clone();
                let (tx, rx) = mpsc::channel();
                let ctx = ui.ctx().clone();
                self.key_check = Some((provider, rx));
                self.key_feedback = Some(("Testing key with provider…".into(), false));
                thread::spawn(move || {
                    let _ = tx.send(provider::verify_key(provider, &key));
                    ctx.request_repaint();
                });
            }
            if ui.add_enabled(has_input, Button::new("Save on this device")).clicked() {
                let result = provider::save_key(provider, &self.key_input);
                match result {
                    Ok(()) => {
                        self.key_input.clear();
                        self.session_keys.remove(&provider);
                        if provider == Provider::OpenAi { self.openai_models = Default::default(); }
                        self.configured_keys.insert(provider);
                        self.key_feedback = Some(("API key saved.".into(), false));
                    }
                    Err(error) => self.key_feedback = Some((format!("{error:#}"), true)),
                }
            }
            if ui.add_enabled(has_input, Button::new("Use for this session")).clicked() {
                match provider::validate_key(&self.key_input) {
                    Ok(key) => {
                        self.session_keys.insert(provider, key.to_owned());
                        if provider == Provider::OpenAi { self.openai_models = Default::default(); }
                        self.key_input.clear();
                        self.key_feedback = Some(("Using the API key for this session.".into(), false));
                    }
                    Err(error) => self.key_feedback = Some((error.to_string(), true)),
                }
            }
            if temporary && ui.button("Forget session key").clicked() {
                self.key_input.clear();
                self.session_keys.remove(&provider);
                if provider == Provider::OpenAi { self.openai_models = Default::default(); }
                self.key_feedback = Some(("Session key removed.".into(), false));
            }
            if saved && ui.button("Remove saved key").clicked() {
                self.key_input.clear();
                match provider::remove_key(provider) {
                    Ok(()) => {
                        self.configured_keys.remove(&provider);
                        if provider == Provider::OpenAi { self.openai_models = Default::default(); }
                        self.key_feedback = Some(("API key removed.".into(), false));
                    }
                    Err(error) => self.key_feedback = Some((format!("{error:#}"), true)),
                }
            }
        });
        if provider == Provider::OpenAi {
            ui.separator();
            ui.heading("Default chat model");
            ui.weak("Used by OpenAI bots that follow the API default.");
            self.openai_models.show(ui, &mut self.openai_default_draft, self.session_keys.get(&provider),
                self.configured_keys.contains(&provider), None);
            let choice = self.openai_default_draft.trim();
            if ui.add_enabled(!choice.is_empty() && choice != self.workspace.openai_default_model,
                Button::new("Save default model")).clicked() {
                let previous = std::mem::replace(&mut self.workspace.openai_default_model, choice.to_owned());
                match storage::save(&self.data_path, &self.workspace) {
                    Ok(()) => self.key_feedback = Some(("Default model saved.".into(), false)),
                    Err(e) => {
                        self.workspace.openai_default_model = previous;
                        self.key_feedback = Some((format!("Could not save default model: {e}"), true));
                    }
                }
            }
        }
        show_feedback(ui, self.key_feedback.as_ref());
    }

    fn finish_action(&mut self, index: usize, approve: bool, ctx: &Context) {
        let ChatScope::Bot(bot_index) = self.chat_scopes[index] else {
            return;
        };
        let bot = &self.workspace.bots[bot_index];
        let session = self.sessions.entry(index).or_default();
        let Some(action) = session.actions.first() else {
            return;
        };
        if approve && !matches!(action, Action::UseConnector { .. })
            && (bot.connection.provider == Provider::Ollama || !bot.connection.workspace_actions) {
            session.error = Some("Enable app actions for this bot before approving, or decline this action.".into());
            return;
        }

        let chat_count = self.workspace.chats.len();
        let routine_count = self.workspace.routines.len();
        let mut old_title = None;
        let mut connector = None;
        let outcome = if approve {
            match action {
                Action::UseConnector { task } => {
                    if !self.job_tools.idle() || self.browser.active() {
                        session.error=Some("Finish the active connection task, then approve again.".into());
                        return;
                    }
                    connector=Some(*task);
                    format!("Approved: {}",task.label())
                }
                Action::CreateChat { title } => {
                    self.workspace.chats.push(new_bot_chat(&bot.id, title.clone()));
                    format!("Created chat “{title}” for {}.", bot.name)
                }
                Action::RenameChat { title } => {
                    old_title = Some(std::mem::replace(&mut self.workspace.chats[index].title, title.clone()));
                    format!("Renamed this chat to “{title}”.")
                }
                Action::DraftRoutine { name, prompt } => {
                    self.workspace.routines.push(Routine {
                        id: Uuid::new_v4().to_string(),
                        name: name.clone(),
                        prompt: prompt.clone(),
                        bot_id: Some(bot.id.clone()),
                        created_here: true,
                        ..Routine::default()
                    });
                    format!("Saved paused routine “{name}” for {}.", bot.name)
                }
            }
        } else {
            format!("Declined action · {}", action.label())
        };
        self.workspace.chats[index].messages.push(new_message("app", outcome));
        if let Err(error) = storage::save(&self.data_path, &self.workspace) {
            self.workspace.chats[index].messages.pop();
            if let Some(title) = old_title {
                self.workspace.chats[index].title = title;
            }
            self.workspace.chats.truncate(chat_count);
            self.workspace.routines.truncate(routine_count);
            session.error = Some(format!("Could not save the action: {error}"));
            return;
        }

        if self.workspace.chats.len() > chat_count {
            self.chat_scopes.push(ChatScope::Bot(bot_index));
        }
        if self.workspace.routines.len() > routine_count && self.selected_routine.is_none() {
            self.selected_routine = Some(self.workspace.routines[routine_count].id.clone());
        }
        self.search_dirty = true;
        session.actions.remove(0);
        session.error = None;
        if session.actions.is_empty() {
            self.review_chat = None;
        }
        use provider::ConnectedTask::*;
        match connector {
            Some(GmailConfirmations)=>self.chat_job("gmail",index,ctx),
            Some(JobScan)=>self.chat_job("scan",index,ctx),
            Some(LinkedInJobs)=>self.browser.open(index,browser::ACCOUNT_SITES[0].1),
            Some(SeekJobs)=>self.browser.open(index,browser::ACCOUNT_SITES[1].1),
            None=>{}
        }
    }

    fn render_action_review(&mut self, ctx: &Context) {
        let Some(index) = self.review_chat else {
            return;
        };
        let Some(session) = self.sessions.get(&index) else {
            return;
        };
        let Some(action) = session.actions.first() else {
            return;
        };
        let ChatScope::Bot(bot_index) = self.chat_scopes[index] else {
            return;
        };
        let bot = &self.workspace.bots[bot_index];
        let can_approve = bot.connection.provider != Provider::Ollama && bot.connection.workspace_actions;
        let mut open = true;
        let mut decision = None;
        egui::Window::new("Review app action")
            .open(&mut open)
            .collapsible(false)
            .default_width(410.0)
            .show(ctx, |ui| {
                ui.heading(action.label());
                ui.label(format!("{} · {}", bot.name, display_chat_title(&self.workspace.chats[index])));
                ScrollArea::vertical().max_height(220.0).show(ui, |ui| match action {
                    Action::UseConnector { .. } => {ui.label("This chat will ask you to connect if needed.");}
                    Action::CreateChat { title } | Action::RenameChat { title } => {
                        detail_card(ui, "Proposed title", title, false);
                    }
                    Action::DraftRoutine { name, prompt } => {
                        detail_card(ui, "Routine name", name, false);
                        detail_card(ui, "Prompt", prompt, false);
                    }
                });
                if !can_approve {
                    ui.label("App actions are disabled for this bot.");
                }
                show_error(ui, session.error.as_deref());
                ui.horizontal(|ui| {
                    if ui.add_enabled(can_approve, Button::new("Approve")).clicked() {
                        decision = Some(true);
                    }
                    if ui.button("Decline").clicked() {
                        decision = Some(false);
                    }
                });
            });
        if let Some(approve) = decision {
            self.finish_action(index, approve,ctx);
        } else if !open {
            self.review_chat = None;
        }
    }

    fn render_bot(&mut self, ui: &mut Ui) {
        let index = self
            .selected_bot
            .as_ref()
            .and_then(|id| self.workspace.bots.iter().position(|bot| &bot.id == id));
        let Some(index) = index else {
            section_title(ui, "BOT PROFILE", "No bot selected");
            ui.label(RichText::new("Imported profiles appear here.").color(MUTED));
            return;
        };
        let bot = &self.workspace.bots[index];
        if self.connection_edit.as_ref().is_none_or(|(selected, _)| *selected != index) {
            self.connection_edit = Some((index, bot.connection.clone()));
            self.connection_feedback = None;
        }
        let (_, edit) = self.connection_edit.as_mut().unwrap();
        ui.horizontal(|ui| {
            avatar(ui, Avatar::Bot(self.bot_avatars[index]), 48.0, 0.0);
            ui.vertical(|ui| section_title(ui, "BOT PROFILE", &bot.name));
        });
        if !bot.title.trim().is_empty() {
            ui.label(RichText::new(&bot.title).size(16.0).color(MUTED));
        }
        ui.add_space(12.0);
        let mut open = false;
        ui.horizontal_wrapped(|ui| {
            if ui.button("Rename bot").clicked() {
                self.rename = Some(RenameBot { index, name: bot.name.clone(), error: None });
            }
            open = ui.button("Open chats").clicked();
        });
        show_error(ui, self.create_error.as_deref());
        ui.add_space(14.0);
        let mut save_connection = false;
        ScrollArea::vertical().id_salt(("profile", &bot.id)).show(ui, |ui| {
            ui.heading("Model connection");
            let previous_provider = edit.provider;
            egui::ComboBox::from_id_salt("profile-provider")
                .selected_text(edit.provider.label())
                .show_ui(ui, |ui| {
                    for provider in [Provider::Ollama, Provider::ChatGptPlan, Provider::ClaudePlan].into_iter().chain(Provider::CLOUD) {
                        ui.selectable_value(&mut edit.provider, provider, provider.label());
                    }
                });
            if edit.provider != previous_provider {
                edit.model.clear();
                edit.workspace_actions = false;
            }
            let cloud = edit.provider != Provider::Ollama;
            if cloud {
                if edit.provider == Provider::OpenAi {
                    self.openai_models.show(ui, &mut edit.model, self.session_keys.get(&Provider::OpenAi),
                        self.configured_keys.contains(&Provider::OpenAi), Some(&self.workspace.openai_default_model));
                } else {
                ui.label(if edit.provider.is_plan() { "Model override (optional)" } else { "Model ID" });
                ui.add(TextEdit::singleline(&mut edit.model)
                    .hint_text("Model ID from your provider")
                    .char_limit(200)
                    .desired_width(320.0));
                }
                if !edit.provider.is_plan() {
                    ui.checkbox(&mut edit.workspace_actions, "Allow this model to propose app actions");
                }
                ui.label(RichText::new(format!(
                    "Replies send this bot’s instructions and recent chat messages to {}.",
                    edit.provider.label()
                )).color(MUTED));
                if edit.provider.is_plan() {
                    ui.label(RichText::new("Manage subscription sign-in in Settings → Providers. Leave the model blank to use the provider default.").color(MUTED));
                } else if !self.configured_keys.contains(&edit.provider) && !self.session_keys.contains_key(&edit.provider) {
                    ui.label(RichText::new("Add this provider’s API key in Providers.").color(WARNING));
                }
            }
            save_connection = ui.add_enabled(
                edit != &bot.connection && (!cloud || edit.provider.is_plan() || !edit.effective_model(&self.workspace.openai_default_model).trim().is_empty()),
                Button::new("Save connection"),
            ).clicked();
            show_feedback(ui, self.connection_feedback.as_ref());
            ui.separator();
            if !bot.description.trim().is_empty() {
                detail_card(ui, "Description", &bot.description, false);
            }
            if !bot.model.trim().is_empty() {
                detail_card(ui, "Original model", &bot.model, false);
            }
            detail_card(ui, "Instructions", &bot.instructions, false);
        });
        if save_connection {
            edit.model = edit.model.trim().to_owned();
            let previous = std::mem::replace(&mut self.workspace.bots[index].connection, edit.clone());
            match storage::save(&self.data_path, &self.workspace) {
                Ok(()) => self.connection_feedback = Some(("Connection saved.".into(), false)),
                Err(error) => {
                    self.workspace.bots[index].connection = previous;
                    self.connection_feedback = Some((format!("Could not save connection: {error}"), true));
                }
            }
        }
        if open {
            self.select_scope(ChatScope::Bot(index));
            self.view = View::Chats;
        }
    }

    fn render_routine(&self, ui: &mut Ui) {
        let Some(routine) = self
            .selected_routine
            .as_ref()
            .and_then(|id| self.workspace.routines.iter().find(|routine| &routine.id == id))
        else {
            section_title(ui, "ROUTINE", "No routine selected");
            ui.label(RichText::new("Imported routines appear here.").color(MUTED));
            return;
        };
        section_title(ui, "ROUTINE", &routine.name);
        ui.label(RichText::new(format!("Paused in {}", crate::brand::APP_NAME)).color(WARNING).strong());
        if !routine.created_here {
            let state = if routine.was_enabled { "Enabled in Dusk Bot" } else { "Disabled in Dusk Bot" };
            ui.label(RichText::new(state).color(MUTED));
        }
        ui.add_space(14.0);
        ScrollArea::vertical().id_salt(("routine", &routine.id)).show(ui, |ui| {
            if let Some(bot) = routine.bot_id.as_ref().and_then(|id| self.workspace.bots.iter().find(|bot| &bot.id == id)) {
                detail_card(ui, "Assigned bot", &bot.name, false);
            }
            let schedule = if routine.schedule.is_null() {
                "No stored schedule".to_owned()
            } else {
                serde_json::to_string_pretty(&routine.schedule).unwrap_or_else(|_| "Schedule unavailable".into())
            };
            let heading = if routine.created_here { "Schedule" } else { "Imported schedule" };
            detail_card(ui, heading, &schedule, true);
            detail_card(ui, "Prompt", &routine.prompt, false);
        });
    }

    fn render(&mut self, ctx: &Context) {
        self.poll_job_tools(ctx);
        self.browser.poll();
        if let Some((chat, jobs)) = self.browser.take_jobs() {
            let session = self.sessions.entry(chat).or_default();
            if jobs.is_empty() {
                session.error = Some("No job listings found on the open page. Open a job search results page, then try again.".into());
            } else {
                session.draft = jobs;
            }
        }
        self.render_sidebar(ctx);
        self.render_bot_panel(ctx);
        egui::CentralPanel::default()
            .frame(panel_frame(BACKGROUND, Margin::symmetric(22, 12)))
            .show(ctx, |ui| match self.view {
                View::Chats => self.render_chat(ui),
                View::Bots => self.render_bot(ui),
                View::Routines => self.render_routine(ui),
                View::Providers => self.render_provider(ui),
                View::Connections => self.job_connections(ui),
                View::Import => self.render_migration(ui),
                View::Vault => self.vault.show(ui),
            });
        self.render_action_review(ctx);
        self.render_new_bot(ctx);
        self.render_rename(ctx);
        self.browser.setup_dialog(ctx);
        self.render_model_picker(ctx);
    }

    fn render_rename(&mut self, ctx: &Context) {
        let Some(form) = self.rename.as_mut() else { return };
        let mut save = false;
        let mut cancel = false;
        let modal = egui::Modal::new(egui::Id::new("rename-bot")).show(ctx, |ui| {
            ui.set_width(300.0);
            ui.heading("Rename bot");
            ui.label("Bot name");
            let input = ui.add(TextEdit::singleline(&mut form.name).char_limit(60).desired_width(f32::INFINITY));
            if input.changed() { form.error = None; }
            show_error(ui, form.error.as_deref());
            let valid = !form.name.trim().is_empty();
            ui.horizontal(|ui| {
                save = ui.add_enabled(valid, Button::new("Save name")).clicked()
                    || (valid && input.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter)));
                cancel = ui.button("Cancel").clicked();
            });
        });
        if save {
            let index = form.index;
            let name = form.name.clone();
            match self.rename_bot(index, &name) {
                Ok(()) => self.rename = None,
                Err(error) => self.rename.as_mut().unwrap().error = Some(format!("Could not save name: {error}")),
            }
        } else if cancel || modal.should_close() {
            self.rename = None;
        }
    }

    fn rename_bot(&mut self, index: usize, name: &str) -> anyhow::Result<()> {
        let name = name.trim();
        anyhow::ensure!(!name.is_empty() && name.chars().count() <= 60, "Enter a name of 1 to 60 characters.");
        let previous = std::mem::replace(&mut self.workspace.bots[index].name, name.to_owned());
        if let Err(error) = storage::save(&self.data_path, &self.workspace) {
            self.workspace.bots[index].name = previous;
            return Err(error);
        }
        self.search_dirty = true;
        Ok(())
    }

    fn render_model_picker(&mut self, ctx: &Context) {
        let Some((index, edit)) = &mut self.model_picker else { return; };
        let index = *index;
        let mut apply = false;
        let mut refresh = false;
        let mut close = false;
        egui::Modal::new(egui::Id::new("chat-model-picker")).show(ctx, |ui| {
            ui.set_width(320.0);
            ui.heading(format!("Model for {}", self.workspace.bots[index].name));
            ui.label("Provider");
            let previous = edit.provider;
            egui::ComboBox::from_id_salt("chat-provider").selected_text(previous.label()).show_ui(ui, |ui| {
                for p in [Provider::Ollama, Provider::ChatGptPlan, Provider::ClaudePlan].into_iter().chain(Provider::CLOUD) {
                    ui.selectable_value(&mut edit.provider, p, p.label());
                }
            });
            if previous != edit.provider { edit.model.clear(); edit.workspace_actions = false; }
            if edit.provider == Provider::Ollama {
                ui.label("Local model");
                egui::ComboBox::from_id_salt("chat-local-model")
                    .selected_text(if edit.model.is_empty() { "Automatic" } else { &edit.model })
                    .show_ui(ui, |ui| {
                        ui.selectable_value(&mut edit.model, String::new(), "Automatic");
                        for name in &self.models { ui.selectable_value(&mut edit.model, name.clone(), name); }
                    });
                refresh = ui.add_enabled(self.model_request.is_none(), Button::new("Refresh local models")).clicked();
                show_error(ui, self.model_error.as_deref());
            } else if edit.provider == Provider::OpenAi {
                    self.openai_models.show(ui, &mut edit.model, self.session_keys.get(&Provider::OpenAi),
                        self.configured_keys.contains(&Provider::OpenAi), Some(&self.workspace.openai_default_model));
            } else {
                ui.label(if edit.provider.is_plan() { "Model ID (optional)" } else { "Model ID" });
                ui.add(TextEdit::singleline(&mut edit.model).char_limit(200).hint_text(
                    if edit.provider.is_plan() { "Use the plan default" } else { "Enter your provider’s model ID" }
                ));
            }
            show_feedback(ui, self.connection_feedback.as_ref());
            ui.horizontal(|ui| {
                let valid = edit.provider == Provider::Ollama || edit.provider.is_plan() || !edit.effective_model(&self.workspace.openai_default_model).trim().is_empty();
                apply = ui.add_enabled(valid, Button::new("Use model")).clicked();
                close = ui.button("Cancel").clicked();
            });
        });
        if apply {
            edit.model = edit.model.trim().to_owned();
            let previous = std::mem::replace(&mut self.workspace.bots[index].connection, edit.clone());
            match storage::save(&self.data_path, &self.workspace) {
                Ok(()) => { self.connection_edit = None; close = true; }
                Err(error) => {
                    self.workspace.bots[index].connection = previous;
                    self.connection_feedback = Some((format!("Could not save model: {error}"), true));
                }
            }
        }
        if close { self.model_picker = None; self.connection_feedback = None; }
        if refresh { self.refresh_models(); }
    }

    fn render_new_bot(&mut self, ctx: &Context) {
        let Some(bot) = self.new_bot.as_mut() else { return; };
        let mut create = false;
        let mut cancel = false;
        egui::Modal::new(egui::Id::new("new-bot")).show(ctx, |ui| {
            ui.set_width(350.0);
            ui.heading("New bot");
            ui.label("Name");
            ui.add(TextEdit::singleline(&mut bot.name).hint_text("e.g. Atlas").char_limit(60).desired_width(f32::INFINITY));
            ui.label("Role (optional)");
            ui.add(TextEdit::singleline(&mut bot.title).hint_text("e.g. Research assistant").char_limit(100).desired_width(f32::INFINITY));
            ui.label("Instructions (optional)");
            ui.add(TextEdit::multiline(&mut bot.instructions).desired_rows(3).desired_width(f32::INFINITY));
            show_error(ui, self.create_error.as_deref());
            ui.horizontal(|ui| {
                create = ui.add_enabled(!bot.name.trim().is_empty(), Button::new("Create bot")).clicked();
                cancel = ui.button("Cancel").clicked();
            });
        });
        if cancel { self.new_bot = None; self.create_error = None; }
        else if create { self.save_new_bot(); }
    }

    fn save_new_bot(&mut self) {
        let Some(mut bot) = self.new_bot.clone() else { return; };
        bot.name = bot.name.trim().to_owned();
        if bot.name.is_empty() { return; }
        bot.id = Uuid::new_v4().to_string();
        let chat = new_bot_chat(&bot.id, format!("Chat with {}", bot.name));
        bot.primary_thread = chat.id.clone();
        let index = self.workspace.bots.len();
        let thread = self.workspace.chats.len();
        self.workspace.bots.push(bot);
        self.workspace.chats.push(chat);
        if let Err(error) = storage::save(&self.data_path, &self.workspace) {
            self.workspace.bots.pop();
            self.workspace.chats.pop();
            self.create_error = Some(format!("Could not save the bot: {error}"));
            return;
        }
        self.bot_avatars = assign_avatars(&self.workspace.bots);
        let scope = ChatScope::Bot(index);
        self.chat_scopes.push(scope);
        self.select_scope(scope);
        self.selected_chats.insert(scope, thread);
        self.new_bot = None;
        self.view = View::Chats;
    }
}

impl eframe::App for App {
    fn update(&mut self, ctx: &Context, _: &mut eframe::Frame) {
        if !self.styled {
            let mut style = (*ctx.style()).clone();
            style.visuals = egui::Visuals::dark();
            style.visuals.override_text_color = Some(TEXT);
            style.visuals.panel_fill = BACKGROUND;
            style.visuals.extreme_bg_color = BACKGROUND;
            style.visuals.selection.bg_fill = USER_SURFACE;
            style.visuals.widgets.inactive.bg_fill = SURFACE;
            style.visuals.widgets.hovered.bg_fill = USER_SURFACE;
            style.spacing.button_padding = Vec2::new(10.0, 5.0);
            for widgets in [&mut style.visuals.widgets.inactive, &mut style.visuals.widgets.hovered,
                            &mut style.visuals.widgets.active, &mut style.visuals.widgets.open] {
                widgets.corner_radius = egui::CornerRadius::same(8);
            }
            style.spacing.item_spacing = Vec2::new(8.0, 8.0);
            ctx.set_style(style);
            self.styled = true;
            self.refresh_models();
            self.configured_keys = Provider::CLOUD.into_iter()
                .filter(|provider| provider::read_key(*provider).is_ok_and(|key| key.is_some()))
                .collect();
        }
        self.poll_models();
        if let Some((provider, receiver)) = &self.login_check {
            let result = match receiver.try_recv() {
                Ok(result) => Some(result),
                Err(TryRecvError::Disconnected) => Some(Err("Connection check stopped.".into())),
                Err(TryRecvError::Empty) => None,
            };
            if let Some(result) = result {
                self.login_status.insert(*provider, match result {
                    Ok(()) => ("Signed in and ready to use.".into(), false),
                    Err(error) => (error, true),
                });
                self.login_check = None;
            }
        }
        if let Some((provider, receiver)) = &self.key_check {
            match receiver.try_recv() {
                Ok(outcome) => {
                    let provider = *provider;
                    let ok = outcome.is_ok();
                    let mut msg = if ok { format!("✓ {}", outcome.message()) } else { outcome.message().to_owned() };
                    if ok && !self.key_input.trim().is_empty() {
                        if provider::save_key(provider, &self.key_input).is_ok() {
                            self.session_keys.remove(&provider);
                            self.configured_keys.insert(provider);
                            msg.push_str(" Saved on this device.");
                        } else if let Ok(key) = provider::validate_key(&self.key_input) {
                            self.session_keys.insert(provider, key.to_owned());
                            msg.push_str(" Connected until you close Silas (this device could not save it).");
                        }
                        if provider == Provider::OpenAi { self.openai_models = Default::default(); }
                        self.key_input.clear();
                    }
                    self.key_feedback = Some((msg, !ok));
                    self.key_check = None;
                }
                Err(TryRecvError::Disconnected) => {
                    self.key_feedback = Some(("Key check stopped.".into(), true));
                    self.key_check = None;
                }
                Err(TryRecvError::Empty) => {}
            }
        }
        if self.workspace.reduced_motion && ctx.style().animation_time > 0.0 {
            let mut style = (*ctx.style()).clone();
            style.animation_time = 0.0;
            ctx.set_style(style);
        }
        self.poll_replies(ctx);
        if self.model_request.is_some() {
            ctx.request_repaint_after(Duration::from_millis(100));
        }
        self.render(ctx);
    }
}

fn compose_draft(ui: &mut Ui, index: usize, session: &mut ChatSession, bot: &str) -> bool {
    let id = egui::Id::new(("composer", index));
    let focused = ui.memory(|memory| memory.has_focus(id));
    let mut submit = false;
    if focused {
        ui.input(|input| {
            let mut ime_in_frame = session.composing_ime;
            for event in &input.events {
                match event {
                    egui::Event::Ime(event) => {
                        ime_in_frame = true;
                        session.composing_ime = matches!(event, egui::ImeEvent::Enabled | egui::ImeEvent::Preedit(_));
                    }
                    egui::Event::Key { key: egui::Key::Enter, pressed: true, repeat: false, modifiers, .. }
                        if modifiers.is_none() => submit = true,
                    _ => {}
                }
            }
            submit &= !ime_in_frame;
        });
    } else {
        session.composing_ime = false;
    }
    ScrollArea::vertical().id_salt(("draft-scroll", index)).max_height(94.0).show(ui, |ui| {
        ui.add(
            TextEdit::multiline(&mut session.draft)
                .id(id)
                .return_key(egui::KeyboardShortcut::new(egui::Modifiers::SHIFT, egui::Key::Enter))
                .desired_width(f32::INFINITY)
                .desired_rows(2)
                .hint_text(format!("Message {bot}"))
                .frame(false),
        );
    });
    submit
}

fn panel_frame(fill: Color32, margin: Margin) -> Frame {
    Frame::new().fill(fill).inner_margin(margin)
}

fn nav_button(ui: &mut Ui, label: &str, selected: bool) -> egui::Response {
    ui.add(
        Button::new(RichText::new(label).strong().color(if selected { ACCENT } else { MUTED }))
            .fill(if selected { USER_SURFACE } else { RAIL })
            .corner_radius(7)
            .min_size(Vec2::new(50.0, 29.0)),
    )
}

const ATLAS_COLS: usize = 3;
const PORTRAITS: usize = ATLAS_COLS * ATLAS_COLS;

// Bots are stored in creation order. Probe within each sheet of nine so appending a
// bot or renaming one leaves all existing portraits in place.
fn assign_avatars(bots: &[Bot]) -> Vec<usize> {
    let mut assignments = Vec::with_capacity(bots.len());
    for (sheet, group) in bots.chunks(PORTRAITS).enumerate() {
        let mut used = [false; PORTRAITS];
        for bot in group {
            let hash = bot.id.bytes().fold(2166136261u32, |h, b| (h ^ u32::from(b)).wrapping_mul(16777619));
            let mut slot = hash as usize % PORTRAITS;
            while used[slot] { slot = (slot + 1) % PORTRAITS; }
            used[slot] = true;
            assignments.push(sheet * PORTRAITS + slot);
        }
    }
    assignments
}

#[derive(Clone, Copy)]
enum Avatar { Bot(usize), Group, Other }

impl Avatar {
    fn for_scope(scope: ChatScope, assignments: &[usize]) -> Self {
        match scope {
            ChatScope::Bot(i) => Self::Bot(assignments[i]),
            ChatScope::Groups => Self::Group,
            _ => Self::Other,
        }
    }
}

fn portrait_texture(ctx: &Context) -> egui::TextureHandle {
    let id = egui::Id::new("bot-portrait-sheet");
    let cached = ctx.data(|d| d.get_temp::<egui::TextureHandle>(id));
    cached.unwrap_or_else(|| {
        let sheet = eframe::icon_data::from_png_bytes(include_bytes!("../assets/avatars.png"))
            .expect("invalid bundled bot portrait sheet");
        let image = egui::ColorImage::from_rgba_unmultiplied(
            [sheet.width as usize, sheet.height as usize], &sheet.rgba);
        let texture = ctx.load_texture("Bot portraits", image, egui::TextureOptions::LINEAR);
        ctx.data_mut(|d| d.insert_temp(id, texture.clone()));
        texture
    })
}

// A completed or disabled entrance never requests another frame.
fn entrance_pulse(elapsed: f64, animation_time: f32) -> Option<f32> {
    let duration = (animation_time * 3.0).min(0.45);
    let elapsed = elapsed as f32;
    (0.0..duration).contains(&elapsed)
        .then(|| (std::f32::consts::PI * elapsed / duration).sin())
}

fn row_entrance(elapsed: f32) -> Option<(f32, f32)> {
    const DURATION: f32 = 0.24;
    (0.0..DURATION).contains(&elapsed).then(|| {
        let eased = 1.0 - (1.0 - elapsed / DURATION).powi(3);
        (12.0 * (1.0 - eased), eased)
    })
}

struct WorkingMotion { opacity: f32, scale: f32, lift: f32, tilt: f32 }

fn working_motion(elapsed: f32) -> WorkingMotion {
    const ARRIVE: f32 = 0.38;
    const CYCLE: f32 = 1.15;
    let arrived = 1.0 - (1.0 - (elapsed / ARRIVE).clamp(0.0, 1.0)).powi(3);
    let swing = (1.0 - (std::f32::consts::TAU * (elapsed / CYCLE).fract()).cos()) * 0.5;
    WorkingMotion {
        opacity: arrived,
        scale: (0.82 + 0.18 * arrived) * (0.98 + 0.05 * swing),
        lift: 3.0 * swing,
        tilt: (-2.0 + 5.0 * swing).to_radians(),
    }
}

fn typing_dot(elapsed: f32, dot: usize) -> f32 {
    const CYCLE: f32 = 1.2;
    let turn = ((elapsed - dot as f32 * 0.16) / CYCLE).rem_euclid(1.0);
    if turn < 0.5 { (std::f32::consts::PI * turn / 0.5).sin() } else { 0.0 }
}

fn paint_portrait(ui: &Ui, index: usize, center: egui::Pos2, diameter: f32, angle: f32, opacity: f32) {
    const SEGMENTS: usize = 48;
    let slot = index % PORTRAITS;
    let side = 1.0 / ATLAS_COLS as f32;
    let tile = egui::pos2(((slot % ATLAS_COLS) as f32 + 0.5) * side, ((slot / ATLAS_COLS) as f32 + 0.5) * side);
    let tint = Color32::WHITE.gamma_multiply(opacity);
    let mut mesh = egui::Mesh::with_texture(portrait_texture(ui.ctx()).id());
    mesh.vertices.push(egui::epaint::Vertex { pos: center, uv: tile, color: tint });
    for step in 0..SEGMENTS {
        let around = std::f32::consts::TAU * step as f32 / SEGMENTS as f32;
        mesh.vertices.push(egui::epaint::Vertex {
            pos: center + Vec2::angled(around + angle) * diameter * 0.5,
            uv: tile + Vec2::angled(around) * side * 0.5,
            color: tint,
        });
        mesh.add_triangle(0, 1 + step as u32, 1 + ((step + 1) % SEGMENTS) as u32);
    }
    ui.painter().add(mesh);
}

fn working_row(ui: &mut Ui, index: Option<usize>, elapsed: f32) -> egui::Response {
    let still = ui.style().animation_time <= 0.0;
    let elapsed = if still { 0.38 } else { elapsed };
    let motion = working_motion(elapsed);
    let row = ui.horizontal(|ui| {
        ui.spacing_mut().item_spacing.x = 8.0;
        let (rect, _) = ui.allocate_exact_size(Vec2::splat(42.0), egui::Sense::hover());
        if let Some(index) = index {
            let center = rect.center() - Vec2::new(0.0, motion.lift);
            let diameter = 36.0 * motion.scale;
            ui.painter().circle_stroke(center, diameter * 0.5 + 1.5,
                Stroke::new(1.2_f32, bot_aura_color(index).gamma_multiply(0.55 * motion.opacity)));
            paint_portrait(ui, index, center, diameter, motion.tilt, motion.opacity);
        }
        let (bubble, _) = ui.allocate_exact_size(Vec2::new(58.0, 34.0), egui::Sense::hover());
        let grow = 0.84 + 0.16 * motion.opacity;
        let bubble = egui::Rect::from_min_size(
            bubble.left_bottom() - Vec2::new(0.0, bubble.height() * grow), bubble.size() * grow);
        ui.painter().rect_filled(bubble, bubble.height() * 0.5, SURFACE.gamma_multiply(motion.opacity));
        for dot in 0..3 {
            let pulse = if still { 0.0 } else { typing_dot(elapsed, dot) };
            let at = bubble.center() + Vec2::new((dot as f32 - 1.0) * 11.0 * grow, -3.0 * pulse);
            ui.painter().circle_filled(at, 3.0 * grow, MUTED.gamma_multiply((0.45 + 0.55 * pulse) * motion.opacity));
        }
    });
    if !still { ui.ctx().request_repaint_after(Duration::from_millis(16)); }
    row.response
}

fn avatar(ui: &mut Ui, badge: Avatar, size: f32, pulse: f32) {
    let (rect, response) = ui.allocate_exact_size(Vec2::splat(size), egui::Sense::hover());
    paint_avatar(ui, rect.center(), badge, size, &response, pulse);
}

fn bot_aura_color(index: usize) -> Color32 {
    const PALETTE: [Color32; 6] = [
        Color32::from_rgb(91, 228, 155),  // emerald
        Color32::from_rgb(96, 185, 255),  // sky
        Color32::from_rgb(180, 142, 255), // violet
        Color32::from_rgb(251, 191, 108), // amber
        Color32::from_rgb(248, 134, 168), // rose
        Color32::from_rgb(76, 224, 210),  // teal
    ];
    PALETTE[index % PALETTE.len()]
}

fn paint_avatar(ui: &Ui, center: egui::Pos2, badge: Avatar, size: f32, response: &egui::Response, pulse: f32) {
    let reduced = ui.style().animation_time <= 0.0;
    let hover = if !reduced {
        ui.ctx().animate_bool_responsive(response.id.with("avatar-hover"), response.hovered())
    } else { 0.0 };
    let motion = hover.max(pulse);
    let center = center - Vec2::new(0.0, 1.0 * motion);
    let size = size * (1.0 + 0.03 * motion);
    let painter = ui.painter();
    match badge {
        Avatar::Bot(index) => {
            let aura = bot_aura_color(index);
            let t = if reduced { 0.0 } else { ui.input(|i| i.time) as f32 };
            let phase = index as f32 * 1.3;
            if !reduced {
                ui.ctx().request_repaint_after(Duration::from_millis(33));
            }
            let float = (t * 1.6 + phase).sin();
            let sway = (t * 1.1 + phase).sin() * 0.05 + (t * 9.0).sin() * 0.06 * motion;
            let scale = 1.0 + 0.025 * (t * 2.2 + phase).sin() + 0.05 * motion;
            let center = center + Vec2::new(0.0, -size * 0.035 * float - size * 0.05 * motion);
            let rect = egui::Rect::from_center_size(center, Vec2::splat(size * scale));
            painter.circle_stroke(center, size * scale * 0.53,
                Stroke::new(1.1_f32, aura.linear_multiply(0.35 + 0.35 * motion)));

            paint_portrait(ui, index, rect.center(), rect.width(), sway, 1.0);
            if index >= PORTRAITS {
                let pos = rect.right_bottom() - Vec2::splat(size * 0.17);
                painter.circle_filled(pos, size * 0.23, BACKGROUND);
                painter.text(pos, egui::Align2::CENTER_CENTER, (index / PORTRAITS + 1).to_string(),
                    egui::FontId::proportional(size * 0.32), TEXT);
            }
        }
        Avatar::Group => {
            painter.circle_filled(center, size * 0.5, USER_SURFACE);
            for offset in [-0.16, 0.16] {
                let head = center + Vec2::new(size * offset, -size * 0.10);
                painter.circle_filled(head, size * 0.10, ACCENT);
                let shoulder = egui::Rect::from_center_size(head + Vec2::new(0.0, size * 0.22),
                    Vec2::new(size * 0.27, size * 0.14));
                painter.rect_filled(shoulder, size * 0.06, ACCENT);
            }
        }
        Avatar::Other => {
            painter.circle_filled(center, size * 0.5, SURFACE);
            for x in [-0.18, 0.0, 0.18] {
                painter.circle_filled(center + Vec2::new(size * x, 0.0), size * 0.05, MUTED);
            }
        }
    }
}

fn sidebar_row(ui: &mut Ui, title: &str, subtitle: &str, badge: Avatar, selected: bool) -> egui::Response {
    let size = Vec2::new(ui.available_width(), CHAT_ROW_HEIGHT);
    let (rect, response) = ui.allocate_exact_size(size, egui::Sense::click());
    response.widget_info(|| egui::WidgetInfo::labeled(egui::WidgetType::Button, true, title));

    if ui.is_rect_visible(rect) {
        if selected || response.hovered() || response.has_focus() {
            let fill = if selected { USER_SURFACE } else { SURFACE };
            ui.painter().rect_filled(rect, 9, fill);
        }
        if selected {
            let indicator = egui::Rect::from_min_size(
                rect.left_top() + Vec2::new(1.0, 11.0),
                Vec2::new(3.0, CHAT_ROW_HEIGHT - 22.0),
            );
            ui.painter().rect_filled(indicator, 2, ACCENT);
        }
        paint_avatar(ui, rect.left_center() + Vec2::new(27.0, 0.0), badge, 32.0, &response, 0.0);
        let x = rect.left() + 52.0;
        let width = (rect.right() - x - 9.0).max(1.0);
        for (offset, line, color) in [
            (8.0, RichText::new(title).size(14.0).strong(), TEXT),
            (29.0, RichText::new(subtitle).size(11.5), MUTED),
        ] {
            let galley = egui::WidgetText::from(line).into_galley(
                ui,
                Some(egui::TextWrapMode::Truncate),
                width,
                egui::TextStyle::Body,
            );
            ui.painter().galley(egui::pos2(x, rect.top() + offset), galley, color);
        }
    }
    response.on_hover_text(title)
}

fn rail_button(ui: &mut Ui, label: &str, selected: bool) -> egui::Response {
    ui.add_sized(
        [ui.available_width(), CHAT_ROW_HEIGHT],
        Button::new(RichText::new(label).color(if selected { ACCENT } else { TEXT }))
            .fill(if selected { USER_SURFACE } else { SURFACE })
            .truncate()
            .corner_radius(7),
    ).on_hover_text(label)
}

fn section_title(ui: &mut Ui, marker: &str, title: &str) {
    ui.label(RichText::new(marker).size(11.0).strong().color(ACCENT));
    ui.label(RichText::new(title).size(27.0).strong().color(TEXT));
}

fn detail_card(ui: &mut Ui, heading: &str, text: &str, code: bool) {
    panel_frame(SURFACE, Margin::same(14))
        .stroke(Stroke::new(1.0_f32, BORDER))
        .corner_radius(10)
        .show(ui, |ui| {
            ui.set_min_width(ui.available_width());
            ui.label(RichText::new(heading).strong().color(ACCENT));
            let value = if text.trim().is_empty() { "No content" } else { text };
            let body = RichText::new(value).color(TEXT);
            ui.add(egui::Label::new(if code { body.monospace() } else { body }).wrap().selectable(true));
        });
    ui.add_space(8.0);
}

fn chat_column(ui: &mut Ui, content: impl FnOnce(&mut Ui)) {
    let available = ui.available_width();
    let width = available.min(CHAT_CONTENT_WIDTH);
    ui.horizontal(|ui| {
        ui.add_space((available - width) / 2.0);
        ui.allocate_ui_with_layout(Vec2::new(width, 0.0), Layout::top_down(Align::Min), |ui| {
            ui.set_width(width);
            content(ui);
        });
    });
}

fn conversation_message(message: &Message) -> bool {
    if !matches!(message.role.as_str(), "assistant" | "bot" | "user" | "app")
        || !matches!(message.kind.as_str(), "" | "text" | "options")
        || message.text.trim().is_empty() {
        return false;
    }
    let mut lines = message.text.lines();
    let header = lines.next().unwrap_or_default().trim_end();
    let routine = header.starts_with("[Scheduled routine \"") || header.starts_with("[Routine \"");
    !(message.role == "user" && routine && header.ends_with("\", do this now:]")
        && lines.next().is_some_and(|line| line.starts_with("Trigger id: ")))
}

#[cfg(windows)]
fn group_time(previous: Option<&Message>, current: &Message) -> Option<(String, String)> {
    let stamp = crate::windows_api::message_time(current.at)?;
    if let Some(prev) = previous {
        if current.at.saturating_sub(prev.at) < 30 * 60 * 1000
            && crate::windows_api::message_time(prev.at).is_some_and(|(_, date)| date == stamp.1) {
            return None;
        }
    }
    Some(stamp)
}

fn render_message(ui: &mut Ui, message: &Message) {
    let contents = |ui: &mut Ui| {
        if !message.text.is_empty() {
            if matches!(message.role.as_str(), "assistant" | "bot") {
                transcript::show(ui, &message.text);
            } else {
                ui.add(egui::Label::new(RichText::new(&message.text).size(15.0).color(TEXT)).wrap().selectable(true));
            }
        }
    };
    if message.role == "user" {
        let limit = ui.available_width() * 0.75;
        let width = ui.fonts(|fonts| fonts.layout(
            message.text.clone(), egui::FontId::proportional(15.0), TEXT, limit,
        ).size().x.ceil()).clamp(85.0, limit.max(85.0));
        ui.with_layout(Layout::right_to_left(Align::Min), |ui| {
            ui.set_max_width(width + 26.0);
            panel_frame(USER_SURFACE, Margin::symmetric(15, 10))
                .stroke(Stroke::new(1.0_f32, BORDER))
                .corner_radius(18)
                .show(ui, |ui| {
                    ui.with_layout(Layout::top_down(Align::Min), |ui| {
                        ui.set_width(width);
                        ui.set_max_width(width);
                        contents(ui);
                    });
                });
        });
    } else {
        let bubble = panel_frame(BACKGROUND, Margin::symmetric(4, 10)).corner_radius(12).show(ui, contents);
        // Capture only a right-click so text selection and links keep their normal input.
        let response = if ui.rect_contains_pointer(bubble.response.rect)
            && ui.input(|i| i.pointer.secondary_down() || i.pointer.button_released(egui::PointerButton::Secondary)) {
            bubble.response.interact(egui::Sense::click())
        } else { bubble.response };
        response.context_menu(|ui| {
            if ui.button("Copy message").clicked() {
                ui.ctx().copy_text(message.text.clone());
                ui.close_menu();
            }
        });
    }
}

fn starter_jobs_for(provider: Provider, has_job_folder: bool) -> Vec<(&'static str, &'static str)> {
    let mut jobs = Vec::new();
    if has_job_folder {
        jobs.push(("Run job scan", "run job scan"));
    }
    jobs.push(("Check Gmail confirmations", "/gmail"));
    match provider {
        Provider::Ollama => {
            jobs.push(("Summarize local notes", "Help me organize and summarize my notes privately on this computer."));
            jobs.push(("Plan my week", "Help me map out my top three priorities for this week."));
        }
        Provider::OpenAi | Provider::ChatGptPlan => {
            jobs.push(("Plan my week", "Help me plan my week with focused daily blocks and key deliverables."));
            jobs.push(("Draft outreach email", "Draft a concise, friendly follow-up email for a role I applied to."));
        }
        Provider::Anthropic | Provider::ClaudePlan => {
            jobs.push(("Review & tighten writing", "Help me tighten a draft so it is clear, direct, and half as long."));
            jobs.push(("Research & compare", "Compare two options in a compact table with trade-offs and a recommendation."));
        }
        Provider::Gemini | Provider::Xai => {
            jobs.push(("Quick research brief", "Give me a structured 5-bullet briefing on a topic I'm exploring."));
            jobs.push(("Plan my week", "Help me plan my week and flag any likely bottlenecks."));
        }
    }
    jobs.truncate(4);
    jobs
}

fn preview_line(text: &str, max_chars: usize) -> String {
    let mut chars = text.lines().next().unwrap_or_default().chars();
    let mut preview: String = chars.by_ref().take(max_chars).collect();
    if chars.next().is_some() {
        preview.push('\u{2026}');
    }
    preview
}

fn show_feedback(ui: &mut Ui, feedback: Option<&(String, bool)>) {
    if let Some((text, is_error)) = feedback {
        ui.label(RichText::new(text).color(if *is_error { WARNING } else { ACCENT }));
    }
}

fn show_error(ui: &mut Ui, error: Option<&str>) {
    if let Some(error) = error {
        ui.label(RichText::new(error).color(WARNING));
    }
}

fn new_bot_chat(bot_id: &str, title: String) -> Chat {
    Chat {
        id: Uuid::new_v4().to_string(),
        title,
        bot_id: Some(bot_id.to_owned()),
        ..Chat::default()
    }
}

fn display_chat_title(chat: &Chat) -> &str {
    if chat.title.trim().is_empty() { "Untitled conversation" } else { &chat.title }
}

fn bot_display_name(bot: &Bot) -> String {
    let role = bot.title.trim();
    if role.is_empty() || bot.name.to_lowercase().contains(&role.to_lowercase()) {
        bot.name.clone()
    } else {
        format!("{} · {role}", bot.name)
    }
}

fn chat_activity(chat: &Chat) -> i64 {
    chat.messages.iter().rev().find(|m| conversation_message(m)).map_or(0, |message| message.at)
}

fn title_from_message(text: &str) -> String {
    let line = text.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut chars = line.chars();
    let mut title: String = chars.by_ref().take(56).collect();
    if chars.next().is_some() {
        title.push('…');
    }
    title
}

fn new_message(role: &str, text: String) -> Message {
    let at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |time| i64::try_from(time.as_millis()).unwrap_or(i64::MAX));

    Message {
        id: Uuid::new_v4().to_string(),
        role: role.to_owned(),
        kind: "text".into(),
        text,
        at,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn working_avatar_arrives_then_bobs_and_new_rows_rise_into_place() {
        let start = working_motion(0.0);
        assert_eq!(start.opacity, 0.0);
        assert!(start.scale < 0.82);
        let peak = working_motion(1.15 * 1.5);
        assert_eq!(peak.opacity, 1.0);
        assert!((peak.lift - 3.0).abs() < 0.01 && (peak.scale - 1.03).abs() < 0.01);
        assert!(typing_dot(0.3, 0) > 0.99 && typing_dot(0.3 + 0.16, 1) > 0.99);
        assert_eq!(typing_dot(0.9, 0), 0.0);
        assert_eq!(row_entrance(0.0), Some((12.0, 0.0)));
        let (rise, alpha) = row_entrance(0.12).unwrap();
        assert!(rise < 6.0 && alpha > 0.5);
        assert_eq!(row_entrance(0.24), None);
    }

    #[test]
    fn avatar_entrance_settles_and_respects_disabled_motion() {
        assert_eq!(entrance_pulse(0.0, 0.1), Some(0.0));
        assert!(entrance_pulse(0.15, 0.1).unwrap() > 0.99);
        assert_eq!(entrance_pulse(0.31, 0.1), None);
        assert_eq!(entrance_pulse(0.0, 0.0), None);
    }

    #[test]
    fn portraits_are_distinct_and_stable_when_names_change_and_bots_are_added() {
        let mut bots: Vec<_> = (0..22).map(|i| Bot {
            id: format!("bot-{i}"), name: "Same name".into(), ..Bot::default()
        }).collect();
        let first = assign_avatars(&bots[..9]);
        assert_eq!(first.iter().copied().collect::<HashSet<_>>().len(), 9);
        bots[0].name = "Renamed".into();
        let extended = assign_avatars(&bots);
        assert_eq!(&extended[..9], first.as_slice());
        assert_eq!(extended.iter().copied().collect::<HashSet<_>>().len(), bots.len());
    }

    fn workspace() -> Workspace {
        Workspace {
            bots: vec![
                Bot { id: "alpha".into(), name: "Alpha".into(), ..Bot::default() },
                Bot { id: "beta".into(), name: "Beta".into(), ..Bot::default() },
            ],
            chats: vec![
                Chat { id: "a1".into(), title: "Planning".into(), bot_id: Some("alpha".into()), ..Chat::default() },
                Chat { id: "a2".into(), title: "Notes".into(), bot_id: Some("alpha".into()), ..Chat::default() },
                Chat { id: "b1".into(), title: "Planning".into(), bot_id: Some("beta".into()), ..Chat::default() },
                Chat { id: "g1".into(), member_ids: vec!["beta".into()], ..Chat::default() },
                Chat { id: "g2".into(), is_group: true, ..Chat::default() },
                Chat { id: "u1".into(), bot_id: Some("removed".into()), ..Chat::default() },
            ],
            ..Workspace::default()
        }
    }

    #[test]
    fn private_dusk_rows_are_absent_from_transcript_and_search() {
        let mut workspace = workspace();
        let mut digest = new_message("assistant", "[digest] · tools: hidden_trace".into());
        digest.kind = "digest".into();
        let trigger = new_message("user", "[Routine \"Daily\", do this now:]\nTrigger id: hidden_trigger\nInstructions".into());
        let answer = new_message("assistant", "[Job list](https://example.org)".into());
        assert!(conversation_message(&answer));
        assert!(!conversation_message(&trigger));
        assert!(!conversation_message(&digest));
        workspace.chats[1].messages = vec![answer, trigger, digest];
        let mut app = App::new(workspace, PathBuf::new());
        app.select_scope(ChatScope::Bot(0));
        app.refresh_search();
        app.select_chat(1);
        let ctx = Context::default();
        let _ = ctx.run(Default::default(), |ctx| app.render(ctx));
        assert_eq!(app.sessions[&1].row_heights.len(), 1);
        assert_eq!(app.workspace.chats[1].messages.len(), 3);
        app.search = "hidden_".into();
        app.search_dirty = true;
        app.refresh_search();
        assert!(app.matching_chats.is_empty());
    }

    #[test]
    fn use_model_saves_the_selected_bots_connection_from_chat() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("workspace.json");
        let mut app = App::new(workspace(), file.clone());
        let connection = BotConnection { provider: Provider::ChatGptPlan, model: "example".into(), workspace_actions: false };
        app.model_picker = Some((1, connection.clone()));
        let ctx = Context::default();
        let mut frame = |events| ctx.run(egui::RawInput { events, ..Default::default() },
            |ctx| app.render_model_picker(ctx));
        frame(vec![]);
        let output = frame(vec![]);
        let pos = output.shapes.iter().find_map(|s| match &s.shape {
            egui::Shape::Text(t) if t.galley.text() == "Use model" => Some(t.pos + t.galley.size() * 0.5),
            _ => None,
        }).unwrap();
        for pressed in [true, false] {
            frame(vec![egui::Event::PointerMoved(pos), egui::Event::PointerButton {
                pos, button: egui::PointerButton::Primary, pressed, modifiers: Default::default(),
            }]);
        }
        assert!(app.model_picker.is_none());
        let saved = storage::load(&file).unwrap();
        assert_eq!(saved.bots[1].connection, connection);
        assert_eq!(saved.bots[0].connection, BotConnection::default());
    }

    #[test]
    fn new_device_scan_offers_folder_setup_in_the_origin_chat() {
        let dir=tempfile::tempdir().unwrap();
        let mut app=App::new(workspace(),dir.path().join("workspace.json"));
        app.workspace.job_folder=dir.path().join("missing").display().to_string();
        app.sessions.entry(0).or_default().draft="run the full job scan".into();
        let ctx=Context::default();
        app.send_message(0,0,String::new(),&ctx);
        for (chat,expected) in [(1,false),(0,true)] {
            let frame=ctx.run(Default::default(),|ctx|{
                egui::CentralPanel::default().show(ctx,|ui|app.chat_connection_prompt(ui,chat));
            });
            assert_eq!(frame.shapes.iter().any(|s|matches!(&s.shape,egui::Shape::Text(t) if t.galley.text().contains("Connect your job-search folder"))),expected);
        }
        assert!(app.job_tools.idle());
    }

    #[test]
    fn group_message_is_saved_and_each_member_reply_is_attributed() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("workspace.json");
        let mut app = App::new(workspace(), path.clone());
        let ctx = Context::default();
        app.create_group();
        let index = app.workspace.chats.len() - 1;
        assert_eq!(app.chat_scopes[index], ChatScope::Groups);
        let members = app.group_members(index);
        assert_eq!(members.len(), app.workspace.bots.len());

        app.sessions.entry(index).or_default().draft = "Hello team".into();
        app.send_group_message(index, &ctx);
        let saved = storage::load(&path).unwrap();
        assert!(saved.chats[index].is_group);
        assert_eq!(saved.chats[index].messages[0].text, "Hello team");
        assert_eq!(saved.chats[index].messages[0].role, "user");

        let (sender, receiver) = mpsc::channel();
        let session = app.sessions.entry(index).or_default();
        session.pending = Some(receiver);
        session.replying_bot = Some(members[0]);
        session.group_queue.clear();
        session.error = None;
        sender.send(Ok(Reply { text: "Hi".into(), ..Reply::default() })).unwrap();
        app.poll_replies(&ctx);
        let name = app.workspace.bots[members[0]].name.clone();
        let saved = storage::load(&path).unwrap();
        assert_eq!(saved.chats[index].messages[1].text, format!("**{name}:** Hi"));
    }

    #[test]
    fn new_bot_opens_its_own_saved_conversation() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("workspace.json");
        let mut app = App::new(workspace(), path.clone());
        app.new_bot = Some(Bot { name: " Echo ".into(), title: "Editor".into(), ..Default::default() });
        app.save_new_bot();
        let saved = storage::load(&path).unwrap();
        let bot = saved.bots.last().unwrap();
        let chat = &saved.chats[app.selected_chats[&app.scope]];
        assert_eq!(bot_display_name(bot), "Echo · Editor");
        assert_eq!(chat.bot_id.as_ref(), Some(&bot.id));
        assert_eq!(bot.primary_thread, chat.id);
    }

    #[test]
    fn search_and_selection_follow_the_active_workspace() {
        let mut app = App::new(workspace(), PathBuf::new());
        app.select_scope(ChatScope::Bot(0));
        app.refresh_search();
        app.selected_chats.insert(app.scope, 0);
        app.sessions.entry(0).or_default().draft = "Alpha draft".into();
        app.search = "pLaNnInG".into();
        app.search_dirty = true;
        app.refresh_search();
        assert_eq!(app.matching_chats, [0]);

        for (scope, expected) in [
            (ChatScope::Bot(1), vec![2]),
            (ChatScope::Groups, vec![4, 3]),
            (ChatScope::Other, vec![5]),
            (ChatScope::All, vec![5, 4, 3, 2, 1, 0]),
            (ChatScope::Bot(0), vec![1, 0]),
        ] {
            app.select_scope(scope);
            app.refresh_search();
            assert_eq!(app.matching_chats, expected);
        }
        assert_eq!(app.selected_chats[&app.scope], 0);
        assert_eq!(app.sessions[&0].draft, "Alpha draft");
    }

    #[test]
    fn new_chats_and_background_replies_stay_with_their_bot() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("workspace.json");
        let mut app = App::new(workspace(), path.clone());
        app.create_chat(0);
        app.refresh_search();
        let index = app.selected_chats[&ChatScope::Bot(0)];
        assert_eq!(app.matching_chats[0], index);
        assert_eq!(storage::load(&path).unwrap().chats[index].bot_id.as_deref(), Some("alpha"));

        let (alpha, alpha_reply) = mpsc::channel();
        let (beta, beta_reply) = mpsc::channel();
        app.sessions.entry(index).or_default().pending = Some(alpha_reply);
        app.sessions.entry(2).or_default().pending = Some(beta_reply);
        app.select_scope(ChatScope::Bot(1));
        beta.send(Ok(Reply { text: "Beta reply".into(), ..Reply::default() })).unwrap();
        alpha.send(Err("Alpha failed".into())).unwrap();
        app.poll_replies(&Context::default());
        let saved = storage::load(&path).unwrap();
        assert_eq!(saved.chats[2].messages[0].text, "Beta reply");
        assert!(saved.chats[index].messages.is_empty());
        assert!(app.sessions[&index].failed);
        assert!(app.sessions[&2].error.is_none());
    }

    #[test]
    fn renaming_persists_without_changing_ownership_and_rolls_back_on_error() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("workspace.json");
        let mut app = App::new(workspace(), path.clone());
        app.rename_bot(0, "  Atlas  ").unwrap();
        let loaded = storage::load(&path).unwrap();
        assert_eq!(loaded.bots[0].name, "Atlas");
        assert_eq!(loaded.bots[0].id, "alpha");
        assert_eq!(loaded.chats[0].bot_id.as_deref(), Some("alpha"));
        assert!(app.rename_bot(0, "   ").is_err());
        app.data_path = dir.path().to_owned();
        assert!(app.rename_bot(0, "Unsaved").is_err());
        assert_eq!(app.workspace.bots[0].name, "Atlas");
    }

    #[test]
    fn api_default_survives_reload_and_only_applies_to_openai_without_an_override() {
        let mut ws = workspace();
        ws.openai_default_model = "saved-model".into();
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("workspace.json");
        storage::save(&path, &ws).unwrap();
        let ws = storage::load(&path).unwrap();
        let mut c = BotConnection { provider: Provider::OpenAi, ..Default::default() };
        assert_eq!(c.effective_model(&ws.openai_default_model), "saved-model");
        c.model = "bot-choice".into();
        assert_eq!(c.effective_model(&ws.openai_default_model), "bot-choice");
        c.provider = Provider::Gemini;
        c.model.clear();
        assert!(c.effective_model(&ws.openai_default_model).is_empty());
    }

    #[test]
    fn bot_sections_render_for_the_selected_bot_at_both_window_sizes() {
        let temp = tempfile::tempdir().unwrap();
        for width in [820.0, 1210.0] {
            let mut workspace = workspace();
            workspace.bots[0].library.push(PathBuf::from("alpha-only.md"));
            workspace.bots[1].library.push(PathBuf::from("beta-only.md"));
            let mut app = App::new(workspace, temp.path().join("workspace.json"));
            app.select_scope(ChatScope::Bot(0));
            let ctx = Context::default();
            app.bot_panel.open = true;
            for library in [false, true] {
                if library { app.bot_panel.open_library(0); }
                let mut labels = Vec::new();
                for frame in 0..3 {
                    let input = egui::RawInput {
                        time: Some(frame as f64 + if library { 4.0 } else { 0.0 }),
                        screen_rect: Some(egui::Rect::from_min_size(egui::Pos2::ZERO, Vec2::new(width, 790.0))),
                        ..Default::default()
                    };
                    labels = ctx.run(input, |ctx| app.render(ctx)).shapes.into_iter()
                        .filter_map(|s| match s.shape {
                            egui::Shape::Text(t) => Some(t.galley.text().to_owned()), _ => None
                        }).collect();
                }
                assert!(labels.iter().any(|s| s == if library { "alpha-only.md" } else { "Computer" }));
                assert!(!labels.iter().any(|s| s == "beta-only.md"));
            }
        }
    }

    #[test]
    fn renders_chat_and_group_views_at_minimum_window_size() {
        let mut workspace = workspace();
        workspace.chats[1].messages = vec![
            new_message("user", "Example user message".into()),
            new_message("assistant", "Example bot reply".into()),
        ];
        let mut app = App::new(workspace, PathBuf::new());
        let ctx = Context::default();
        let frame = || egui::RawInput {
            screen_rect: Some(egui::Rect::from_min_size(egui::Pos2::ZERO, Vec2::new(820.0, 570.0))),
            ..egui::RawInput::default()
        };
        for scope in [ChatScope::Bot(0), ChatScope::Groups] {
            app.select_scope(scope);
            let _ = ctx.run(frame(), |ctx| app.render(ctx));
            let output = ctx.run(frame(), |ctx| app.render(ctx));
            let panel = egui::Id::new(("chat-actions", app.selected_chats[&scope]));
            let actions = egui::containers::panel::PanelState::load(&ctx, panel).unwrap().rect;
            let sidebar = egui::containers::panel::PanelState::load(&ctx, egui::Id::new("sidebar")).unwrap().rect;
            assert!(actions.top() > 200.0 && actions.bottom() <= 570.0);
            assert!(sidebar.right() < 360.0 && actions.left() > sidebar.right());
            assert!(!output.shapes.is_empty());

            if scope == ChatScope::Bot(0) {
                let text_position = |text: &str| {
                    output.shapes.iter().find_map(|shape| match &shape.shape {
                        egui::Shape::Text(shape) if shape.galley.text() == text && shape.pos.x > sidebar.right() => Some(shape.pos),
                        _ => None,
                    }).unwrap_or_else(|| panic!("Missing UI text: {text}"))
                };
                let user = text_position("Example user message");
                let bot = text_position("Example bot reply");
                assert!(bot.x < user.x && user.x < 820.0);
                assert!(text_position("Send").y > bot.y);
                assert!(text_position("Send").y + 16.0 <= actions.bottom());
                assert!(text_position("Notes").y < bot.y);
            }
        }
    }

    #[test]
    fn application_request_from_the_composer_opens_setup_without_a_connected_model() {
        let mut app = App::new(workspace(), PathBuf::new());
        app.select_scope(ChatScope::Bot(0));
        app.select_chat(1);
        app.models.clear();
        let ctx = Context::default();
        let frame = |events| egui::RawInput {
            screen_rect: Some(egui::Rect::from_min_size(egui::Pos2::ZERO, Vec2::new(1210.0, 790.0))),
            events,
            ..Default::default()
        };
        let _ = ctx.run(frame(vec![]), |ctx| app.render(ctx));
        let count = app.workspace.chats[1].messages.len();
        app.sessions.entry(1).or_default().draft = "Apply to this job: https://example.org/jobs/1".into();
        ctx.memory_mut(|m| m.request_focus(egui::Id::new(("composer", 1usize))));
        let enter = egui::Event::Key { key: egui::Key::Enter, physical_key: None,
            pressed: true, repeat: false, modifiers: egui::Modifiers::NONE };
        let _ = ctx.run(frame(vec![enter]), |ctx| app.render(ctx));
        assert_eq!(app.browser.setup, Some(1));
        assert!(app.bot_panel.open);
        assert!(app.sessions[&1].pending.is_none());
        assert_eq!(app.workspace.chats[1].messages.len(), count);
    }

    #[test]
    fn composer_submits_only_focused_plain_enter_and_preserves_multiline_input() {
        let ctx = Context::default();
        let mut session = ChatSession::default();
        session.draft = "Hello".into();
        let enter = |modifiers| [true, false].map(|pressed| egui::Event::Key {
            key: egui::Key::Enter, physical_key: None, pressed, repeat: false, modifiers,
        }).to_vec();
        let mut frame = |events: Vec<egui::Event>, focus: bool| {
            let mut submit = false;
            let _ = ctx.run(egui::RawInput { events, ..Default::default() }, |ctx| {
                if focus {
                    ctx.memory_mut(|memory| memory.request_focus(egui::Id::new(("composer", 2usize))));
                }
                egui::CentralPanel::default().show(ctx, |ui| {
                    submit = compose_draft(ui, 2, &mut session, "Beta");
                });
            });
            (submit, session.draft.clone())
        };
        assert!(!frame(enter(egui::Modifiers::NONE), false).0);
        frame(vec![], true);
        let (submit, draft) = frame(enter(egui::Modifiers::SHIFT), true);
        assert!(!submit);
        assert!(draft.contains('\n'));
        let (submit, sent) = frame(enter(egui::Modifiers::NONE), true);
        assert!(submit);
        assert_eq!(draft, sent);
        let mut composing = vec![egui::Event::Ime(egui::ImeEvent::Enabled)];
        composing.extend(enter(egui::Modifiers::NONE));
        assert!(!frame(composing, true).0);
    }

    #[test]
    fn long_conversation_caches_row_layout_and_keeps_the_loaded_page_after_append() {
        let mut workspace = workspace();
        workspace.chats[1].messages = (0..350)
            .map(|i| new_message("assistant", format!("Message {i} with a second line\nfor the layout.")))
            .collect();
        let mut app = App::new(workspace, PathBuf::new());
        app.select_scope(ChatScope::Bot(0));
        app.refresh_search();
        app.select_chat(1);
        let ctx = Context::default();
        let frame = |app: &mut App| {
            let input = egui::RawInput {
                screen_rect: Some(egui::Rect::from_min_size(egui::Pos2::ZERO, Vec2::new(820.0, 570.0))),
                ..Default::default()
            };
            let _ = ctx.run(input, |ctx| app.render(ctx));
        };
        frame(&mut app);
        frame(&mut app);
        assert_eq!(app.sessions[&1].row_heights.len(), MESSAGE_PAGE);
        assert_eq!(app.sessions[&1].first_visible_page, Some(250));
        app.workspace.chats[1].messages.push(new_message("assistant", "Latest reply".into()));
        frame(&mut app);
        assert_eq!(app.sessions[&1].first_visible_page, Some(250));
        assert!(app.sessions[&1].row_heights[&350] > 0.0);
    }

    #[test]
    fn actions_require_approval_and_save_atomically_in_the_originating_chat() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("workspace.json");
        let mut app = App::new(workspace(), path.clone());
        app.workspace.bots[0].connection.provider = Provider::OpenAi;
        let session = app.sessions.entry(0).or_default();
        session.actions = vec![
            Action::RenameChat { title: "New title".into() },
            Action::CreateChat { title: "New chat".into() },
            Action::DraftRoutine { name: "Daily plan".into(), prompt: "Prepare the plan".into() },
        ];
        app.finish_action(0, true,&Context::default());
        assert_eq!(app.workspace.chats[0].title, "Planning");
        assert_eq!(app.sessions[&0].actions.len(), 3);

        app.workspace.bots[0].connection.workspace_actions = true;
        app.select_scope(ChatScope::Bot(1));
        app.finish_action(0, true,&Context::default());
        app.finish_action(0, true,&Context::default());
        app.finish_action(0, false,&Context::default());
        let saved = storage::load(&path).unwrap();
        assert_eq!(saved.chats[0].title, "New title");
        assert_eq!(saved.chats[2].title, "Planning");
        assert_eq!(saved.chats.last().unwrap().bot_id.as_deref(), Some("alpha"));
        assert_eq!(saved.chats[0].messages.len(), 3);
        assert!(saved.routines.is_empty());
        assert!(app.sessions[&0].actions.is_empty());

        app.sessions.get_mut(&0).unwrap().actions.push(Action::RenameChat { title: "Bad save".into() });
        app.data_path = path.join("unwritable.json");
        app.finish_action(0, true,&Context::default());
        assert_eq!(app.workspace.chats[0].title, "New title");
        assert_eq!(app.workspace.chats[0].messages.len(), 3);
        assert_eq!(app.sessions[&0].actions.len(), 1);
    }
}
