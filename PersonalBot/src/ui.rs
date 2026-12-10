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

const BACKGROUND: Color32 = Color32::from_rgb(17, 22, 26);
const RAIL: Color32 = Color32::from_rgb(22, 28, 33);
const SURFACE: Color32 = Color32::from_rgb(29, 37, 43);
const BORDER: Color32 = Color32::from_rgb(49, 61, 67);
const TEXT: Color32 = Color32::from_rgb(238, 243, 241);
const MUTED: Color32 = Color32::from_rgb(158, 176, 177);
const ACCENT: Color32 = Color32::from_rgb(119, 218, 187);
const WARNING: Color32 = Color32::from_rgb(243, 187, 121);
const USER_SURFACE: Color32 = Color32::from_rgb(29, 60, 56);
const MESSAGE_PAGE: usize = 100;
const CHAT_ROW_HEIGHT: f32 = 38.0;

#[derive(Clone, Copy, PartialEq, Eq)]
enum View {
    Chats,
    Bots,
    Routines,
    Providers,
}

impl View {
    fn label(self) -> &'static str {
        match self {
            Self::Chats => "Chats",
            Self::Bots => "Bot profiles",
            Self::Routines => "Routines",
            Self::Providers => "Providers",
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
    extra_messages: usize,
    pending: Option<Receiver<Result<Reply, String>>>,
    actions: Vec<Action>,
    failed: bool,
    unsaved_reply: Option<Message>,
    error: Option<String>,
}

enum ReplyRequest {
    Local(chat::ChatRequest),
    Cloud(provider::Request),
}

pub struct App {
    workspace: Workspace,
    data_path: PathBuf,
    view: View,
    scope: ChatScope,
    chat_scopes: Vec<ChatScope>,
    selected_chats: HashMap<ChatScope, usize>,
    sessions: HashMap<usize, ChatSession>,
    selected_bot: Option<String>,
    selected_routine: Option<String>,
    search: String,
    matching_chats: Vec<usize>,
    search_dirty: bool,
    models: Vec<String>,
    bot_models: HashMap<usize, String>,
    configured_keys: HashSet<Provider>,
    session_keys: HashMap<Provider, String>,
    selected_provider: Provider,
    key_input: String,
    key_feedback: Option<(String, bool)>,
    connection_edit: Option<(usize, BotConnection)>,
    connection_feedback: Option<(String, bool)>,
    review_chat: Option<usize>,
    model_error: Option<String>,
    model_request: Option<Receiver<Result<Vec<String>, String>>>,
    create_error: Option<String>,
    styled: bool,
}

impl App {
    pub fn new(workspace: Workspace, data_path: PathBuf) -> Self {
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
        let selected_bot = workspace.bots.first().map(|bot| bot.id.clone());
        let selected_routine = workspace.routines.first().map(|routine| routine.id.clone());
        let mut app = Self {
            workspace,
            data_path,
            view: View::Chats,
            scope,
            chat_scopes,
            selected_chats: HashMap::new(),
            sessions: HashMap::new(),
            selected_bot,
            selected_routine,
            search: String::new(),
            matching_chats: Vec::new(),
            search_dirty: true,
            models: Vec::new(),
            bot_models: HashMap::new(),
            configured_keys: HashSet::new(),
            session_keys: HashMap::new(),
            selected_provider: Provider::OpenAi,
            key_input: String::new(),
            key_feedback: None,
            connection_edit: None,
            connection_feedback: None,
            review_chat: None,
            model_error: None,
            model_request: None,
            create_error: None,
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

    fn poll_replies(&mut self) {
        let mut completed = Vec::new();
        for (&index, session) in &mut self.sessions {
            let Some(receiver) = &session.pending else {
                continue;
            };
            let result = match receiver.try_recv() {
                Ok(result) => result,
                Err(TryRecvError::Empty) => continue,
                Err(TryRecvError::Disconnected) => Err("The model stopped responding.".into()),
            };
            session.pending = None;
            completed.push((index, result));
        }

        for (index, result) in completed {
            match result {
                Ok(reply) => {
                    self.sessions.entry(index).or_default().actions = reply.actions;
                    if !reply.text.trim().is_empty() {
                        self.save_reply(index, new_message("assistant", reply.text));
                    }
                }
                Err(error) => {
                    let session = self.sessions.entry(index).or_default();
                    session.failed = true;
                    session.error = Some(error);
                }
            }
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
        let instructions = &bot.instructions;
        let history = &self.workspace.chats[index].messages;
        let session = self.sessions.entry(index).or_default();
        let mut connection = bot.connection.clone();
        connection.model = model;
        let session_key = self.session_keys.get(&connection.provider).cloned();
        let request = if connection.provider == Provider::Ollama {
            chat::prepare_reply(&connection.model, instructions, history).map(ReplyRequest::Local)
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
        session.failed = false;
        session.error = None;
        match thread::Builder::new().name("model-reply".into()).spawn(move || {
            let result = match request {
                ReplyRequest::Local(request) => chat::reply(request).map(|text| Reply { text, ..Reply::default() }),
                ReplyRequest::Cloud(request) => provider::execute(request, session_key),
            }.map_err(|error| format!("{error:#}"));
            let _ = sender.send(result);
            ctx.request_repaint();
        }) {
            Ok(_) => session.pending = Some(receiver),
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
                        || chat.messages.iter().any(|item| item.text.to_lowercase().contains(&query)))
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

    fn render_header(&mut self, ctx: &Context) {
        egui::TopBottomPanel::top("navigation")
            .frame(panel_frame(RAIL, Margin::symmetric(24, 16)))
            .show(ctx, |ui| {
                ui.horizontal(|ui| {
                    ui.label(RichText::new("PERSONAL BOT").strong().size(15.0).color(ACCENT));
                    ui.add_space(24.0);
                    for view in [View::Chats, View::Bots, View::Routines, View::Providers] {
                        if nav_button(ui, view.label(), self.view == view).clicked() {
                            self.view = view;
                            self.key_input.clear();
                        }
                    }
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        let (status, tone) = if self.model_request.is_some() {
                            ("Checking Ollama", MUTED)
                        } else if self.models.is_empty() {
                            ("Local model unavailable", WARNING)
                        } else {
                            ("Local model ready", ACCENT)
                        };
                        ui.label(RichText::new(status).small().color(tone));
                    });
                });
            });
    }

    fn render_rail(&mut self, ctx: &Context) {
        egui::SidePanel::left("collection")
            .default_width(236.0)
            .width_range(210.0..=310.0)
            .frame(panel_frame(RAIL, Margin::same(18)))
            .show(ctx, |ui| match self.view {
                View::Chats => self.render_chat_list(ui),
                View::Bots => self.render_bot_list(ui),
                View::Routines => self.render_routine_list(ui),
                View::Providers => self.render_provider_list(ui),
            });
    }

    fn render_workspaces(&mut self, ctx: &Context) {
        egui::SidePanel::left("workspaces")
            .exact_width(175.0)
            .frame(panel_frame(RAIL, Margin::same(12)))
            .show(ctx, |ui| {
                for scope in [ChatScope::All, ChatScope::Groups, ChatScope::Other] {
                    if scope == ChatScope::Other && !self.chat_scopes.contains(&scope) {
                        continue;
                    }
                    if rail_button(ui, scope.label(&self.workspace.bots), self.scope == scope)
                        .clicked()
                    {
                        self.select_scope(scope);
                    }
                }

                ui.add_space(12.0);
                ui.label(RichText::new("Bots").strong().color(MUTED));
                let mut selected = None;
                ScrollArea::vertical().id_salt("workspace-bots").show(ui, |ui| {
                    for (index, bot) in self.workspace.bots.iter().enumerate() {
                        let scope = ChatScope::Bot(index);
                        if rail_button(ui, &bot.name, self.scope == scope).clicked() {
                            selected = Some(scope);
                        }
                    }
                });
                if let Some(scope) = selected {
                    self.select_scope(scope);
                }
            });
    }

    fn render_chat_list(&mut self, ui: &mut Ui) {
        let scope = self.scope;
        ui.add(
            egui::Label::new(RichText::new(scope.label(&self.workspace.bots)).size(21.0).strong())
                .truncate(),
        );
        if let ChatScope::Bot(index) = scope {
            if ui.button("New chat").clicked() {
                self.create_chat(index);
            }
        } else if !self.workspace.bots.is_empty() {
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

        let query = TextEdit::singleline(&mut self.search)
            .id_salt(("chat-search", self.scope))
            .hint_text("Search chats and messages")
            .desired_width(f32::INFINITY);
        self.search_dirty |= ui.add(query).changed();
        self.refresh_search();
        show_error(ui, self.create_error.as_deref());
        ui.separator();

        if self.matching_chats.is_empty() {
            let label = if !self.search.trim().is_empty() {
                "No matching chats."
            } else if matches!(self.scope, ChatScope::Bot(_)) {
                "Start a new chat with this bot."
            } else {
                "No chats here yet."
            };
            ui.label(RichText::new(label).color(MUTED));
            return;
        }

        let mut clicked = None;
        let selected = self.selected_chats.get(&self.scope).copied();
        ScrollArea::vertical()
            .id_salt(("chat-list", self.scope))
            .show_rows(ui, CHAT_ROW_HEIGHT, self.matching_chats.len(), |ui, rows| {
                for row in rows {
                    let index = self.matching_chats[row];
                    let chat = &self.workspace.chats[index];
                    let title = display_chat_title(chat);
                    let label = if self.scope == ChatScope::All {
                        format!("{} · {title}", self.chat_scopes[index].label(&self.workspace.bots))
                    } else {
                        title.to_owned()
                    };
                    if rail_button(ui, &label, selected == Some(index)).clicked() {
                        clicked = Some(index);
                    }
                }
            });
        if let Some(index) = clicked {
            self.selected_chats.insert(self.scope, index);
        }
    }

    fn render_bot_list(&mut self, ui: &mut Ui) {
        section_title(ui, "WORKSPACE", "Bot profiles");
        ui.add_space(12.0);
        ScrollArea::vertical().id_salt("bot-list").show(ui, |ui| {
            for bot in &self.workspace.bots {
                if rail_button(ui, &bot.name, self.selected_bot.as_ref() == Some(&bot.id)).clicked() {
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

    fn render_chat(&mut self, ui: &mut Ui) {
        let Some(&index) = self.selected_chats.get(&self.scope) else {
            let title = self.scope.label(&self.workspace.bots);
            section_title(ui, "CHATS", title);
            return;
        };
        let current = &self.workspace.chats[index];
        let scope = self.chat_scopes[index];
        let parent = scope.label(&self.workspace.bots);
        let title = display_chat_title(current);
        ui.add(egui::Label::new(RichText::new(title).size(25.0).strong()).truncate());
        let mut subtitle = match scope {
            ChatScope::Bot(_) if parent == title => String::new(),
            _ => parent.to_owned(),
        };
        if scope == ChatScope::Groups {
            let names: Vec<_> = current
                .member_ids
                .iter()
                .filter_map(|id| self.workspace.bots.iter().find(|bot| &bot.id == id))
                .map(|bot| bot.name.as_str())
                .collect();
            if !names.is_empty() {
                subtitle.push_str(" · ");
                subtitle.push_str(&names.join(", "));
            }
        }
        if !subtitle.is_empty() {
            ui.add(egui::Label::new(RichText::new(subtitle).color(MUTED)).truncate());
        }
        ui.separator();

        let last_is_user = current.messages.last().is_some_and(|message| message.role == "user");
        egui::TopBottomPanel::bottom(egui::Id::new(("chat-actions", index)))
            .frame(panel_frame(BACKGROUND, Margin::symmetric(0, 8)))
            .show_inside(ui, |ui| {
                if let ChatScope::Bot(bot_index) = scope {
                    self.render_composer(ui, index, bot_index, last_is_user);
                } else {
                    ui.label(RichText::new("Imported history · Read only").small().color(MUTED));
                }
            });

        let current = &self.workspace.chats[index];
        let count = current.messages.len();
        let session = self.sessions.get(&index);
        let extra_messages = session.map_or(0, |session| session.extra_messages);
        let working_here = session.is_some_and(|session| session.pending.is_some());
        let bot_label = match scope {
            ChatScope::Bot(bot_index) => self.workspace.bots[bot_index].name.as_str(),
            _ => "Assistant",
        };
        let start = count.saturating_sub(MESSAGE_PAGE + extra_messages);
        let mut load_older = false;
        ScrollArea::vertical()
            .id_salt(("messages", &current.id))
            .auto_shrink([false, false])
            .stick_to_bottom(true)
            .show(ui, |ui| {
                if start > 0 && ui.button(format!("Show older messages ({start})")).clicked() {
                    load_older = true;
                }
                if count == 0 {
                    ui.add_space(12.0);
                    let text = match scope {
                        ChatScope::Bot(_) => format!("Send a message to {} to begin.", scope.label(&self.workspace.bots)),
                        _ => "This conversation is empty.".to_owned(),
                    };
                    ui.label(RichText::new(text).color(MUTED));
                }
                for message in &current.messages[start..] {
                    render_message(ui, message, bot_label);
                }
                if working_here {
                    ui.horizontal(|ui| {
                        ui.spinner();
                        ui.label(RichText::new("Waiting for the model.").color(MUTED));
                    });
                }
            });
        if load_older {
            self.sessions.entry(index).or_default().extra_messages += MESSAGE_PAGE;
        }
    }

    fn render_composer(&mut self, ui: &mut Ui, index: usize, bot_index: usize, last_is_user: bool) {
        let bot = &self.workspace.bots[bot_index];
        let provider = bot.connection.provider;
        let local = provider == Provider::Ollama;
        let has_key = self.configured_keys.contains(&provider) || self.session_keys.contains_key(&provider);
        let is_available = |model: &&String| self.models.contains(model);
        let model = if local {
            self.bot_models.get(&bot_index)
                .filter(is_available)
                .or_else(|| Some(&bot.model).filter(is_available))
                .or_else(|| self.models.first())
        } else {
            Some(&bot.connection.model).filter(|model| has_key && !model.trim().is_empty())
        };

        let mut pick = None;
        let mut refresh = false;
        let mut open_providers = false;
        let mut send = false;
        let mut retry = false;
        let mut retry_save = false;
        let mut review = false;
        let session = self.sessions.entry(index).or_default();
        panel_frame(SURFACE, Margin::same(10)).corner_radius(10).show(ui, |ui| {
            if local {
                ui.horizontal_wrapped(|ui| {
                    egui::ComboBox::from_id_salt("local-model")
                        .selected_text(model.map_or("Choose a local model", String::as_str))
                        .width(150.0)
                        .show_ui(ui, |ui| {
                            for available in &self.models {
                                if ui.selectable_label(model == Some(available), available).clicked() {
                                    pick = Some(available.clone());
                                }
                            }
                        });
                    refresh = ui.add_enabled(self.model_request.is_none(), Button::new("Refresh models")).clicked();
                });
                if self.models.is_empty() && self.model_request.is_none() {
                    let hint = self.model_error.as_deref().unwrap_or("Install a local Ollama model and refresh.");
                    show_error(ui, Some(hint));
                }
            } else {
                ui.horizontal_wrapped(|ui| {
                    ui.add(egui::Label::new(format!("{} · {}", provider.label(), bot.connection.model)).truncate());
                    if !has_key {
                        open_providers = ui.button("Add API key").clicked();
                    }
                });
            }

            ScrollArea::vertical().max_height(94.0).show(ui, |ui| {
                ui.add(
                    TextEdit::multiline(&mut session.draft)
                        .desired_width(f32::INFINITY)
                        .desired_rows(2)
                        .hint_text("Write a message"),
                );
            });
            ui.horizontal_wrapped(|ui| {
                let persisted = session.unsaved_reply.is_none();
                let ready = session.pending.is_none() && persisted && session.actions.is_empty() && model.is_some();
                let label = if local { "Send".to_owned() } else { format!("Send to {}", provider.label()) };
                let button = Button::new(RichText::new(label).strong().color(BACKGROUND))
                    .fill(ACCENT)
                    .corner_radius(7);
                send = ui.add_enabled(ready && !session.draft.trim().is_empty(), button).clicked();
                if session.failed && last_is_user {
                    retry = ui.add_enabled(ready, Button::new("Retry reply")).clicked();
                }
                if !persisted {
                    retry_save = ui.button("Retry saving reply").clicked();
                } else if !session.actions.is_empty() {
                    review = ui.button(format!("Review actions ({})", session.actions.len())).clicked();
                }
            });
            show_error(ui, session.error.as_deref());
        });
        if retry_save {
            if let Some(reply) = session.unsaved_reply.take() {
                self.save_reply(index, reply);
            }
        } else if send || retry {
            if let Some(model) = model.cloned() {
                if send {
                    self.send_message(index, bot_index, model, ui.ctx());
                } else {
                    self.launch_reply(index, bot_index, model, ui.ctx());
                }
            }
        }
        if review {
            self.review_chat = Some(index);
        }
        if let Some(model) = pick {
            self.bot_models.insert(bot_index, model);
        }
        if refresh {
            self.refresh_models();
        }
        if open_providers {
            self.key_input.clear();
            self.key_feedback = None;
            self.selected_provider = provider;
            self.view = View::Providers;
        }
    }

    fn render_provider_list(&mut self, ui: &mut Ui) {
        ui.heading("Provider API keys");
        for provider in Provider::CLOUD {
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
        section_title(ui, "PROVIDER API KEY", provider.label());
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
            if ui.add_enabled(has_input, Button::new("Save on this device")).clicked() {
                let result = provider::save_key(provider, &self.key_input);
                match result {
                    Ok(()) => {
                        self.key_input.clear();
                        self.session_keys.remove(&provider);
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
                        self.key_input.clear();
                        self.key_feedback = Some(("Using the API key for this session.".into(), false));
                    }
                    Err(error) => self.key_feedback = Some((error.to_string(), true)),
                }
            }
            if temporary && ui.button("Forget session key").clicked() {
                self.key_input.clear();
                self.session_keys.remove(&provider);
                self.key_feedback = Some(("Session key removed.".into(), false));
            }
            if saved && ui.button("Remove saved key").clicked() {
                self.key_input.clear();
                match provider::remove_key(provider) {
                    Ok(()) => {
                        self.configured_keys.remove(&provider);
                        self.key_feedback = Some(("API key removed.".into(), false));
                    }
                    Err(error) => self.key_feedback = Some((format!("{error:#}"), true)),
                }
            }
        });
        show_feedback(ui, self.key_feedback.as_ref());
    }

    fn finish_action(&mut self, index: usize, approve: bool) {
        let ChatScope::Bot(bot_index) = self.chat_scopes[index] else {
            return;
        };
        let bot = &self.workspace.bots[bot_index];
        let session = self.sessions.entry(index).or_default();
        let Some(action) = session.actions.first() else {
            return;
        };
        if approve && (bot.connection.provider == Provider::Ollama || !bot.connection.workspace_actions) {
            session.error = Some("Enable app actions for this bot before approving, or decline this action.".into());
            return;
        }

        let chat_count = self.workspace.chats.len();
        let routine_count = self.workspace.routines.len();
        let mut old_title = None;
        let outcome = if approve {
            match action {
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
            self.finish_action(index, approve);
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
        section_title(ui, "BOT PROFILE", &bot.name);
        if !bot.title.trim().is_empty() {
            ui.label(RichText::new(&bot.title).size(16.0).color(MUTED));
        }
        ui.add_space(12.0);
        let mut open = false;
        let mut create = false;
        ui.horizontal_wrapped(|ui| {
            open = ui.button("Open chats").clicked();
            create = ui.button("New chat").clicked();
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
                    for provider in [Provider::Ollama].into_iter().chain(Provider::CLOUD) {
                        ui.selectable_value(&mut edit.provider, provider, provider.label());
                    }
                });
            if edit.provider != previous_provider {
                edit.model.clear();
                edit.workspace_actions = false;
            }
            let cloud = edit.provider != Provider::Ollama;
            if cloud {
                ui.label("Model ID");
                ui.add(TextEdit::singleline(&mut edit.model)
                    .hint_text("Model ID from your provider")
                    .char_limit(200)
                    .desired_width(320.0));
                ui.checkbox(&mut edit.workspace_actions, "Allow this model to propose app actions");
                ui.label(RichText::new(format!(
                    "Replies send this bot’s instructions and recent chat messages to {}.",
                    edit.provider.label()
                )).color(MUTED));
                if !self.configured_keys.contains(&edit.provider) && !self.session_keys.contains_key(&edit.provider) {
                    ui.label(RichText::new("Add this provider’s API key in Providers.").color(WARNING));
                }
            }
            save_connection = ui.add_enabled(
                edit != &bot.connection && (!cloud || !edit.model.trim().is_empty()),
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
        if create {
            self.create_chat(index);
        } else if open {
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
        ui.label(RichText::new("Paused in Personal Bot").color(WARNING).strong());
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
        self.render_header(ctx);
        if self.view == View::Chats {
            self.render_workspaces(ctx);
        }
        self.render_rail(ctx);
        egui::CentralPanel::default()
            .frame(panel_frame(BACKGROUND, Margin::symmetric(26, 20)))
            .show(ctx, |ui| match self.view {
                View::Chats => self.render_chat(ui),
                View::Bots => self.render_bot(ui),
                View::Routines => self.render_routine(ui),
                View::Providers => self.render_provider(ui),
            });
        self.render_action_review(ctx);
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
            style.spacing.item_spacing = Vec2::new(8.0, 8.0);
            ctx.set_style(style);
            self.styled = true;
            self.refresh_models();
            self.configured_keys = Provider::CLOUD.into_iter()
                .filter(|provider| provider::read_key(*provider).is_ok_and(|key| key.is_some()))
                .collect();
        }
        self.poll_models();
        self.poll_replies();
        if self.model_request.is_some() {
            ctx.request_repaint_after(Duration::from_millis(100));
        }
        self.render(ctx);
    }
}

fn panel_frame(fill: Color32, margin: Margin) -> Frame {
    Frame::new().fill(fill).inner_margin(margin)
}

fn nav_button(ui: &mut Ui, label: &str, selected: bool) -> egui::Response {
    ui.add(
        Button::new(RichText::new(label).strong().color(if selected { ACCENT } else { MUTED }))
            .fill(if selected { USER_SURFACE } else { RAIL })
            .corner_radius(7)
            .min_size(Vec2::new(70.0, 30.0)),
    )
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

fn render_message(ui: &mut Ui, message: &Message, bot_label: &str) {
    let (label, fill, tone) = match message.role.as_str() {
        "user" => ("You", USER_SURFACE, ACCENT),
        "assistant" | "bot" => (bot_label, SURFACE, ACCENT),
        "system" => ("System", RAIL, MUTED),
        "tool" => ("Tool", RAIL, MUTED),
        "app" => ("App action", RAIL, MUTED),
        other => (other, RAIL, MUTED),
    };
    panel_frame(fill, Margin::same(12))
        .stroke(Stroke::new(1.0_f32, BORDER))
        .corner_radius(9)
        .show(ui, |ui| {
            ui.set_min_width(ui.available_width());
            ui.horizontal_wrapped(|ui| {
                ui.label(RichText::new(label).small().strong().color(tone));
                if !message.kind.is_empty() && message.kind != "text" {
                    ui.label(RichText::new(&message.kind).small().color(MUTED));
                }
            });
            if !message.text.is_empty() {
                ui.add(egui::Label::new(&message.text).wrap().selectable(true));
            }
        });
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

fn chat_activity(chat: &Chat) -> i64 {
    chat.messages.last().map_or(0, |message| message.at)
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
        app.poll_replies();
        let saved = storage::load(&path).unwrap();
        assert_eq!(saved.chats[2].messages[0].text, "Beta reply");
        assert!(saved.chats[index].messages.is_empty());
        assert!(app.sessions[&index].failed);
        assert!(app.sessions[&2].error.is_none());
    }

    #[test]
    fn renders_chat_and_group_views_at_minimum_window_size() {
        let mut app = App::new(workspace(), PathBuf::new());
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
            assert!(actions.top() > 200.0 && actions.bottom() <= 570.0);
            assert!(!output.shapes.is_empty());
        }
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
        app.finish_action(0, true);
        assert_eq!(app.workspace.chats[0].title, "Planning");
        assert_eq!(app.sessions[&0].actions.len(), 3);

        app.workspace.bots[0].connection.workspace_actions = true;
        app.select_scope(ChatScope::Bot(1));
        app.finish_action(0, true);
        app.finish_action(0, true);
        app.finish_action(0, false);
        let saved = storage::load(&path).unwrap();
        assert_eq!(saved.chats[0].title, "New title");
        assert_eq!(saved.chats[2].title, "Planning");
        assert_eq!(saved.chats.last().unwrap().bot_id.as_deref(), Some("alpha"));
        assert_eq!(saved.chats[0].messages.len(), 3);
        assert!(saved.routines.is_empty());
        assert!(app.sessions[&0].actions.is_empty());

        app.sessions.get_mut(&0).unwrap().actions.push(Action::RenameChat { title: "Bad save".into() });
        app.data_path = path.join("unwritable.json");
        app.finish_action(0, true);
        assert_eq!(app.workspace.chats[0].title, "New title");
        assert_eq!(app.workspace.chats[0].messages.len(), 3);
        assert_eq!(app.sessions[&0].actions.len(), 1);
    }
}
