//! Drives real windows on Windows: one this test makes in a second process, a console and Notepad.
//! It takes over the mouse and keyboard, so it runs only when asked:
//! `cargo test -p silas-desktop --test windows -- --ignored --nocapture the_windows_desktop_works`.
#![cfg(windows)]

use std::os::windows::process::CommandExt;
use std::process::{Child, Command};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use anyhow::Result;
use async_trait::async_trait;
use serde_json::{json, Value};
use silas_desktop::control::TAKEN_BACK;
use silas_desktop::{policy, this_computer, AppSession, Control, Grants, Notice};
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Input::KeyboardAndMouse::{SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VK_ESCAPE};
use windows::Win32::UI::WindowsAndMessaging::*;

const TITLE: &str = "Silas trial window";
const SHOW_PASSWORD: &str = "SILAS_TRIAL_PASSWORD";
const SECRET: &str = "hunter2-never-seen";
const CREATE_NEW_CONSOLE: u32 = 0x10;
const TEXT: i32 = 101;
const COPY: i32 = 102;
const COPIED: i32 = 103;

unsafe extern "system" fn procedure(hwnd: HWND, message: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    unsafe {
        match message {
            WM_COMMAND if wparam.0 as i32 & 0xFFFF == COPY => {
                let mut text = [0_u16; 256];
                GetDlgItemTextW(hwnd, TEXT, &mut text);
                let _ = SetDlgItemTextW(hwnd, COPIED, PCWSTR(text.as_ptr()));
                LRESULT(0)
            }
            WM_DESTROY => {
                PostQuitMessage(0);
                LRESULT(0)
            }
            _ => DefWindowProcW(hwnd, message, wparam, lparam),
        }
    }
}

/// The other program: a field, a button that copies it to a label, and with [`SHOW_PASSWORD`] a password field.
#[test]
#[ignore = "opens the window that the trial uses"]
fn other_program() {
    unsafe {
        let module = GetModuleHandleW(None).unwrap();
        let class = WNDCLASSW { lpfnWndProc: Some(procedure), hInstance: module.into(), lpszClassName: w!("SilasTrial"), ..Default::default() };
        assert_ne!(RegisterClassW(&class), 0);
        let window = CreateWindowExW(WINDOW_EX_STYLE(0), w!("SilasTrial"), w!("Silas trial window"), WS_OVERLAPPEDWINDOW | WS_VISIBLE, 120, 120, 520, 320, None, None, Some(module.into()), None).unwrap();
        let add = |class: PCWSTR, text: PCWSTR, style: i32, y: i32, id: i32| {
            let style = WINDOW_STYLE(style as u32) | WS_CHILD | WS_VISIBLE | WS_TABSTOP;
            CreateWindowExW(WINDOW_EX_STYLE(0), class, text, style, 20, y, 300, 28, Some(window), Some(HMENU(id as isize as *mut _)), Some(module.into()), None).unwrap()
        };
        add(w!("EDIT"), w!("before"), WS_BORDER.0 as i32 | ES_AUTOHSCROLL, 20, TEXT);
        add(w!("BUTTON"), w!("Copy it"), BS_PUSHBUTTON, 60, COPY);
        add(w!("STATIC"), w!("nothing copied"), 0, 100, COPIED);
        if std::env::var_os(SHOW_PASSWORD).is_some() {
            let secret: Vec<u16> = SECRET.encode_utf16().chain([0]).collect();
            add(w!("EDIT"), PCWSTR(secret.as_ptr()), WS_BORDER.0 as i32 | ES_PASSWORD, 140, 104);
        }
        let _ = SetForegroundWindow(window);
        let mut message = MSG::default();
        while GetMessageW(&mut message, None, 0, 0).0 > 0 {
            // Moves the focus on Tab.
            if !IsDialogMessageW(window, &message).as_bool() {
                let _ = TranslateMessage(&message);
                DispatchMessageW(&message);
            }
        }
    }
}

struct Program(Child);

impl Drop for Program {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn other(password: bool) -> Program {
    let mut command = Command::new(std::env::current_exe().unwrap());
    command.args(["--ignored", "--exact", "other_program"]);
    if password {
        command.env(SHOW_PASSWORD, "1");
    }
    Program(command.spawn().unwrap())
}

#[derive(Default)]
struct Allowed(Mutex<Vec<(String, String)>>);

impl Grants for Allowed {
    fn allowed(&self, exe: &str) -> bool {
        self.list().iter().any(|(_, known)| policy::same_program(known, exe))
    }
    fn allow(&self, name: &str, exe: &str) -> Result<()> {
        println!("allowed {name}: {exe}");
        self.0.lock().unwrap().push((name.into(), exe.into()));
        Ok(())
    }
    fn list(&self) -> Vec<(String, String)> {
        self.0.lock().unwrap().clone()
    }
}

struct NoBanner;

#[async_trait]
impl Notice for NoBanner {
    async fn show(&self, _: &str, _: &str) -> Result<()> {
        Ok(())
    }
    fn hide(&self) {}
    fn covers(&self, _: i32, _: i32) -> bool {
        false
    }
}

struct Trial {
    control: Arc<Control>,
    grants: Arc<Allowed>,
    session: AppSession,
}

impl Trial {
    fn new() -> Self {
        let (control, grants) = (Arc::<Control>::default(), Arc::<Allowed>::default());
        let session = AppSession::new(this_computer().unwrap(), &control, grants.clone(), Arc::new(NoBanner), "Tally");
        Self { control, grants, session }
    }

    async fn call(&self, name: &str, arguments: Value) -> Result<String> {
        let result = self.session.call("call", name, &arguments).await.map(|output| output.text);
        println!("> {name} {arguments}\n{}\n", result.as_ref().map_or_else(|error| format!("FAILED {error:#}"), Clone::clone));
        result
    }

    async fn window(&self, words: &str) -> String {
        let since = Instant::now();
        loop {
            let list = self.call("app_list_windows", json!({})).await.unwrap();
            if let Some(line) = list.lines().find(|line| line.starts_with('w') && line.contains(words)) {
                return line.split(' ').next().unwrap().to_owned();
            }
            assert!(since.elapsed() < Duration::from_secs(20), "no window of {words}");
            tokio::time::sleep(Duration::from_millis(500)).await;
        }
    }

    async fn approve(&self, window: &str) -> String {
        let read = json!({"window": window});
        assert!(self.session.always_asks("call", "app_read", &read), "a new app asks");
        self.call("app_read", read).await.unwrap()
    }
}

/// The number of the first line that contains all the words.
fn number(outline: &str, words: &[&str]) -> String {
    let line = outline.lines().find(|line| line.contains("[e") && words.iter().all(|word| line.contains(word)));
    let line = line.unwrap_or_else(|| panic!("no {words:?} in {outline}"));
    line.split(['[', ']']).nth(1).unwrap().to_owned()
}

fn person_presses_escape() {
    let key = |flags| INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: VK_ESCAPE, dwFlags: flags, ..Default::default() } } };
    let inputs = [key(Default::default()), key(KEYEVENTF_KEYUP)];
    assert_eq!(unsafe { SendInput(&inputs, size_of::<INPUT>() as i32) }, 2);
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "takes over the mouse and keyboard"]
async fn the_windows_desktop_works() {
    let own_name = policy::program(&std::env::current_exe().unwrap().to_string_lossy());
    let trial = Trial::new();
    let program = other(false);
    let window = trial.window(&own_name).await;
    let list = trial.call("app_list_windows", json!({})).await.unwrap();
    assert!(!list.contains(TITLE), "the title of an app that is not allowed is private");
    let outline = trial.approve(&window).await;
    assert!(trial.call("app_list_windows", json!({})).await.unwrap().contains(TITLE));
    assert!(outline.contains("\"before\"") && outline.contains("nothing copied"));

    // Type through the element, press the button through the element, read the result.
    let edit = number(&outline, &["edit"]);
    let outline = trial.call("app_type", json!({"ref": edit, "text": "Invoice 42"})).await.unwrap();
    assert!(outline.contains("\"Invoice 42\""));
    let copy = number(&outline, &["button", "Copy it"]);
    let outline = trial.call("app_click", json!({"ref": copy})).await.unwrap();
    assert!(outline.lines().any(|line| line.contains("text") && line.contains("Invoice 42")), "the button was pressed");
    assert!(trial.call("app_click", json!({"ref": copy})).await.unwrap_err().to_string().contains("older reading"));

    // Real mouse and keyboard, with characters no keyboard layout has.
    let edit = number(&outline, &["edit"]);
    let outline = trial.call("app_click", json!({"ref": edit, "double": true})).await.unwrap();
    let outline = trial.call("app_press", json!({"window": window, "keys": "Ctrl+A"})).await.unwrap_or(outline);
    let edit = number(&outline, &["edit"]);
    let outline = trial.call("app_type", json!({"ref": edit, "text": "Café 7 ✓", "replace": false})).await.unwrap();
    assert!(outline.contains("Café 7 ✓"), "{outline}");

    let picture = trial.session.call("call", "app_screenshot", &json!({"window": window})).await.unwrap().picture.unwrap();
    println!("picture {}x{}, {} bytes", picture.width, picture.height, picture.png.len());
    assert!(picture.width > 200 && picture.height > 100 && picture.png.starts_with(b"\x89PNG"));
    if let Some(folder) = std::env::var_os("SILAS_TRIAL_PICTURES") {
        std::fs::create_dir_all(&folder).unwrap();
        std::fs::write(std::path::Path::new(&folder).join("window.png"), &picture.png).unwrap();
    }

    // The person takes control back.
    assert!(trial.call("app_press", json!({"window": window, "keys": "Home"})).await.is_ok());
    person_presses_escape();
    tokio::time::sleep(Duration::from_millis(500)).await;
    assert_eq!(trial.call("app_press", json!({"window": window, "keys": "End"})).await.unwrap_err().to_string(), TAKEN_BACK);
    trial.control.person_wrote();
    trial.session.message_read();
    assert!(trial.call("app_press", json!({"window": window, "keys": "End"})).await.is_ok());
    drop(program);
    tokio::time::sleep(Duration::from_millis(500)).await;
    assert!(trial.call("app_press", json!({"window": window, "keys": "End"})).await.is_err(), "the window is gone");

    // Password fields.
    let program = other(true);
    let window = trial.window(&own_name).await;
    let outline = trial.call("app_read", json!({"window": window})).await.unwrap();
    let field = outline.lines().find(|line| line.contains("password field")).expect("the password field is named");
    assert!(!outline.contains(SECRET) && !field.contains("[e"));
    assert!(trial.call("app_screenshot", json!({"window": window})).await.unwrap_err().to_string().contains("password"));
    let edit = number(&outline, &["edit"]);
    trial.call("app_type", json!({"ref": edit, "text": "x"})).await.unwrap();
    // From the field over the button into the password field, where typing stops.
    let tabbed = trial.call("app_click", json!({"ref": number(&trial.call("app_read", json!({"window": window})).await.unwrap(), &["edit"]), "double": true})).await;
    assert!(tabbed.is_ok());
    let stopped = trial.call("app_press", json!({"window": window, "keys": "Tab", "times": 6})).await.unwrap_err().to_string();
    assert!(stopped.contains("password"), "{stopped}");
    drop(program);

    // A console is refused, also with a grant.
    let console = Program(Command::new("cmd.exe").arg("/k").arg("echo hello").creation_flags(CREATE_NEW_CONSOLE).spawn().unwrap());
    tokio::time::sleep(Duration::from_secs(3)).await;
    let list = trial.call("app_list_windows", json!({})).await.unwrap();
    assert!(list.contains("not available to you") && list.contains("terminals"), "{list}");
    drop(console);

    // An allowed app that is not open is started. Notepad is a packaged app on some systems, then this is skipped.
    let notepad = format!(r"{}\System32\notepad.exe", std::env::var("SystemRoot").unwrap());
    trial.grants.allow("Notepad", &notepad).unwrap();
    match trial.call("app_open", json!({"app": "notepad"})).await {
        Ok(outline) if outline.contains("[e") => {
            let place = if outline.lines().any(|line| line.contains("document")) { "document" } else { "edit" };
            let outline = trial.call("app_type", json!({"ref": number(&outline, &[place]), "text": "Line one\nLine two", "replace": false})).await.unwrap();
            assert!(outline.contains("Line one") && outline.contains("Line two"), "{outline}");
        }
        other => println!("Notepad was not tried: {other:?}"),
    }
    let _ = Command::new("taskkill.exe").args(["/f", "/im", "notepad.exe"]).status();
}
