use std::{
    fs::File,
    io::ErrorKind,
    path::{Path, PathBuf},
    sync::mpsc::{self, Receiver, TryRecvError},
    thread,
};

use anyhow::{ensure, Context as _, Result};
use eframe::egui::{self, Color32, Context, RichText, Ui};
use serde::{Deserialize, Serialize};

use crate::{brand, model::Workspace, ui};

const BACKGROUND: Color32 = Color32::from_rgb(20, 21, 26);
const SURFACE: Color32 = Color32::from_rgb(30, 31, 39);
const BORDER: Color32 = Color32::from_rgb(61, 63, 79);
const INK: Color32 = Color32::from_rgb(246, 245, 255);
const MUTED: Color32 = Color32::from_rgb(186, 183, 203);
const ACCENT: Color32 = Color32::from_rgb(190, 191, 255);

#[derive(Deserialize, Serialize)]
struct Profile {
    display_name: String,
}

fn profile_path(workspace: &Path) -> PathBuf {
    let mut filename = workspace.as_os_str().to_owned();
    filename.push(".silas-profile.json");
    PathBuf::from(filename)
}

fn validate_name(input: &str) -> Result<&str> {
    let name = input.trim();
    ensure!(!name.is_empty() && name.chars().count() <= 60 && !name.chars().any(char::is_control),
        "Enter a display name of 1–60 characters.");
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
        Err(error) if error.error.kind() == ErrorKind::AlreadyExists =>
            read_profile(workspace)?.context("The local profile changed. Please retry."),
        Err(error) => Err(error.error).with_context(|| format!("Save profile {}", path.display())),
    }
}

type Loaded = Result<(Workspace, Option<Profile>)>;

enum Screen {
    Start,
    Loading(Receiver<Loaded>),
    Signup { workspace: Workspace, name: String, error: Option<String> },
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
                ui::App::with_display_name(workspace, self.path.clone(), profile.display_name))),
            Ok((workspace, None)) => Screen::Signup { workspace, name: String::new(), error: None },
            Err(error) => Screen::Error(format!("{error:#}")),
        };
    }

    fn submit(&mut self) {
        let Screen::Signup { name, error, .. } = &mut self.screen else { return; };
        match create_profile(&self.path, name) {
            Ok(profile) => {
                if let Screen::Signup { workspace, .. } = std::mem::replace(&mut self.screen, Screen::Start) {
                    self.loaded(Ok((workspace, Some(profile))));
                }
            }
            Err(reason) => *error = Some(format!("{reason:#}")),
        }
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
                card(ctx, 230.0, |ui| {
                    ui.vertical_centered(|ui| {
                        brand::show(ui, 72.0);
                        ui.add_space(12.0);
                        ui.label(RichText::new("Silas").size(31.0).strong().color(INK));
                        ui.add_space(14.0);
                        ui.add(egui::Spinner::new().size(17.0).color(ACCENT));
                        ui.label(RichText::new("Opening your workspace…").color(MUTED));
                    });
                });
                if matches!(self.screen, Screen::Start) { self.start_load(ctx); }
            }
            Screen::Signup { name, error, .. } => {
                let mut submit = false;
                card(ctx, 350.0, |ui| {
                    brand::show(ui, 58.0);
                    ui.add_space(15.0);
                    ui.label(RichText::new("Welcome to Silas").size(30.0).strong().color(INK));
                    ui.label(RichText::new("Create a local profile for this workspace on your device.").size(15.0).color(MUTED));
                    ui.add_space(18.0);
                    ui.label(RichText::new("Display name").strong().color(INK));
                    let field = ui.add(egui::TextEdit::singleline(name)
                        .id_salt("signup-name").hint_text("Your name").char_limit(60)
                        .margin(egui::Margin::symmetric(10, 9)).desired_width(f32::INFINITY));
                    if field.changed() { *error = None; }
                    let enter = field.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter));
                    if let Some(message) = error.as_deref() {
                        ui.colored_label(Color32::from_rgb(255, 187, 161), message);
                    }
                    ui.add_space(10.0);
                    let valid = validate_name(name).is_ok();
                    let button = egui::Button::new(RichText::new("Create profile").strong().size(15.0).color(BACKGROUND))
                        .fill(ACCENT).corner_radius(9).min_size(egui::vec2(ui.available_width(), 39.0));
                    submit = ui.add_enabled(valid, button).clicked() || (valid && enter);
                });
                if submit { self.submit(); ctx.request_repaint(); }
            }
            Screen::Error(message) => {
                let mut retry = false;
                card(ctx, 300.0, |ui| {
                    brand::show(ui, 48.0);
                    ui.add_space(12.0);
                    ui.heading("Couldn’t open your workspace");
                    ui.label(message.as_str());
                    ui.label("Check the file and its permissions, then try again.");
                    retry = ui.button("Try again").clicked();
                });
                if retry { self.start_load(ctx); }
            }
            Screen::Chat(_) => ctx.request_repaint(),
        }
    }
}

fn card(ctx: &Context, height: f32, contents: impl FnOnce(&mut Ui)) {
    egui::CentralPanel::default().frame(egui::Frame::new().fill(BACKGROUND)).show(ctx, |ui| {
        let width = ui.available_width().min(458.0);
        let left = ((ui.available_width() - width) * 0.5).max(0.0);
        ui.add_space(((ui.available_height() - height) * 0.5).max(10.0));
        ui.horizontal_top(|ui| {
            ui.add_space(left);
            egui::Frame::new().fill(SURFACE).stroke(egui::Stroke::new(1.0_f32, BORDER))
                .corner_radius(20).inner_margin(egui::Margin::symmetric(30, 27))
                .show(ui, |ui| {
                    ui.vertical(|ui| {
                        ui.set_width((width - 62.0).max(1.0));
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
    use crate::storage;

    #[test]
    fn first_signup_preserves_workspace_and_reopens_in_chat() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("workspace.json");
        storage::create(&path, &Workspace::default()).unwrap();
        let before = std::fs::read(&path).unwrap();
        let mut desktop = Desktop::new(path.clone(), None);
        desktop.loaded(Ok((storage::load(&path).unwrap(), read_profile(&path).unwrap())));
        let Screen::Signup { name, .. } = &mut desktop.screen else { panic!("expected signup") };
        *name = "  Hrithik  ".into();
        let ctx = egui::Context::default();
        let mut frame = |events| ctx.run(egui::RawInput {
            screen_rect: Some(egui::Rect::from_min_size(egui::Pos2::ZERO, egui::vec2(820.0, 570.0))),
            events, ..Default::default()
        }, |ctx| desktop.startup_frame(ctx));
        frame(vec![]);
        let output = frame(vec![]);
        let position = output.shapes.iter().find_map(|shape| match &shape.shape {
            egui::Shape::Text(t) if t.galley.text() == "Create profile" => Some(t.pos + t.galley.size() * 0.5),
            _ => None,
        }).unwrap();
        for pressed in [true, false] {
            frame(vec![egui::Event::PointerMoved(position), egui::Event::PointerButton {
                pos: position, button: egui::PointerButton::Primary, pressed, modifiers: Default::default(),
            }]);
        }
        assert!(matches!(desktop.screen, Screen::Chat(_)));
        assert_eq!(read_profile(&path).unwrap().unwrap().display_name, "Hrithik");
        assert_eq!(std::fs::read(&path).unwrap(), before);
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
