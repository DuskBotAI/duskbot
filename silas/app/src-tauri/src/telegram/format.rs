//! Bots write Markdown; Telegram takes a few HTML tags and at most 4096 characters in a message.
use serde_json::Value;

const MOST_CHARS: usize = 3900;
const LONGEST_LINE: usize = 3000;

pub fn escape(text: &str) -> String {
    text.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

/// Writes out characters that are invisible or reorder text, so a step can't look like another one.
fn plain(text: &str) -> String {
    let visible = crate::routines::outside::visible(text);
    if visible == text {
        return visible;
    }
    text.chars().map(|c| if crate::routines::outside::visible(c.encode_utf8(&mut [0; 4])).is_empty() { format!("\\u{{{:x}}}", u32::from(c)) } else { c.to_string() }).collect()
}

fn length(text: &str) -> usize {
    text.encode_utf16().count()
}

fn paired<'a>(rest: &'a str, mark: &str) -> Option<(&'a str, &'a str)> {
    let inside = rest.strip_prefix(mark)?;
    let end = inside.find(mark)?;
    let words = &inside[..end];
    (!words.is_empty() && !words.starts_with(' ') && !words.ends_with(' ')).then(|| (words, &inside[end + mark.len()..]))
}

fn link(rest: &str) -> Option<(&str, &str, &str)> {
    let (label, after) = rest.strip_prefix('[')?.split_once("](")?;
    let (address, after) = after.split_once(')')?;
    let known = ["https://", "http://", "mailto:"].iter().any(|start| address.starts_with(start));
    (known && !label.contains('[') && !address.contains(char::is_whitespace)).then_some((label, address, after))
}

fn inline(text: &str) -> String {
    let mut out = String::new();
    let mut rest = text;
    while let Some(next) = rest.chars().next() {
        if let Some((words, after)) = paired(rest, "`") {
            out += &format!("<code>{}</code>", escape(words));
            rest = after;
        } else if let Some((words, after)) = paired(rest, "**") {
            out += &format!("<b>{}</b>", inline(words));
            rest = after;
        } else if let Some((words, after)) = paired(rest, "~~") {
            out += &format!("<s>{}</s>", inline(words));
            rest = after;
        } else if let Some((words, after)) = paired(rest, "*").filter(|_| !rest.starts_with("**")) {
            out += &format!("<i>{}</i>", inline(words));
            rest = after;
        } else if let Some((label, address, after)) = link(rest) {
            out += &format!("<a href=\"{}\">{}</a>", escape(address), escape(label));
            rest = after;
        } else {
            out += &escape(&rest[..next.len_utf8()]);
            rest = &rest[next.len_utf8()..];
        }
    }
    out
}

struct Line {
    html: String,
    length: usize,
    fixed: bool,
}

/// Cuts a line that is too long for one message, at a space where there is one.
fn pieces(line: &str) -> Vec<&str> {
    let mut found = Vec::new();
    let mut rest = line;
    while let Some((end, _)) = rest.char_indices().nth(LONGEST_LINE / 2) {
        let cut = rest[..end].rfind(' ').filter(|at| *at > 0).unwrap_or(end);
        found.push(&rest[..cut]);
        rest = rest[cut..].trim_start();
    }
    found.push(rest);
    found
}

fn lines(markdown: &str) -> Vec<Line> {
    let mut found = Vec::new();
    let mut fenced = false;
    for line in markdown.lines() {
        let trimmed = line.trim_start();
        if trimmed.starts_with("```") {
            fenced = !fenced;
            continue;
        }
        let table = !fenced && trimmed.starts_with('|');
        if table && trimmed.chars().all(|c| matches!(c, '|' | '-' | ':' | ' ')) {
            continue;
        }
        for piece in pieces(line) {
            let words = piece.trim_start();
            let indent = &piece[..piece.len() - words.len()];
            let heading = words.trim_start_matches('#');
            let html = if fenced || table {
                escape(piece)
            } else if heading.len() < words.len() && heading.starts_with(' ') {
                format!("<b>{}</b>", inline(&heading.trim().replace("**", "")))
            } else if let Some(item) = ["- ", "* ", "+ "].iter().find_map(|mark| words.strip_prefix(mark)) {
                let item = item.strip_prefix("[ ] ").map(|t| format!("☐ {t}")).or_else(|| item.strip_prefix("[x] ").map(|t| format!("☑ {t}"))).unwrap_or_else(|| format!("• {item}"));
                format!("{indent}{}", inline(&item))
            } else {
                format!("{indent}{}", inline(words))
            };
            found.push(Line { length: length(piece) + 1, html, fixed: fenced || table });
        }
    }
    found
}

/// The text as messages in Telegram's HTML, each short enough to send.
pub fn messages(markdown: &str) -> Vec<String> {
    let mut all = Vec::new();
    let (mut html, mut used, mut fixed) = (String::new(), 0, false);
    for line in lines(markdown.trim()) {
        if used + line.length > MOST_CHARS {
            all.push(format!("{html}{}", if fixed { "</pre>" } else { "" }));
            (html, used, fixed) = (String::new(), 0, false);
        }
        if fixed && !line.fixed {
            html += "</pre>";
        }
        if !html.is_empty() {
            html.push('\n');
        }
        if line.fixed && !fixed {
            html += "<pre>";
        }
        html += &line.html;
        used += line.length;
        fixed = line.fixed;
    }
    if fixed {
        html += "</pre>";
    }
    all.push(html);
    all.retain(|part| !part.trim().is_empty());
    all
}

/// Connector tools arrive as `server__tool_name`.
fn readable(tool: &str) -> String {
    tool.replacen("__", ": ", 1).replace(['_', '-'], " ")
}

/// Every detail of a step that waits for approval, or none when it is too long to show whole in one message.
/// Security invariant: a step can be approved only where all of it is shown.
pub fn step(bot: &str, tool: &str, arguments: &Value, app: Option<&str>) -> Option<String> {
    let title = format!("{bot} wants to use {}{}", readable(tool), app.map(|app| format!(" in {app}")).unwrap_or_default());
    let mut used = length(&title);
    let mut html = format!("<b>{}</b>", escape(&plain(&title)));
    for (name, value) in arguments.as_object().into_iter().flatten() {
        let value = plain(&value.as_str().map_or_else(|| value.to_string(), str::to_owned));
        used += length(name) + length(&value) + 4;
        html += &format!("\n\n<b>{}</b>\n{}", escape(&plain(name)), escape(&value));
    }
    (used <= MOST_CHARS).then_some(html)
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn markdown_becomes_the_tags_telegram_knows() {
        let text = "## Plan\n\n**Call *Sam*** & send `a < b`\n- [docs](https://a.b/c?x=1&y=2)\n- [x] done\n  * nested\nsnake_case and 2 * 3 * 4";
        let expected = "<b>Plan</b>\n\n<b>Call *Sam</b>* &amp; send <code>a &lt; b</code>\n• <a href=\"https://a.b/c?x=1&amp;y=2\">docs</a>\n☑ done\n  • nested\nsnake_case and 2 * 3 * 4";
        assert_eq!(messages(text), [expected]);
    }

    #[test]
    fn code_and_tables_keep_their_columns() {
        assert_eq!(messages("Run:\n```sh\nls **x** <y>\n```\nDone"), ["Run:\n<pre>ls **x** &lt;y&gt;</pre>\nDone"]);
        assert_eq!(messages("| A | B |\n|---|:-:|\n| 1 | 2 |"), ["<pre>| A | B |\n| 1 | 2 |</pre>"]);
    }

    #[test]
    fn other_addresses_and_tags_stay_text() {
        assert_eq!(messages("[x](javascript:alert(1)) <b>hi</b>"), ["[x](javascript:alert(1)) &lt;b&gt;hi&lt;/b&gt;"]);
    }

    #[test]
    fn long_replies_are_cut_into_whole_messages() {
        let code = format!("```\n{}```\n{}", "let x = 1;\n".repeat(600), "word ".repeat(1200));
        let parts = messages(&code);
        assert!(parts.len() > 2);
        for part in &parts {
            assert!(length(part) <= 4096, "{}", length(part));
            assert_eq!(part.matches("<pre>").count(), part.matches("</pre>").count());
        }
        assert!(messages("  \n ").is_empty());
        assert!(messages(&"é".repeat(9000)).len() > 2);
    }

    #[test]
    fn a_step_shows_every_detail_or_cannot_be_approved() {
        let shown = step("Echo", "google__gmail_send", &json!({ "to": "sam@example.com", "body": "Hi <Sam>\u{202E}", "cc": null }), None).unwrap();
        assert!(shown.starts_with("<b>Echo wants to use google: gmail send</b>"));
        assert!(shown.contains("sam@example.com") && shown.contains("Hi &lt;Sam&gt;\\u{202e}") && shown.contains("<b>cc</b>\nnull"));
        assert!(step("Echo", "x", &json!({ "body": "a".repeat(5000) }), None).is_none());
    }
}
