fn escape(text: &str) -> String {
    text.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;").replace('\'', "&#39;")
}

pub struct Outcome<'a> {
    pub connected: bool,
    pub title: &'a str,
    pub lines: &'a [String],
}

/// A complete HTML page with an "Open Silas" button that asks the app, through `/open` on the
/// same loopback address, to bring its window to the front.
pub fn render(outcome: &Outcome) -> String {
    let (mark, tint) = if outcome.connected { ("&#10003;", "#3ddc84") } else { ("!", "#ffb454") };
    let lines: String = outcome.lines.iter().map(|line| format!("<p>{}</p>", escape(line))).collect();
    format!(
        r#"<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Silas</title>
<style>
  :root {{ color-scheme: dark; }}
  body {{ margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f1115; color: #e8eaed; font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }}
  main {{ width: min(440px, calc(100vw - 40px)); padding: 32px; border-radius: 20px; background: #171a21; border: 1px solid #262b35; text-align: center; }}
  .mark {{ width: 56px; height: 56px; margin: 0 auto 16px; border-radius: 50%; display: grid; place-items: center; font-size: 28px; font-weight: 700; color: #0f1115; background: {tint}; }}
  h1 {{ margin: 0 0 10px; font-size: 22px; }}
  p {{ margin: 0 0 10px; color: #b6bcc6; }}
  button {{ margin-top: 14px; height: 42px; padding: 0 22px; border: 0; border-radius: 12px; background: #3ddc84; color: #0f1115; font: inherit; font-weight: 650; cursor: pointer; }}
  #note {{ margin-top: 14px; font-size: 13px; color: #8a919c; }}
</style>
</head>
<body>
<main>
  <div class="mark">{mark}</div>
  <h1>{title}</h1>
  {lines}
  <button id="open" type="button">Open Silas</button>
  <p id="note">You can close this tab.</p>
</main>
<script>
  document.getElementById("open").addEventListener("click", async () => {{
    const note = document.getElementById("note");
    try {{
      await fetch("/open", {{ method: "POST" }});
      note.textContent = "Silas is in front now. You can close this tab.";
    }} catch {{
      note.textContent = "Silas is open in its own window, on the taskbar. You can close this tab.";
    }}
  }});
</script>
</body>
</html>
"#,
        title = escape(outcome.title),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_page_says_what_happened_and_escapes_it() {
        let lines = ["Signed in as <me@gmail.com>.".to_owned()];
        let page = render(&Outcome { connected: true, title: "Google is connected to Silas", lines: &lines });
        assert!(page.contains("<h1>Google is connected to Silas</h1>"));
        assert!(page.contains("Signed in as &lt;me@gmail.com&gt;."));
        assert!(page.contains("Open Silas") && page.contains("fetch(\"/open\""));
    }
}
