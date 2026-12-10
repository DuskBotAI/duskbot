#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

mod chat;
mod import;
mod model;
mod provider;
mod storage;
mod subscription;
mod ui;
#[cfg(windows)]
mod windows_api;

use std::env;
use std::ffi::{OsStr, OsString};
use std::path::{Path, PathBuf};

use anyhow::{bail, Context, Result};

fn main() {
    let arguments: Vec<_> = env::args_os().skip(1).collect();
    #[cfg(all(windows, not(debug_assertions)))]
    let desktop_launch = arguments.is_empty() || arguments.first().is_some_and(|arg| arg == "open");
    #[cfg(all(windows, not(debug_assertions)))]
    if !desktop_launch {
        use windows_sys::Win32::System::Console::{AttachConsole, ATTACH_PARENT_PROCESS};
        unsafe { AttachConsole(ATTACH_PARENT_PROCESS); }
    }
    if let Err(error) = run(arguments) {
        eprintln!("{error:#}");
        #[cfg(all(windows, not(debug_assertions)))]
        if desktop_launch {
            use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};
            let title: Vec<u16> = "Personal Bot".encode_utf16().chain([0]).collect();
            let body: Vec<u16> = format!("{error:#}").encode_utf16().chain([0]).collect();
            unsafe { MessageBoxW(std::ptr::null_mut(), body.as_ptr(), title.as_ptr(), MB_OK | MB_ICONERROR); }
        }
        std::process::exit(1);
    }
}

fn run(arguments: Vec<OsString>) -> Result<()> {
    match arguments.as_slice() {
        [] => desktop(default_workspace()?, default_source()?),
        [flag] if flag == OsStr::new("--help") => {
            println!("Personal Bot\n  personal-bot\n  personal-bot open <workspace.json>\n  personal-bot check-import <dusk-folder>\n  personal-bot import <dusk-folder> <new-workspace.json>");
            Ok(())
        }
        [command, path] if command == OsStr::new("open") => {
            let path = PathBuf::from(path);
            show(storage::load(&path)?, path)
        }
        [command, source] if command == OsStr::new("check-import") => {
            let workspace = import::import(Path::new(source))?;
            report(&workspace);
            Ok(())
        }
        [command, source, destination] if command == OsStr::new("import") => {
            let workspace = import::import(Path::new(source))?;
            storage::create(Path::new(destination), &workspace)?;
            report(&workspace);
            println!("Workspace written to {}", Path::new(destination).display());
            Ok(())
        }
        _ => bail!("Run personal-bot --help for usage."),
    }
}

fn default_source() -> Result<PathBuf> {
    env::var_os("USERPROFILE")
        .or_else(|| env::var_os("HOME"))
        .map(|path| PathBuf::from(path).join(".duskbot"))
        .context("Find the Dusk Bot data folder")
}

fn default_workspace() -> Result<PathBuf> {
    let base = env::var_os("LOCALAPPDATA")
        .or_else(|| env::var_os("XDG_DATA_HOME"))
        .map(PathBuf::from)
        .or_else(|| env::var_os("HOME").map(|home| PathBuf::from(home).join(".local/share")))
        .context("Find a local application data folder")?;
    Ok(base.join("PersonalBot").join("workspace.json"))
}

fn desktop(path: PathBuf, source: PathBuf) -> Result<()> {
    let workspace = if path.exists() {
        storage::load(&path)?
    } else {
        let workspace = if source.join("bots.json").is_file() {
            import::import(&source).context("Import the existing Dusk Bot setup")?
        } else {
            model::Workspace {
                bots: vec![model::Bot {
                    id: "personal".to_owned(),
                    name: "Personal Bot".to_owned(),
                    title: "Local assistant".to_owned(),
                    ..model::Bot::default()
                }],
                ..model::Workspace::default()
            }
        };
        storage::create(&path, &workspace)?;
        workspace
    };
    show(workspace, path)
}

fn show(workspace: model::Workspace, path: PathBuf) -> Result<()> {
    let options = eframe::NativeOptions {
        viewport: eframe::egui::ViewportBuilder::default()
            .with_inner_size([1210.0, 790.0])
            .with_min_inner_size([820.0, 570.0]),
        ..eframe::NativeOptions::default()
    };
    eframe::run_native(
        "Personal Bot",
        options,
        Box::new(move |_| Ok(Box::new(ui::App::new(workspace, path)))),
    )
    .map_err(|error| anyhow::anyhow!("Open Personal Bot: {error}"))
}

fn report(workspace: &model::Workspace) {
    let messages: usize = workspace.chats.iter().map(|chat| chat.messages.len()).sum();
    println!(
        "Bots: {} | Chats: {} | Messages: {} | Paused routines: {}",
        workspace.bots.len(),
        workspace.chats.len(),
        messages,
        workspace.routines.len()
    );
}
