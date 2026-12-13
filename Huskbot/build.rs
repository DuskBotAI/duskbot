use std::{env, path::PathBuf, process::Command};

fn main() {
    println!("cargo:rerun-if-changed=assets/huskbot.ico");
    println!("cargo:rerun-if-changed=assets/huskbot.rc");
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    let resource = if env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc") {
        let resource = out.join("huskbot.res");
        let status = Command::new("rc.exe").args(["/nologo", "/fo"]).arg(&resource)
            .arg("assets/huskbot.rc").status().expect("Start rc.exe from the Windows SDK developer shell");
        assert!(status.success(), "Compile Huskbot window icon");
        resource
    } else {
        let resource = out.join("huskbot.o");
        let windres = if cfg!(windows) { "windres" } else { "x86_64-w64-mingw32-windres" };
        let status = Command::new(windres).arg("assets/huskbot.rc").arg("-o").arg(&resource)
            .status().expect("Install MinGW windres to embed the app icon");
        assert!(status.success(), "Compile Huskbot window icon");
        resource
    };
    println!("cargo:rustc-link-arg-bins={}", resource.display());
}
