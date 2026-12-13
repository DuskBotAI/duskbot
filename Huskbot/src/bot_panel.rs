use super::*;
use std::path::Path;
use std::io::Read;

#[derive(Default)]
pub(super) struct Panel {
    pub open: bool,
    opened: Option<(usize, f64)>,
    views: HashMap<usize, BotView>,
}

#[derive(Default)]
struct BotView {
    tab: BotTab,
    query: String,
    category: usize,
    alphabetical: bool,
    expanded: bool,
    path: String,
    feedback: String,
}

#[derive(Clone, Copy, Default, PartialEq, Eq)]
enum BotTab {
    #[default]
    Activity,
    Computer,
    Library,
}

impl Panel {
    pub fn open_computer(&mut self, owner: usize) {
        self.open = true;
        self.views.entry(owner).or_default().tab = BotTab::Computer;
    }

    pub fn open_library(&mut self, owner: usize) {
        self.open = true;
        self.views.entry(owner).or_default().tab = BotTab::Library;
    }
}

impl App {
    pub(super) fn render_bot_panel(&mut self, ctx: &Context) {
        if self.view != View::Chats { return; }
        let chat = self.selected_chats.get(&self.scope).copied();
        let Some(ChatScope::Bot(owner)) = chat.map(|i| self.chat_scopes[i]).or(Some(self.scope)) else { return; };
        let wide = ctx.available_rect().width() >= 865.0;
        if !self.bot_panel.open {
            if chat.is_none() {
                egui::TopBottomPanel::bottom("empty-bot-tools").show(ctx, |ui| {
                    if ui.button("Bot workspace").clicked() { self.bot_panel.open = true; }
                });
            }
            return;
        }
        let mut open = true;
        if wide {
            egui::SidePanel::right("bot-tools").default_width(288.0).width_range(254.0..=330.0)
                .frame(panel_frame(RAIL, Margin::same(14))).show(ctx, |ui| {
                    if ui.small_button("Hide panel").clicked() { open = false; }
                    self.bot_panel_contents(ui, owner, chat);
                });
        } else {
            egui::Window::new("Bot workspace").id(egui::Id::new("bot-tools-window"))
                .default_width(315.0).open(&mut open).collapsible(false)
                .show(ctx, |ui| self.bot_panel_contents(ui, owner, chat));
        }
        if !open { self.bot_panel.open = false; }
    }

    fn bot_panel_contents(&mut self, ui: &mut Ui, owner: usize, chat: Option<usize>) {
        let bot = &self.workspace.bots[owner];
        let now = ui.input(|i| i.time);
        let opened = self.bot_panel.opened.get_or_insert((owner, now));
        if opened.0 != owner { *opened = (owner, now); }
        let pulse = entrance_pulse(now - opened.1, ui.style().animation_time);
        if pulse.is_some() { ui.ctx().request_repaint(); }
        ui.vertical_centered(|ui| {
            avatar(ui, Avatar::Bot(self.bot_avatars[owner]), 52.0, pulse.unwrap_or_default());
            ui.heading(bot_display_name(bot));
            if ui.small_button("Rename bot").clicked() {
                self.rename = Some(RenameBot { index: owner, name: bot.name.clone(), error: None });
            }
        });
        let state = self.bot_panel.views.entry(owner).or_default();
        ui.horizontal(|ui| {
            ui.selectable_value(&mut state.tab, BotTab::Activity, "Activity");
            ui.selectable_value(&mut state.tab, BotTab::Computer, "Computer");
            ui.selectable_value(&mut state.tab, BotTab::Library, "Library");
        });
        ui.separator();
        if state.tab == BotTab::Computer {
            if let Some(index) = chat {
                self.browser.show(ui, index);
                if ui.add_enabled(!self.browser.active(), Button::new("Open application browser")).clicked() {
                    self.browser.open(index, "");
                }
            } else {
                ui.weak("Open a conversation to start a browser session.");
            }
            return;
        }
        if state.tab == BotTab::Activity {
            ScrollArea::vertical().id_salt(("activity", owner)).show(ui, |ui| {
                ui.heading("Routines");
                let mut count = 0;
                for routine in self.workspace.routines.iter().filter(|r| r.bot_id.as_ref() == Some(&bot.id)) {
                    count += 1;
                    if ui.button(&routine.name).on_hover_text("View schedule and prompt").clicked() {
                        self.selected_routine = Some(routine.id.clone());
                        self.view = View::Routines;
                    }
                    ui.weak(format!("Paused in {}", crate::brand::APP_NAME));
                }
                if count == 0 { ui.weak("No routines for this bot."); }
                ui.separator();
                ui.heading("Voice chat");
                ui.label("Voice calls unavailable");
                if cfg!(windows) { ui.weak("To dictate, click the message box and press Windows + H."); }
            });
            return;
        }

        ScrollArea::vertical().id_salt(("library", owner)).show(ui, |ui| {
            ui.add(TextEdit::singleline(&mut state.query).hint_text("Search this library"));
            ui.horizontal_wrapped(|ui| {
                for (i, name) in ["All", "Pages", "Media", "Files"].iter().enumerate() {
                    if ui.selectable_value(&mut state.category, i, *name).changed() { state.expanded = false; }
                }
            });
            ui.checkbox(&mut state.alphabetical, "Sort by name");
            let library = &mut self.workspace.bots[owner].library;
            let query = state.query.to_lowercase();
            let mut matches: Vec<_> = library.iter().rev().filter(|path| {
                (state.category == 0 || category(path) == state.category)
                    && file_name(path).to_lowercase().contains(&query)
            }).collect();
            if state.alphabetical { matches.sort_by_key(|p| file_name(p).to_lowercase()); }
            if matches.is_empty() { ui.weak(if library.is_empty() { "No files in this library." } else { "No matching files." }); }
            let limit = if state.expanded { matches.len() } else { 5 };
            for path in matches.iter().take(limit) {
                if ui.add_enabled(chat.is_some(), Button::new(file_name(path))).on_hover_text(
                    format!("{}\nAdd to this chat draft", path.display())).clicked() {
                    if let Some(index) = chat {
                        match draft_attachment(path) {
                            Ok(text) => {
                                let draft = &mut self.sessions.entry(index).or_default().draft;
                                if !draft.is_empty() { draft.push_str("\n\n"); }
                                draft.push_str(&text);
                                state.feedback = "Added to your draft.".into();
                            }
                            Err(e) => state.feedback = e.to_string(),
                        }
                    }
                }
            }
            if matches.len() > 5 && ui.small_button(if state.expanded { "Show fewer" } else { "Show more" }).clicked() {
                state.expanded = !state.expanded;
            }
            ui.separator();
            ui.label("Add a local file");
            ui.add(TextEdit::singleline(&mut state.path).hint_text("Paste a full file path"));
            #[cfg(windows)]
            if ui.button("Browse files…").clicked() {
                if let Some(path) = browse_file() { state.path = path.to_string_lossy().into_owned(); }
            }
            if ui.button("Add to library").clicked() {
                let path = PathBuf::from(state.path.trim().trim_matches('"'));
                if !path.is_absolute() || !path.is_file() {
                    state.feedback = "Choose an existing file using its full path.".into();
                } else if library.contains(&path) {
                    state.feedback = "Already in this library.".into();
                } else {
                    library.push(path);
                    match storage::save(&self.data_path, &self.workspace) {
                        Ok(()) => { state.path.clear(); state.feedback = "File linked.".into(); }
                        Err(err) => { self.workspace.bots[owner].library.pop(); state.feedback = err.to_string(); }
                    }
                }
            }
            if !state.feedback.is_empty() { ui.label(&state.feedback); }
        });
    }
}

fn file_name(path: &Path) -> &str {
    path.file_name().and_then(|name| name.to_str()).unwrap_or("File")
}

fn category(path: &Path) -> usize {
    match path.extension().and_then(|s| s.to_str()).unwrap_or("").to_ascii_lowercase().as_str() {
        "md" | "txt" | "markdown" => 1,
        "jpg" | "jpeg" | "png" | "webp" | "gif" | "mp3" | "wav" | "mp4" | "mov" => 2,
        _ => 3,
    }
}

fn draft_attachment(path: &Path) -> anyhow::Result<String> {
    let name = file_name(path);
    anyhow::ensure!(path.is_file(), "File is no longer available.");
    if category(path) != 1 { return Ok(format!("File reference: {name} (contents not included)")); }
    let mut bytes = Vec::new();
    std::fs::File::open(path)?.take(32769).read_to_end(&mut bytes)?;
    anyhow::ensure!(bytes.len() <= 32768, "Choose a text file of 32 KiB or less.");
    Ok(format!("{name}\n\n{}", std::str::from_utf8(&bytes)?))
}

#[cfg(windows)]
pub(super) fn browse_file() -> Option<PathBuf> {
    use std::os::windows::ffi::OsStringExt;
    use windows_sys::Win32::UI::Controls::Dialogs::{
        GetOpenFileNameW, OPENFILENAMEW, OFN_FILEMUSTEXIST, OFN_NOCHANGEDIR,
    };
    let mut filename = vec![0u16; 32768];
    // The dialog writes into filename only for the duration of this call.
    let mut dialog: OPENFILENAMEW = unsafe { std::mem::zeroed() };
    dialog.lStructSize = std::mem::size_of::<OPENFILENAMEW>() as u32;
    dialog.hwndOwner = unsafe { windows_sys::Win32::UI::WindowsAndMessaging::GetForegroundWindow() };
    dialog.lpstrFile = filename.as_mut_ptr();
    dialog.nMaxFile = filename.len() as u32;
    dialog.Flags = OFN_FILEMUSTEXIST | OFN_NOCHANGEDIR;
    if unsafe { GetOpenFileNameW(&mut dialog) } == 0 { return None; }
    let end = filename.iter().position(|&c| c == 0)?;
    Some(std::ffi::OsString::from_wide(&filename[..end]).into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn selecting_a_text_file_includes_its_contents_but_binary_files_are_references() {
        let dir = tempfile::tempdir().unwrap();
        let page = dir.path().join("tasks.MD");
        let pdf = dir.path().join("report.pdf");
        std::fs::write(&page, "Review notes").unwrap();
        std::fs::write(&pdf, [0xff]).unwrap();
        assert_eq!(draft_attachment(&page).unwrap(), "tasks.MD\n\nReview notes");
        assert!(draft_attachment(&pdf).unwrap().contains("contents not included"));
        std::fs::write(&page, vec![0; 32769]).unwrap();
        assert!(draft_attachment(&page).is_err());
    }

    #[test]
    fn library_filters_are_independent_for_each_bot() {
        let mut panel = Panel::default();
        panel.open_library(0);
        panel.views.get_mut(&0).unwrap().query = "budget".into();
        panel.open_library(1);
        assert!(panel.views[&1].query.is_empty());
        assert_eq!(panel.views[&0].query, "budget");
    }
}
