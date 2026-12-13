use std::{
    fs::File,
    io::ErrorKind,
    path::{Path, PathBuf},
    sync::mpsc::{self, Receiver, TryRecvError},
    thread,
};

use anyhow::{ensure, Context as _, Result};
use eframe::egui::{self, Color32, Context, RichText, Stroke, Ui};
use serde::{Deserialize, Serialize};

use crate::{
    brand,
    model::{Provider, Workspace},
    provider::{self, KeyCheckOutcome},
    storage, ui,
};

const BACKGROUND: Color32 = Color32::from_rgb(22, 27, 25);
const CARD_WASH: Color32 = Color32::from_rgb(30, 36, 33);
const CARD_BORDER: Color32 = Color32::from_rgb(56, 66, 60);
const INK: Color32 = Color32::from_rgb(243, 246, 240);
const MUTED: Color32 = Color32::from_rgb(183, 193, 185);
const ACCENT: Color32 = Color32::from_rgb(198, 224, 157);
const OK_GREEN: Color32 = Color32::from_rgb(154, 226, 173);
const WARN_CORAL: Color32 = Color32::from_rgb(255, 187, 161);
const BILLING_URL: &str = "https://app.dusk.bot/plans?source=silas_desktop";

#[derive(Deserialize, Serialize)]
struct Profile {
    display_name: String,
}

fn profile_path(workspace: &Path) -> PathBuf {
    let mut filename = workspace.as_os_str().to_owned();
    // Keep reading the sidecar created by earlier desktop builds.
    filename.push(".silas-profile.json");
    PathBuf::from(filename)
}

fn validate_name(input: &str) -> Result<&str> {
    let name = input.trim();
    ensure!(
        !name.is_empty() && name.chars().count() <= 60 && !name.chars().any(char::is_control),
        "Enter a display name of 1–60 characters."
    );
    Ok(name)
}

fn read_profile(workspace: &Path) -> Result<Option<Profile>> {
    let path = profile_path(workspace);
    let file = match File::open(&path) {
        Ok(file) => file,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error).with_context(|| format!("Open profile {}", path.display())),
    };
    let profile: Profile = serde_json::from_reader(file)
        .with_context(|| format!("Read profile {}", path.display()))?;
    validate_name(&profile.display_name)?;
    Ok(Some(profile))
}

fn create_profile(workspace: &Path, input: &str) -> Result<Profile> {
    let profile = Profile { display_name: validate_name(input)?.to_owned() };
    let path = profile_path(workspace);
    let folder = path.parent().filter(|p| !p.as_os_str().is_empty()).unwrap_or(Path::new("."));
    let mut tmp = tempfile::NamedTempFile::new_in(folder).context("Create local profile file")?;
    serde_json::to_writer(&mut tmp, &profile)?;
    tmp.as_file().sync_all()?;
    match tmp.persist_noclobber(&path) {
        Ok(_) => Ok(profile),
        Err(error) if error.error.kind() == ErrorKind::AlreadyExists => {
            read_profile(workspace)?.context("The local profile changed. Please retry.")
        }
        Err(error) => Err(error.error).with_context(|| format!("Save profile {}", path.display())),
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum AiFork {
    Byo,
    SilasPlan,
}

struct ConnectState {
    workspace: Workspace,
    display_name: String,
    fork: AiFork,
    selected_provider: Provider,
    api_key: String,
    checking: Option<Receiver<KeyCheckOutcome>>,
    outcome: Option<KeyCheckOutcome>,
    connected_provider: Option<Provider>,
    session_key: Option<(Provider, String)>,
    plan_opened: bool,
}

type Loaded = Result<(Workspace, Option<Profile>)>;

enum Screen {
    Start,
    Loading(Receiver<Loaded>),
    Signup { workspace: Workspace, name: String, error: Option<String> },
    ConnectAi(Box<ConnectState>),
    Chat(Box<ui::App>),
    Error(String),
}

pub struct Desktop {
    path: PathBuf,
    source: Option<PathBuf>,
    screen: Screen,
}

impl Desktop {
    pub fn new(path: PathBuf, source: Option<PathBuf>) -> Self {
        Self { path, source, screen: Screen::Start }
    }

    fn start_load(&mut self, ctx: &Context) {
        let (send, receive) = mpsc::channel();
        let path = self.path.clone();
        let source = self.source.clone();
        let ctx = ctx.clone();
        self.screen = match thread::Builder::new().name("open-workspace".into()).spawn(move || {
            let result = crate::open_workspace(&path, source.as_deref())
                .and_then(|workspace| Ok((workspace, read_profile(&path)?)));
            let _ = send.send(result);
            ctx.request_repaint();
        }) {
            Ok(_) => Screen::Loading(receive),
            Err(error) => Screen::Error(format!("Could not start loading the workspace. {error}")),
        };
    }

    fn loaded(&mut self, result: Loaded) {
        self.screen = match result {
            Ok((workspace, Some(profile))) => Screen::Chat(Box::new(
                ui::App::with_display_name(workspace, self.path.clone(), profile.display_name),
            )),
            Ok((workspace, None)) => Screen::Signup { workspace, name: String::new(), error: None },
            Err(error) => Screen::Error(format!("{error:#}")),
        };
    }

    fn submit(&mut self) {
        let Screen::Signup { name, error, .. } = &mut self.screen else { return; };
        match create_profile(&self.path, name) {
            Ok(profile) => {
                if let Screen::Signup { workspace, .. } = std::mem::replace(&mut self.screen, Screen::Start) {
                    self.screen = Screen::ConnectAi(Box::new(ConnectState {
                        workspace,
                        display_name: profile.display_name,
                        fork: AiFork::Byo,
                        selected_provider: Provider::OpenAi,
                        api_key: String::new(),
                        checking: None,
                        outcome: None,
                        connected_provider: None,
                        session_key: None,
                        plan_opened: false,
                    }));
                }
            }
            Err(reason) => *error = Some(format!("{reason:#}")),
        }
    }

    fn finish_connect(&mut self) {
        let Screen::ConnectAi(mut state) = std::mem::replace(&mut self.screen, Screen::Start) else {
            return;
        };
        if let Some(connected) = state.connected_provider {
            auto_connect_default_bot(&mut state.workspace, connected);
            let _ = storage::save(&self.path, &state.workspace);
        }
        let mut app = ui::App::with_display_name(state.workspace, self.path.clone(), state.display_name);
        if let Some((provider, key)) = state.session_key {
            app.set_session_key(provider, key);
        }
        self.screen = Screen::Chat(Box::new(app));
    }

    fn startup_frame(&mut self, ctx: &Context) {
        if let Screen::Loading(receive) = &self.screen {
            match receive.try_recv() {
                Ok(result) => self.loaded(result),
                Err(TryRecvError::Disconnected) => self.screen = Screen::Error("Workspace loading stopped.".into()),
                Err(TryRecvError::Empty) => {}
            }
        }
        match &mut self.screen {
            Screen::Start | Screen::Loading(_) => {
                card(ctx, 230.0, 458.0, |ui| {
                    ui.vertical_centered(|ui| {
                        brand::show(ui, 72.0);
                        ui.add_space(12.0);
                        ui.add(egui::Spinner::new().size(17.0).color(ACCENT));
                        ui.label(RichText::new("Opening your workspace…").color(MUTED));
                    });
                });
                if matches!(self.screen, Screen::Start) {
                    self.start_load(ctx);
                }
            }
            Screen::Signup { name, error, .. } => {
                let mut submit = false;
                card(ctx, 370.0, 468.0, |ui| {
                    step_badge(ui, "Step 1 of 3 · Hello");
                    ui.add_space(8.0);
                    brand::show(ui, 54.0);
                    ui.add_space(12.0);
                    ui.label(RichText::new(format!("Welcome to {}", crate::brand::APP_NAME)).size(28.0).strong().color(INK));
                    ui.label(RichText::new("No account required. Choose a display name for this device.").size(14.5).color(MUTED));
                    ui.add_space(14.0);
                    ui.label(RichText::new("Display name").strong().color(INK));
                    let field = ui.add(
                        egui::TextEdit::singleline(name)
                            .id_salt("signup-name")
                            .hint_text("Your name")
                            .char_limit(60)
                            .margin(egui::Margin::symmetric(12, 10))
                            .desired_width(f32::INFINITY),
                    );
                    if field.changed() {
                        *error = None;
                    }
                    let enter = field.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter));
                    if let Some(message) = error.as_deref() {
                        ui.colored_label(WARN_CORAL, message);
                    }
                    ui.add_space(12.0);
                    let valid = validate_name(name).is_ok();
                    let button = pill_button("Continue", true, ui.available_width());
                    submit = ui.add_enabled(valid, button).clicked() || (valid && enter);
                });
                if submit {
                    self.submit();
                    ctx.request_repaint();
                }
            }
            Screen::ConnectAi(state) => {
                if let Some(rx) = &state.checking {
                    match rx.try_recv() {
                        Ok(outcome) => {
                            state.checking = None;
                            if outcome.is_ok() {
                                let p = state.selected_provider;
                                let trimmed = state.api_key.trim().to_owned();
                                if provider::save_key(p, &trimmed).is_err() {
                                    state.session_key = Some((p, trimmed));
                                }
                                state.connected_provider = Some(p);
                                state.api_key.clear();
                            }
                            state.outcome = Some(outcome);
                        }
                        Err(TryRecvError::Disconnected) => {
                            state.checking = None;
                            state.outcome = Some(KeyCheckOutcome::Unreachable("Verification stopped unexpectedly.".into()));
                        }
                        Err(TryRecvError::Empty) => {}
                    }
                }
                let mut proceed = false;
                card(ctx, 500.0, 580.0, |ui| {
                    step_badge(ui, "Step 2 of 3 · Connect AI");
                    ui.add_space(8.0);
                    ui.label(RichText::new("Choose how to power Silas").size(24.0).strong().color(INK));
                    ui.label(RichText::new("Use a Silas plan, paste your own API key, or start right away with a local model.").size(13.5).color(MUTED));
                    ui.add_space(10.0);

                    ui.columns(2, |cols| {
                        let plan_selected = state.fork == AiFork::SilasPlan;
                        if fork_card(&mut cols[0], "Silas plan", "Managed models via Silas billing — no API keys needed.", plan_selected).clicked() {
                            state.fork = AiFork::SilasPlan;
                            state.plan_opened = true;
                            cols[0].ctx().open_url(egui::OpenUrl::new_tab(BILLING_URL));
                        }
                        let byo_selected = state.fork == AiFork::Byo;
                        if fork_card(&mut cols[1], "I have my own keys", "Connect OpenAI, Anthropic, Gemini, Grok, plans, or Ollama.", byo_selected).clicked() {
                            state.fork = AiFork::Byo;
                        }
                    });

                    ui.add_space(10.0);
                    if state.fork == AiFork::SilasPlan {
                        soft_panel(ui, |ui| {
                            ui.label(RichText::new("Silas plan checkout opens in your browser.").strong().color(INK));
                            ui.label(RichText::new("You are never blocked on payment — you can jump into chat right now with local Ollama or connect a key anytime.").size(12.5).color(MUTED));
                            ui.add_space(4.0);
                            ui.hyperlink_to("Open Silas billing", BILLING_URL);
                        });
                    } else {
                        ui.label(RichText::new("Provider").strong().color(INK));
                        ui.horizontal_wrapped(|ui| {
                            for p in [
                                Provider::OpenAi,
                                Provider::Anthropic,
                                Provider::Gemini,
                                Provider::Xai,
                                Provider::ChatGptPlan,
                                Provider::ClaudePlan,
                                Provider::Ollama,
                            ] {
                                let chosen = state.selected_provider == p;
                                let btn = egui::Button::new(RichText::new(p.label()).size(12.5).color(if chosen { BACKGROUND } else { INK }))
                                    .fill(if chosen { ACCENT } else { CARD_WASH })
                                    .stroke(Stroke::new(1.0_f32, if chosen { ACCENT } else { CARD_BORDER }))
                                    .corner_radius(16);
                                if ui.add(btn).clicked() {
                                    state.selected_provider = p;
                                    state.outcome = None;
                                }
                            }
                        });
                        ui.add_space(8.0);
                        if state.selected_provider.is_plan() {
                            soft_panel(ui, |ui| {
                                ui.label(RichText::new(format!("Sign in via your {} CLI.", state.selected_provider.label())).color(INK));
                                if ui.button("Launch sign-in").clicked() {
                                    match crate::subscription::sign_in(state.selected_provider) {
                                        Ok(()) => {
                                            state.connected_provider = Some(state.selected_provider);
                                            state.outcome = Some(KeyCheckOutcome::Verified(
                                                "Sign-in launched. Your default bot is set to this plan.".into(),
                                            ));
                                        }
                                        Err(e) => state.outcome = Some(KeyCheckOutcome::Invalid(format!("{e:#}"))),
                                    }
                                }
                            });
                        } else if state.selected_provider == Provider::Ollama {
                            soft_panel(ui, |ui| {
                                ui.label(RichText::new("Local Ollama runs privately on this computer — no API key needed.").color(INK));
                                state.connected_provider = Some(Provider::Ollama);
                            });
                        } else {
                            let label = state.selected_provider.label();
                            ui.label(RichText::new(format!("{label} API key")).strong().color(INK));
                            ui.hyperlink_to(format!("Get a {label} key (opens your browser)"), provider::key_page(state.selected_provider));
                            let mut field = egui::TextEdit::singleline(&mut state.api_key)
                                .id_salt(("onboarding-key", state.selected_provider))
                                .password(true)
                                .hint_text(format!("Paste your {label} API key"))
                                .margin(egui::Margin::symmetric(10, 8))
                                .desired_width(f32::INFINITY)
                                .show(ui);
                            field.state.clear_undoer();
                            field.state.store(ui.ctx(), field.response.id);
                            ui.add_space(6.0);
                            let busy = state.checking.is_some();
                            let can_test = !busy && !state.api_key.trim().is_empty();
                            ui.horizontal(|ui| {
                                if ui.add_enabled(can_test, pill_button("Test & connect", false, 140.0)).clicked() {
                                    let p = state.selected_provider;
                                    let key = state.api_key.clone();
                                    let (tx, rx) = mpsc::channel();
                                    let ctx = ui.ctx().clone();
                                    state.checking = Some(rx);
                                    state.outcome = None;
                                    thread::spawn(move || {
                                        let _ = tx.send(provider::verify_key(p, &key));
                                        ctx.request_repaint();
                                    });
                                }
                                if busy {
                                    ui.add(egui::Spinner::new().size(15.0).color(ACCENT));
                                    ui.label(RichText::new("Testing key…").color(MUTED));
                                }
                            });
                        }
                        if let Some(outcome) = &state.outcome {
                            ui.add_space(6.0);
                            let (prefix, color) = if outcome.is_ok() { ("✓ ", OK_GREEN) } else { ("! ", WARN_CORAL) };
                            ui.label(RichText::new(format!("{prefix}{}", outcome.message())).color(color));
                        }
                    }

                    ui.add_space(14.0);
                    let cta = if state.connected_provider.is_some() {
                        "Start first chat"
                    } else {
                        "Continue with local / free fallback"
                    };
                    if ui.add(pill_button(cta, true, ui.available_width())).clicked() {
                        proceed = true;
                    }
                });
                if proceed {
                    self.finish_connect();
                    ctx.request_repaint();
                }
            }
            Screen::Error(message) => {
                let mut retry = false;
                card(ctx, 300.0, 458.0, |ui| {
                    brand::show(ui, 48.0);
                    ui.add_space(12.0);
                    ui.heading("Couldn’t open your workspace");
                    ui.label(message.as_str());
                    ui.label("Check the file and its permissions, then try again.");
                    retry = ui.button("Try again").clicked();
                });
                if retry {
                    self.start_load(ctx);
                }
            }
            Screen::Chat(_) => ctx.request_repaint(),
        }
    }
}

fn auto_connect_default_bot(workspace: &mut Workspace, provider: Provider) {
    let model = provider::default_model(provider).to_owned();
    if provider == Provider::OpenAi && workspace.openai_default_model.is_empty() && !model.is_empty() {
        workspace.openai_default_model = model.clone();
    }
    if let Some(bot) = workspace.bots.first_mut() {
        bot.connection.provider = provider;
        if !model.is_empty() {
            bot.connection.model = model;
        }
    }
}

fn step_badge(ui: &mut Ui, text: &str) {
    egui::Frame::new()
        .fill(CARD_WASH)
        .stroke(Stroke::new(1.0_f32, CARD_BORDER))
        .corner_radius(14)
        .inner_margin(egui::Margin::symmetric(10, 4))
        .show(ui, |ui| {
            ui.label(RichText::new(text).size(11.5).strong().color(ACCENT));
        });
}

fn soft_panel(ui: &mut Ui, contents: impl FnOnce(&mut Ui)) {
    egui::Frame::new()
        .fill(CARD_WASH)
        .stroke(Stroke::new(1.0_f32, CARD_BORDER))
        .corner_radius(16)
        .inner_margin(egui::Margin::same(14))
        .show(ui, |ui| {
            ui.set_width(ui.available_width());
            contents(ui);
        });
}

fn fork_card(ui: &mut Ui, title: &str, subtitle: &str, selected: bool) -> egui::Response {
    let frame = egui::Frame::new()
        .fill(if selected { Color32::from_rgb(38, 48, 41) } else { CARD_WASH })
        .stroke(Stroke::new(if selected { 1.5_f32 } else { 1.0_f32 }, if selected { ACCENT } else { CARD_BORDER }))
        .corner_radius(16)
        .inner_margin(egui::Margin::same(12));
    let response = frame
        .show(ui, |ui| {
            ui.set_min_height(74.0);
            ui.set_width(ui.available_width());
            ui.label(RichText::new(title).strong().size(14.0).color(INK));
            ui.add_space(3.0);
            ui.label(RichText::new(subtitle).size(12.0).color(MUTED));
        })
        .response;
    response.interact(egui::Sense::click())
}

fn pill_button(label: &str, primary: bool, width: f32) -> egui::Button<'_> {
    egui::Button::new(
        RichText::new(label)
            .strong()
            .size(14.5)
            .color(if primary { BACKGROUND } else { INK }),
    )
    .fill(if primary { ACCENT } else { CARD_WASH })
    .stroke(Stroke::new(1.0_f32, if primary { ACCENT } else { CARD_BORDER }))
    .corner_radius(20)
    .min_size(egui::vec2(width, 38.0))
}

fn card(ctx: &Context, height: f32, max_width: f32, contents: impl FnOnce(&mut Ui)) {
    egui::CentralPanel::default().frame(egui::Frame::new().fill(BACKGROUND)).show(ctx, |ui| {
        let width = ui.available_width().min(max_width);
        let left = ((ui.available_width() - width) * 0.5).max(0.0);
        ui.add_space(((ui.available_height() - height) * 0.5).max(10.0));
        ui.horizontal_top(|ui| {
            ui.add_space(left);
            egui::Frame::new().inner_margin(egui::Margin::symmetric(24, 20)).show(ui, |ui| {
                ui.vertical(|ui| {
                    ui.set_width((width - 50.0).max(1.0));
                    ui.visuals_mut().override_text_color = Some(INK);
                    ui.spacing_mut().item_spacing = egui::vec2(8.0, 8.0);
                    contents(ui);
                });
            });
        });
    });
}

impl eframe::App for Desktop {
    fn update(&mut self, ctx: &Context, frame: &mut eframe::Frame) {
        if let Screen::Chat(app) = &mut self.screen {
            app.update(ctx, frame);
        } else {
            self.startup_frame(ctx);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::Bot;

    #[test]
    fn three_screen_onboarding_flows_hello_to_connect_to_chat_and_reopens_in_chat() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("workspace.json");
        let ws = Workspace {
            bots: vec![Bot { id: "silas".into(), name: "Silas".into(), ..Bot::default() }],
            ..Workspace::default()
        };
        storage::create(&path, &ws).unwrap();
        let mut desktop = Desktop::new(path.clone(), None);
        desktop.loaded(Ok((storage::load(&path).unwrap(), read_profile(&path).unwrap())));
        let Screen::Signup { name, .. } = &mut desktop.screen else { panic!("expected signup") };
        *name = "  Hrithik  ".into();
        desktop.submit();
        assert!(matches!(desktop.screen, Screen::ConnectAi(_)));
        assert_eq!(read_profile(&path).unwrap().unwrap().display_name, "Hrithik");

        // Simulate verified provider auto-connect and advance to first chat
        if let Screen::ConnectAi(state) = &mut desktop.screen {
            state.connected_provider = Some(Provider::OpenAi);
        }
        desktop.finish_connect();
        assert!(matches!(desktop.screen, Screen::Chat(_)));
        let saved = storage::load(&path).unwrap();
        assert_eq!(saved.bots[0].connection.provider, Provider::OpenAi);
        assert_eq!(saved.bots[0].connection.model, provider::default_model(Provider::OpenAi));

        // Reopening with an existing profile skips straight to chat
        let mut restarted = Desktop::new(path.clone(), None);
        restarted.loaded(Ok((storage::load(&path).unwrap(), read_profile(&path).unwrap())));
        assert!(matches!(restarted.screen, Screen::Chat(_)));
    }

    #[test]
    fn profile_is_workspace_specific_and_cannot_be_overwritten_by_second_signup() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("workspace.json");
        let other = dir.path().join("test.json");
        assert!(create_profile(&path, "   ").is_err());
        assert!(create_profile(&path, "A\nB").is_err());
        assert_eq!(create_profile(&path, "First").unwrap().display_name, "First");
        assert_eq!(create_profile(&path, "Second").unwrap().display_name, "First");
        assert!(read_profile(&other).unwrap().is_none());
    }

    #[test]
    fn opening_missing_workspace_can_retry_after_file_is_restored() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("workspace.json");
        let mut desktop = Desktop::new(path.clone(), None);
        let ctx = Context::default();
        let receive = |desktop: &mut Desktop| {
            desktop.start_load(&ctx);
            let Screen::Loading(channel) = &desktop.screen else { panic!("expected loader") };
            let loaded = channel.recv_timeout(std::time::Duration::from_secs(10)).unwrap();
            desktop.loaded(loaded);
        };
        receive(&mut desktop);
        assert!(matches!(desktop.screen, Screen::Error(_)));
        storage::create(&path, &Workspace::default()).unwrap();
        receive(&mut desktop);
        assert!(matches!(desktop.screen, Screen::Signup { .. }));
    }
}
