use std::{env, path::PathBuf, process::Command};

fn main() {
    println!("cargo:rerun-if-changed=assets/huskbot.ico");
    println!("cargo:rerun-if-changed=assets/huskbot.rc");
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows")
        || env::var("CARGO_CFG_TARGET_ENV").as_deref() != Ok("msvc") {
        return;
    }
    let resource = PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("huskbot.res");
    let status = Command::new("rc.exe").args(["/nologo", "/fo"]).arg(&resource)
        .arg("assets/huskbot.rc").status().expect("Start rc.exe from the Windows SDK developer shell");
    assert!(status.success(), "Compile Huskbot window icon");
    println!("cargo:rustc-link-arg-bins={}", resource.display());
}
