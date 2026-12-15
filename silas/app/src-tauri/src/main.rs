#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod approval;
mod commands;
mod dto;
mod host;
mod prompt;
mod state;

use commands::{chats, connectors, knowledge, providers, replies, workspace};

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(state::Shared::default())
        .invoke_handler(tauri::generate_handler![
            workspace::workspace_load,
            workspace::profile_get,
            workspace::profile_create,
            workspace::settings_update,
            workspace::search,
            workspace::import_dusk,
            workspace::migration_preview,
            workspace::migration_apply,
            workspace::migration_undo,
            chats::bot_create,
            chats::bot_update,
            chats::bot_rename,
            chats::chat_create,
            chats::chat_rename,
            chats::chat_set_members,
            chats::chat_delete,
            replies::message_send,
            replies::group_send,
            replies::reply_stop,
            replies::actions_resolve,
            replies::approval_resolve,
            knowledge::memory_list,
            knowledge::memory_save,
            knowledge::memory_delete,
            knowledge::skills_list,
            knowledge::skill_save,
            knowledge::skill_delete,
            replies::attachment_read,
            providers::providers_status,
            providers::key_save,
            providers::key_remove,
            providers::key_verify,
            providers::subscription_check,
            providers::subscription_sign_in,
            providers::models_list,
            connectors::vault_list,
            connectors::vault_save,
            connectors::vault_remove,
            connectors::browser_open,
            connectors::browser_resume,
            connectors::browser_apply,
            connectors::browser_read_jobs,
            connectors::gmail_connect,
            connectors::jobs_scan,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Silas");
}
