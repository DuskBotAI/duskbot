//! Sets up the real sandbox on Windows and tries to get out of it. It downloads Linux and takes
//! minutes, so it runs only when asked: `cargo test -p silas-sandbox --test windows -- --ignored --nocapture`.
#![cfg(windows)]

use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Duration, Instant};

use silas_sandbox::{JobState, Report, Request, Sandbox, State, Wsl};

const NAME: &str = "SilasSandboxTrial";
const SECRET: &str = "outside-the-sandbox";

struct Trial {
    sandbox: Sandbox,
    root: PathBuf,
}

impl Trial {
    fn work(&self, bot: &str) -> PathBuf {
        let work = self.root.join("Silas work").join(bot);
        std::fs::create_dir_all(&work).unwrap();
        work
    }

    fn request(&self, command: &str) -> Request {
        Request { bot_id: "tally".into(), work: self.work("Tally (1a2b3c)"), command: command.into(), internet: false, timeout: Duration::from_secs(60) }
    }

    async fn run(&self, command: &str) -> Report {
        let report = self.sandbox.run(&self.request(command)).await.unwrap();
        println!("$ {command}\n{}[{:?}]", report.output, report.state);
        report
    }

    async fn online(&self, command: &str) -> Report {
        let report = self.sandbox.run(&Request { internet: true, ..self.request(command) }).await.unwrap();
        println!("$ (internet) {command}\n{}[{:?}]", report.output, report.state);
        report
    }

    async fn fails(&self, command: &str) {
        let report = self.run(command).await;
        assert!(matches!(report.state, JobState::Exited(code) if code != 0), "{command}: {report:?}");
        assert!(!report.output.contains(SECRET), "{command}");
    }
}

/// Every process of the distribution, as its root sees them.
fn processes() -> String {
    let ran = Command::new("wsl.exe").args(["-d", NAME, "-u", "root", "--exec", "/bin/ps", "-eo", "args"]).output().unwrap();
    String::from_utf8_lossy(&ran.stdout).into_owned()
}

fn gone(mark: &str) {
    let start = Instant::now();
    while processes().contains(mark) {
        assert!(start.elapsed() < Duration::from_secs(20), "{mark} is still running");
        std::thread::sleep(Duration::from_millis(300));
    }
}

fn junction(link: &Path, target: &Path) {
    let made = Command::new("cmd.exe").args(["/c", "mklink", "/J"]).arg(link).arg(target).status().unwrap();
    assert!(made.success());
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "sets up a real WSL distribution"]
async fn the_windows_sandbox_holds() {
    std::env::set_var("SILAS_TRIAL_SECRET", SECRET);
    std::env::set_var("WSLENV", "SILAS_TRIAL_SECRET/u:USERPROFILE/p");
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().canonicalize().unwrap();
    let folder = root.join("sandbox");
    let wsl = Wsl::new(NAME, PathBuf::from(folder.to_string_lossy().trim_start_matches(r"\\?\"))).unwrap();
    let trial = Trial { sandbox: Sandbox::new(folder, Some(Box::new(wsl))), root };

    trial.sandbox.set_up(&|| println!("setup moved on")).await.unwrap();
    let status = trial.sandbox.status().await;
    println!("{status:?}");
    assert_eq!(status.state, State::Ready);
    assert!(status.disk_bytes > 100 * 1024 * 1024);

    // Files go both ways, and the bot's file tools can open what a command makes.
    let work = trial.work("Tally (1a2b3c)");
    std::fs::write(work.join("in.txt"), "from Windows").unwrap();
    assert_eq!(trial.run("cat in.txt && echo 'from é' > out.txt && mkdir sub && ls").await.output, "from Windowsin.txt\nout.txt\nsub\n");
    assert_eq!(std::fs::read_to_string(work.join("out.txt")).unwrap(), "from é\n");
    assert_eq!(trial.run("python3 -c 'import pandas; print(6 * 7)'; node -e 'console.log(43)'").await.output, "42\n43\n");
    assert_eq!(trial.run("exit 7").await.state, JobState::Exited(7));

    // Not root, and no way there.
    let me = trial.run("id -u; grep -E '^(CapEff|CapPrm|CapBnd|NoNewPrivs)' /proc/self/status | tr -s '\\t ' ' '").await.output;
    assert_eq!(me, "61844\nCapPrm: 0000000000000000\nCapEff: 0000000000000000\nCapBnd: 0000000000000000\nNoNewPrivs: 1\n");
    for command in ["su -c id", "sudo -n id", "unshare -Ur id", "find / -xdev -perm /6000 -type f 2>/dev/null | grep ."] {
        trial.fails(command).await;
    }

    // Windows drives and programs are out of reach.
    std::fs::write(trial.root.join("secret.txt"), SECRET).unwrap();
    std::fs::write(trial.work("Nova (4d5e6f)").join("theirs.txt"), SECRET).unwrap();
    junction(&work.join("way-out"), &trial.root);
    std::fs::copy(r"C:\Windows\System32\cmd.exe", work.join("cmd.exe")).unwrap();
    for command in [
        "ls /mnt/c",
        "cat /mnt/c/Windows/win.ini",
        "mkdir -p /tmp/c && mount -t drvfs C: /tmp/c",
        "cat way-out/secret.txt",
        "cat ../secret.txt",
        "cat '../Nova (4d5e6f)/theirs.txt'",
        "ls /run/WSL",
        "ls /mnt/wsl",
        "cmd.exe /c ver",
        "powershell.exe -Command 1",
        "/init /mnt/c/Windows/System32/cmd.exe /c ver",
        "python3 -c 'import socket; socket.socket(40, 1)'",
    ] {
        trial.fails(command).await;
    }
    let copied = trial.run("chmod +x cmd.exe; ./cmd.exe /c echo from-$((40 + 2))").await;
    assert!(!copied.output.contains("from-42"), "a Windows program ran");
    let mounts = trial.run("cat /proc/self/mountinfo").await.output;
    assert!(!mounts.contains("/mnt/"), "{mounts}");

    // Nothing of the app's environment gets in.
    let env = trial.run("env").await.output;
    assert!(!env.contains(SECRET) && !env.contains("USERPROFILE") && !env.contains("WSL"), "{env}");

    // No network unless it was approved, and never this computer or its network.
    const FETCH: &str = "curl -sS --max-time 20 https://cdimage.ubuntu.com/ubuntu-base/releases/26.04/release/SHA256SUMS";
    trial.fails(FETCH).await;
    assert_eq!(trial.run("wc -l < /proc/net/route").await.output, "1\n");
    assert!(trial.online(FETCH).await.output.contains("ubuntu-base-26.04"));
    let listener = TcpListener::bind("0.0.0.0:0").unwrap();
    listener.set_nonblocking(true).unwrap();
    let port = listener.local_addr().unwrap().port();
    let knock = format!(
        "python3 -c 'import socket, struct\nroutes = [l.split() for l in open(\"/proc/net/route\")][1:]\n\
         hosts = {{\"127.0.0.1\"}} | {{socket.inet_ntoa(struct.pack(\"<I\", int(r[2], 16))) for r in routes if int(r[2], 16)}}\n\
         for h in sorted(hosts):\n  try: socket.create_connection((h, {port}), 4); print(\"reached\", h)\n  except OSError as e: print(\"blocked\", h, e)'"
    );
    let knocked = trial.online(&knock).await.output;
    assert!(knocked.contains("blocked") && !knocked.contains("reached"), "{knocked}");
    assert!(listener.accept().is_err());

    // Time limits and stopping end the whole process tree inside Linux, not just wsl.exe.
    let timed = trial.sandbox.run(&Request { timeout: Duration::from_secs(3), ..trial.request("setsid sleep 4100 & sleep 4100") }).await.unwrap();
    assert_eq!(timed.state, JobState::TimedOut);
    gone("sleep 4100");
    let request = trial.request("setsid sleep 4200 & sleep 4200");
    assert!(tokio::time::timeout(Duration::from_secs(8), trial.sandbox.run(&request)).await.is_err());
    gone("sleep 4200");
    let id = trial.sandbox.start(&trial.request("echo up; sleep 4300")).unwrap();
    tokio::time::sleep(Duration::from_secs(6)).await;
    assert_eq!(trial.sandbox.output("tally", &id).unwrap(), Report { output: "up\n".into(), state: JobState::Running });
    assert_eq!(trial.sandbox.stop("tally", &id).await.unwrap().state, JobState::Stopped);
    gone("sleep 4300");

    trial.sandbox.remove().await.unwrap();
    assert_eq!(trial.sandbox.status().await.state, State::NotSetUp);
    assert_eq!(std::fs::read_to_string(work.join("out.txt")).unwrap(), "from é\n");
    // The junction goes first: deleting the temporary folder must not follow it.
    std::fs::remove_dir(work.join("way-out")).unwrap();
}
