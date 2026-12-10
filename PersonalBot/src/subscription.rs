//! Use the official clients on the user's computer. They retain ownership of login and tokens.
use std::{
    env, fs,
    io::{Read, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
    process::{Command, ExitStatus},
    thread,
    time::{Duration, Instant},
};

use anyhow::{bail, ensure, Context, Result};
use serde_json::Value;

use crate::{chat, model::{Message, Provider}, provider::Reply};

const OUTPUT_LIMIT: u64 = 1024 * 1024;

fn candidates(name: &str) -> Vec<PathBuf> {
    let executable = format!("{name}{}", env::consts::EXE_SUFFIX);
    let mut paths: Vec<_> = env::var_os("PATH").into_iter()
        .flat_map(|path| env::split_paths(&path).collect::<Vec<_>>())
        .filter(|p| p.is_absolute())
        .map(|p| p.join(&executable))
        .collect();
    if let Some(home) = env::var_os("USERPROFILE") {
        paths.push(PathBuf::from(home).join(".local/bin").join(&executable));
    }
    if cfg!(windows) && name == "codex" {
        if let Some(roaming) = env::var_os("APPDATA") {
            let base = PathBuf::from(roaming).join("npm/node_modules/@openai/codex");
            let (package, target) = if cfg!(target_arch = "aarch64") {
                ("arm64", "aarch64")
            } else { ("x64", "x86_64") };
            for vendor in [
                base.join(format!("node_modules/@openai/codex-win32-{package}/vendor")),
                base.join("vendor"),
            ] {
                let root = vendor.join(format!("{target}-pc-windows-msvc"));
                paths.push(root.join("bin/codex.exe"));
                paths.push(root.join("codex/codex.exe"));
            }
        }
    }
    paths
}

fn client(provider: Provider) -> Result<Command> {
    let name = match provider {
        Provider::ChatGptPlan => "codex",
        Provider::ClaudePlan => "claude",
        _ => bail!("Select a subscription provider."),
    };
    let path = candidates(name).into_iter().find(|p| p.is_file())
        .with_context(|| format!("Install the official {name} CLI, then reopen Personal Bot."))?;
    let mut command = Command::new(path);
    // Subscription runs must never inherit credentials for usage-based billing or custom gateways.
    for key in ["OPENAI_API_KEY", "CODEX_API_KEY", "OPENAI_BASE_URL", "CODEX_ACCESS_TOKEN",
        "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "CLAUDE_CODE_OAUTH_TOKEN",
        "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY"] {
        command.env_remove(key);
    }
    Ok(command)
}

pub fn sign_in(provider: Provider) -> Result<()> {
    let mut command = client(provider)?;
    match provider {
        Provider::ChatGptPlan => { command.arg("login"); }
        Provider::ClaudePlan => { command.args(["auth", "login"]); }
        _ => bail!("Select a subscription provider."),
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x00000010); // CREATE_NEW_CONSOLE for interactive login
    }
    let mut child = command.current_dir(env::temp_dir()).spawn().context("Could not open sign-in.")?;
    thread::spawn(move || { let _ = child.wait(); });
    Ok(())
}

// File-backed stdio keeps prompt text off the command line and avoids pipe deadlocks on Windows.
fn run(
    mut command: Command, dir: &Path, input: &[u8], timeout: Duration,
    mut on_output: impl FnMut(&[u8]) -> Result<()>,
) -> Result<(ExitStatus, String, String)> {
    let mut stdin = tempfile::tempfile_in(dir)?;
    stdin.write_all(input)?;
    stdin.seek(SeekFrom::Start(0))?;
    let stdout_file = tempfile::NamedTempFile::new_in(dir)?;
    let mut stdout = stdout_file.reopen()?;
    let mut stderr = tempfile::tempfile_in(dir)?;
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }
    let mut child = command.current_dir(dir)
        .stdin(stdin).stdout(stdout_file.reopen()?).stderr(stderr.try_clone()?)
        .spawn().context("Could not start the provider CLI.")?;
    let start = Instant::now();
    let mut buffer = [0_u8; 8192];
    let mut total = 0_u64;
    let result = (|| -> Result<ExitStatus> {
        loop {
            ensure!(start.elapsed() <= timeout, "The provider timed out. Retry the message.");
            ensure!(stderr.metadata()?.len() <= OUTPUT_LIMIT, "The provider diagnostic was too large.");
            // Check exit first; when it has exited all writes are available to this reader.
            let status = child.try_wait()?;
            loop {
                let count = stdout.read(&mut buffer)?;
                if count == 0 { break; }
                total += count as u64;
                ensure!(total <= OUTPUT_LIMIT, "The provider reply was too large.");
                on_output(&buffer[..count])?;
            }
            if let Some(status) = status { return Ok(status); }
            thread::sleep(Duration::from_millis(40));
        }
    })();
    if result.is_err() {
        let _ = child.kill();
        let _ = child.wait();
    }
    let status = result?;
    fn text(file: &mut fs::File) -> Result<String> {
        ensure!(file.metadata()?.len() <= OUTPUT_LIMIT, "The provider reply was too large.");
        file.seek(SeekFrom::Start(0))?;
        let mut bytes = Vec::new();
        file.read_to_end(&mut bytes)?;
        Ok(String::from_utf8_lossy(&bytes).into_owned())
    }
    Ok((status, text(&mut stdout)?, text(&mut stderr)?))
}

fn is_plan_login(provider: Provider, stdout: &str, stderr: &str) -> bool {
    match provider {
        Provider::ChatGptPlan => stdout.lines().chain(stderr.lines())
            .any(|line| line.trim().eq_ignore_ascii_case("Logged in using ChatGPT")),
        Provider::ClaudePlan => serde_json::from_str::<Value>(stdout).is_ok_and(|status|
            status["loggedIn"] == true && status["authMethod"] == "claude.ai"),
        _ => false,
    }
}

pub fn check_login(provider: Provider) -> Result<()> {
    let mut cmd = client(provider)?;
    if provider == Provider::ChatGptPlan {
        cmd.args(["login", "status"]);
    } else {
        cmd.args(["auth", "status"]);
    }
    let dir = tempfile::tempdir()?;
    let (status, out, err) = run(cmd, dir.path(), &[], Duration::from_secs(15), |_| Ok(()))?;
    ensure!(status.success() && is_plan_login(provider, &out, &err),
        "Sign in with your {} account in Providers, then retry.", provider.label());
    Ok(())
}

pub fn prepare(instructions: &str, history: &[Message]) -> Result<Vec<chat::Turn>> {
    chat::prompt(instructions, history)
}

#[derive(Default)]
struct ClaudeStream {
    pending: Vec<u8>,
    result: Option<String>,
}

impl ClaudeStream {
    fn read(&mut self, bytes: &[u8], on_delta: &mut impl FnMut(&str)) -> Result<()> {
        // CLI chunks can split a UTF-8 character or hold several complete JSON lines.
        for segment in bytes.split_inclusive(|byte| *byte == b'\n') {
            self.pending.extend_from_slice(segment);
            if segment.last() == Some(&b'\n') {
                self.parse_line(on_delta)?;
            }
        }
        Ok(())
    }

    fn parse_line(&mut self, on_delta: &mut impl FnMut(&str)) -> Result<()> {
        let line = std::mem::take(&mut self.pending);
        if line.iter().all(u8::is_ascii_whitespace) { return Ok(()); }
        let message: Value = serde_json::from_slice(&line).context("Claude returned an unreadable stream event.")?;
        match message["type"].as_str() {
            Some("stream_event") if self.result.is_none() && message["parent_tool_use_id"].is_null() => {
                let event = &message["event"];
                if event["type"] == "content_block_delta" && event["delta"]["type"] == "text_delta" {
                    let text = event["delta"]["text"].as_str().context("Missing Claude text delta.")?;
                    if !text.is_empty() { on_delta(text); }
                }
            }
            Some("result") => {
                ensure!(self.result.is_none(), "Claude returned duplicate completion events.");
                ensure!(message["subtype"] == "success" && message["is_error"] == false,
                    "Claude could not complete the reply. Check your plan usage and retry.");
                self.result = Some(message["result"].as_str().context("Missing Claude reply.")?.to_owned());
            }
            _ => {}
        }
        Ok(())
    }

    fn finish(mut self, on_delta: &mut impl FnMut(&str)) -> Result<String> {
        self.parse_line(on_delta)?;
        self.result.context("Claude disconnected before completing the reply.")
    }
}

pub fn reply(
    provider: Provider, model: &str, turns: Vec<chat::Turn>, mut on_delta: impl FnMut(&str),
) -> Result<Reply> {
    let prompt = format!("Reply to the last user message in this conversation. Return the reply in Markdown. Do not use tools.\n{}", serde_json::to_string(&turns)?);
    check_login(provider)?;
    let dir = tempfile::tempdir()?;
    let mut cmd = client(provider)?;
    if provider == Provider::ChatGptPlan {
        cmd.args(["exec", "--ephemeral", "--ignore-user-config", "--skip-git-repo-check", "--sandbox", "read-only",
            "-c", "approval_policy=\"never\"", "-c", "forced_login_method=\"chatgpt\"", "-c", "web_search=\"disabled\"",
            "--disable", "shell_tool", "--disable", "unified_exec", "--disable", "apps",
            "--disable", "plugins", "--disable", "multi_agent", "--disable", "multi_agent_v2",
            "--disable", "hooks", "--disable", "memories", "--disable", "computer_use",
            "--disable", "browser_use", "--disable", "browser_use_external",
            "--disable", "view_image", "--disable", "image_generation", "--color", "never"]);
    } else {
        cmd.args(["-p", "--safe-mode", "--restricted", "--tools", "", "--strict-mcp-config",
            "--disallowedTools", "mcp__*", "--permission-mode", "dontAsk", "--no-session-persistence",
            "--output-format", "stream-json", "--verbose", "--include-partial-messages"]);
    }
    if !model.trim().is_empty() { cmd.arg("--model").arg(model.trim()); }
    if provider == Provider::ChatGptPlan { cmd.arg("-"); }
    let mut stream = ClaudeStream::default();
    let (status, stdout, stderr) = run(cmd, dir.path(), prompt.as_bytes(), Duration::from_secs(150), |bytes| {
        if provider == Provider::ClaudePlan { stream.read(bytes, &mut on_delta)?; }
        Ok(())
    })?;
    if !status.success() {
        let diagnostics = format!("{stdout}\n{stderr}").to_lowercase();
        if ["rate limit", "usage limit", "quota exceeded", "insufficient_quota"].iter().any(|term| diagnostics.contains(term)) {
            bail!("{} reported a usage limit. Check usage in the official client and retry.", provider.label());
        }
        if diagnostics.contains("unexpected argument") || diagnostics.contains("unknown option") {
            bail!("Update the official CLI to use subscription chat.");
        }
        if diagnostics.contains("access is denied") || diagnostics.contains("permission denied") {
            bail!("The provider CLI could not access its local configuration. Open its official client as your Windows user and retry.");
        }
        bail!("{} could not complete this reply. Check the connection, model and sign-in in the official client.", provider.label());
    }
    let text = if provider == Provider::ClaudePlan {
        stream.finish(&mut on_delta)?.trim().to_owned()
    } else { stdout.trim().to_owned() };
    ensure!(!text.is_empty(), "The provider returned an empty reply.");
    Ok(Reply { text, actions: Vec::new() })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "requires a local ChatGPT plan sign-in and a live network connection"]
    fn live_chatgpt_plan_reply() {
        let history = [Message { role: "user".into(), text: "Reply with only READY.".into(), ..Default::default() }];
        let result = reply(Provider::ChatGptPlan, "", prepare("", &history).unwrap(), |_| {}).unwrap();
        assert!(result.text.trim().contains("READY"));
        assert!(result.actions.is_empty());
    }

    #[test]
    fn subprocess_output_reaches_the_callback_and_final_reader() {
        let mut process = Command::new(std::env::current_exe().unwrap());
        process.arg("--list");
        let directory = tempfile::tempdir().unwrap();
        let mut received = Vec::new();
        let (status, stdout, _) = run(process, directory.path(), b"", Duration::from_secs(15), |bytes| {
            received.extend_from_slice(bytes);
            Ok(())
        }).unwrap();
        assert!(status.success());
        assert!(stdout.contains("requires_subscription_login_before_sending"));
        assert_eq!(stdout.as_bytes(), received);
    }

    #[test]
    fn claude_forwards_only_visible_increments_and_requires_a_successful_result() {
        let events = [
            r#"{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"text_delta","text":"café"}}}"#,
            r#"{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"thinking_delta","thinking":"private"}}}"#,
            r#"{"type":"assistant","message":{"content":[{"type":"text","text":"café"}]}}"#,
            r#"{"type":"result","subtype":"success","is_error":false,"result":"café"}"#,
        ].join("\r\n");
        let mut stream = ClaudeStream::default();
        let mut visible = String::new();
        for byte in events.as_bytes() {
            stream.read(&[*byte], &mut |text| visible.push_str(text)).unwrap();
        }
        assert_eq!(stream.finish(&mut |_| {}).unwrap(), "café");
        assert_eq!(visible, "café");
        assert!(ClaudeStream::default().finish(&mut |_| {}).is_err());
        assert!(ClaudeStream::default().read(b"{\"type\":\"result\",\"is_error\":true}\n", &mut |_| {}).is_err());
    }

    #[test]
    fn requires_subscription_login_before_sending() {
        assert!(is_plan_login(Provider::ChatGptPlan, "", "Warning\nLogged in using ChatGPT\n"));
        assert!(!is_plan_login(Provider::ChatGptPlan, "Logged in using an API key", ""));
        assert!(is_plan_login(Provider::ClaudePlan, r#"{"authMethod":"claude.ai","loggedIn":true}"#, ""));
        assert!(!is_plan_login(Provider::ClaudePlan, r#"{"authMethod":"api_key","loggedIn":true}"#, ""));
    }
}
