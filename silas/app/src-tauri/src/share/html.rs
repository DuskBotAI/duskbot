//! A page as one HTML file without scripts, for people who don't have Silas.
use std::fmt::Write as _;

use chrono::{Local, TimeZone};
use pulldown_cmark::{html::push_html, CowStr, Event, LinkType, Options, Parser, Tag, TagEnd};
use silas_core::pages::{Block, ChartKind, Page, Series};

const STYLE: &str = include_str!("page.css");
const MOST_LABELS: usize = 6;

fn escape(text: &str) -> String {
    text.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;").replace('\'', "&#39;")
}

fn is_web(address: &str) -> bool {
    let address = address.to_ascii_lowercase();
    ["https://", "http://", "mailto:"].iter().any(|start| address.starts_with(start))
}

/// Security invariant: HTML in a page's text is shown as text, links open only web and mail addresses, and pictures,
/// which would tell another site who reads the page, become their description.
fn events(source: &str) -> impl Iterator<Item = Event<'_>> {
    let mut open = Vec::new();
    Parser::new_ext(source, Options::ENABLE_TABLES | Options::ENABLE_STRIKETHROUGH | Options::ENABLE_TASKLISTS).filter_map(move |event| {
        Some(match event {
            Event::Html(html) | Event::InlineHtml(html) => Event::Text(html),
            Event::SoftBreak => Event::HardBreak,
            Event::Start(Tag::Image { .. }) | Event::End(TagEnd::Image) => return None,
            Event::Start(Tag::Link { link_type, dest_url, .. }) => {
                let address = if link_type == LinkType::Email { format!("mailto:{dest_url}").into() } else { dest_url };
                open.push(is_web(&address));
                if !is_web(&address) {
                    return None;
                }
                Event::InlineHtml(link(&address))
            }
            Event::End(TagEnd::Link) => {
                if !open.pop().unwrap_or(false) {
                    return None;
                }
                Event::InlineHtml("</a>".into())
            }
            other => other,
        })
    })
}

fn link(address: &str) -> CowStr<'static> {
    format!("<a href=\"{}\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">", escape(address)).into()
}

fn markdown(source: &str) -> String {
    let mut out = String::new();
    push_html(&mut out, events(source));
    out
}

/// One line of Markdown, such as a table cell.
fn inline(source: &str) -> String {
    let one_line = source.replace('\n', " ");
    let mut out = String::new();
    push_html(&mut out, events(&one_line).filter(|event| !matches!(event, Event::Start(Tag::Paragraph) | Event::End(TagEnd::Paragraph))));
    out.trim().to_owned()
}

/// Up to two decimals, with commas between thousands.
fn number(value: f64) -> String {
    let text = format!("{:.2}", value.abs());
    let (whole, decimals) = text.split_once('.').unwrap_or((&text, ""));
    let mut grouped = String::new();
    for (i, digit) in whole.chars().enumerate() {
        if i > 0 && (whole.len() - i) % 3 == 0 {
            grouped.push(',');
        }
        grouped.push(digit);
    }
    let decimals = decimals.trim_end_matches('0');
    let zero = grouped == "0" && decimals.is_empty();
    format!("{}{grouped}{}{decimals}", if value < 0.0 && !zero { "-" } else { "" }, if decimals.is_empty() { "" } else { "." })
}

fn short_number(value: f64) -> String {
    let scale = [(1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "K")].into_iter().find(|(size, _)| value.abs() >= *size);
    scale.map_or_else(|| number(value), |(size, letter)| format!("{}{letter}", number((value / size * 10.0).round() / 10.0)))
}

fn is_amount(cell: &str) -> bool {
    let text: String = cell.chars().filter(|c| !c.is_whitespace() && !",$€£₹%".contains(*c)).collect();
    let digits = text.strip_prefix(['+', '-']).unwrap_or(&text);
    digits.starts_with(|c: char| c.is_ascii_digit()) && digits.ends_with(|c: char| c.is_ascii_digit()) && digits.chars().all(|c| c.is_ascii_digit() || c == '.') && digits.matches('.').count() < 2
}

fn table(out: &mut String, columns: &[String], rows: &[Vec<String>]) {
    let cell = |row: &Vec<String>, c: usize| row.get(c).cloned().unwrap_or_default();
    let numeric: Vec<bool> = (0..columns.len())
        .map(|c| rows.iter().any(|row| !cell(row, c).is_empty()) && rows.iter().all(|row| cell(row, c).is_empty() || is_amount(&cell(row, c))))
        .collect();
    let class = |c: usize| if numeric[c] { " class=\"number\"" } else { "" };
    out.push_str("<div class=\"table\"><table><thead><tr>");
    for (c, column) in columns.iter().enumerate() {
        let _ = write!(out, "<th scope=\"col\"{}>{}</th>", class(c), escape(column));
    }
    out.push_str("</tr></thead><tbody>");
    for row in rows {
        out.push_str("<tr>");
        for c in 0..columns.len() {
            let _ = write!(out, "<td{}>{}</td>", class(c), inline(&cell(row, c)));
        }
        out.push_str("</tr>");
    }
    out.push_str("</tbody></table></div>");
}

/// Round steps that cover the values, from zero.
fn ticks(low: f64, high: f64) -> Vec<f64> {
    let span = if high > low { high - low } else { 1.0 };
    let rough = span / 4.0;
    let unit = 10f64.powf(rough.log10().floor());
    let step = [1.0, 2.0, 2.5, 5.0, 10.0].into_iter().map(|m| m * unit).find(|step| *step >= rough).unwrap_or(unit * 10.0);
    let first = (low / step).floor();
    let last = (high / step).ceil().max(first + 1.0);
    (0..).map(|i| first + f64::from(i)).take_while(|i| *i <= last).map(|i| i * step).collect()
}

fn legend(out: &mut String, names: &[String], line: bool) {
    out.push_str("<ul class=\"legend\">");
    for (i, name) in names.iter().enumerate() {
        let _ = write!(out, "<li><i class=\"s{}{}\"></i>{}</li>", i + 1, if line { " line" } else { "" }, escape(name));
    }
    out.push_str("</ul>");
}

fn bars(out: &mut String, labels: &[String], series: &[Series], low: f64, high: f64) {
    let span = if high > low { high - low } else { 1.0 };
    let zero = -low / span * 100.0;
    out.push_str("<div class=\"bars\">");
    for (i, label) in labels.iter().enumerate() {
        let _ = write!(out, "<span class=\"label\">{}</span><div class=\"group\">", escape(label));
        for (s, one) in series.iter().enumerate() {
            let value = one.values[i];
            let size = value.abs() / span * 100.0;
            let (left, end, class) = if value < 0.0 { (zero - size, zero, " negative") } else { (zero, zero + size, "") };
            let _ = write!(
                out,
                "<div class=\"track\"><span class=\"bar s{}{class}\" style=\"left:{left:.2}%;width:{size:.2}%\"></span><span class=\"value\" style=\"left:{end:.2}%\">{}</span></div>",
                s + 1,
                number(value)
            );
        }
        out.push_str("</div>");
    }
    out.push_str("</div>");
}

fn parts(out: &mut String, labels: &[String], values: &[f64]) {
    let total: f64 = values.iter().sum();
    out.push_str("<div class=\"share\">");
    for (i, value) in values.iter().enumerate().filter(|(_, value)| **value > 0.0) {
        let share = value / total * 100.0;
        let shown = if share >= 9.0 { format!("{share:.0}%") } else { String::new() };
        let _ = write!(out, "<span class=\"part s{}\" style=\"flex-grow:{value}\" title=\"{}: {} ({share:.0}%)\">{shown}</span>", i + 1, escape(&labels[i]), number(*value));
    }
    out.push_str("</div>");
}

fn lines(out: &mut String, labels: &[String], series: &[Series], low: f64, high: f64) {
    let ticks = ticks(low, high);
    let (bottom, top) = (ticks[0], ticks[ticks.len() - 1]);
    let last = labels.len() - 1;
    let x = |i: usize| if last == 0 { 50.0 } else { i as f64 / last as f64 * 100.0 };
    let y = |value: f64| (1.0 - (value - bottom) / (top - bottom)) * 100.0;
    let short = top >= 10_000.0 || bottom <= -10_000.0;
    out.push_str("<div class=\"plot\">");
    for tick in &ticks {
        let text = if short { short_number(*tick) } else { number(*tick) };
        let _ = write!(out, "<div class=\"grid{}\" style=\"top:{:.2}%\"><span>{text}</span></div>", if *tick == 0.0 { " zero" } else { "" }, y(*tick));
    }
    out.push_str("<svg viewBox=\"0 0 100 100\" preserveAspectRatio=\"none\" aria-hidden=\"true\">");
    for (s, one) in series.iter().enumerate() {
        let points: Vec<String> = one.values.iter().enumerate().map(|(i, v)| format!("{:.2},{:.2}", x(i), y(*v))).collect();
        let _ = write!(out, "<polyline class=\"s{}\" points=\"{}\"/>", s + 1, points.join(" "));
    }
    out.push_str("</svg>");
    for (s, one) in series.iter().enumerate() {
        let _ = write!(out, "<i class=\"dot s{}\" style=\"left:{:.2}%;top:{:.2}%\"></i>", s + 1, x(last), y(one.values[last]));
    }
    let every = labels.len().div_ceil(MOST_LABELS);
    for (i, label) in labels.iter().enumerate() {
        if i % every == 0 {
            let class = if last == 0 { "" } else if i == 0 { " first" } else if i == last { " last" } else { "" };
            let _ = write!(out, "<span class=\"when{class}{}\" style=\"left:{:.2}%\">{}</span>", if i / every % 2 == 1 { " odd" } else { "" }, x(i), escape(label));
        }
        let half = if last == 0 { 50.0 } else { x(1) / 2.0 };
        let _ = write!(out, "<div class=\"at\" style=\"left:{:.2}%;width:{:.2}%\"><div class=\"tip{}\"><span>{}</span>", x(i) - half, half * 2.0, if x(i) > 50.0 { " flip" } else { "" }, escape(label));
        for (s, one) in series.iter().enumerate() {
            let _ = write!(out, "<div><i class=\"s{} line\"></i><b>{}</b> {}</div>", s + 1, number(one.values[i]), escape(&one.name));
        }
        out.push_str("</div></div>");
    }
    out.push_str("</div>");
}

fn chart(out: &mut String, title: &str, kind: ChartKind, labels: &[String], series: &[Series]) {
    let _ = write!(out, "<figure class=\"chart\"><figcaption>{}</figcaption>", escape(title));
    if kind == ChartKind::Share {
        legend(out, labels, false);
    } else if series.len() > 1 {
        legend(out, &series.iter().map(|s| s.name.clone()).collect::<Vec<_>>(), kind == ChartKind::Line);
    }
    let values = || series.iter().flat_map(|s| s.values.iter().copied());
    let (low, high) = (values().fold(0.0, f64::min), values().fold(0.0, f64::max));
    match kind {
        ChartKind::Bar => bars(out, labels, series, low, high),
        ChartKind::Line => lines(out, labels, series, low, high),
        ChartKind::Share => parts(out, labels, &series[0].values),
    }
    out.push_str("<details><summary>Show table</summary>");
    let columns: Vec<String> = std::iter::once(String::new()).chain(series.iter().map(|s| if s.name.is_empty() { "Value".into() } else { s.name.clone() })).collect();
    let rows: Vec<Vec<String>> = labels.iter().enumerate().map(|(i, label)| std::iter::once(label.clone()).chain(series.iter().map(|s| number(s.values[i]))).collect()).collect();
    table(out, &columns, &rows);
    out.push_str("</details></figure>");
}

fn titled(out: &mut String, title: &str) {
    if !title.is_empty() {
        let _ = write!(out, "<h3>{}</h3>", escape(title));
    }
}

fn block(out: &mut String, block: &Block) {
    match block {
        Block::Heading { text } => {
            let _ = write!(out, "<h2>{}</h2>", escape(text));
        }
        Block::Text { text } => {
            let _ = write!(out, "<div class=\"text\">{}</div>", markdown(text));
        }
        Block::Stats { stats } => {
            out.push_str("<dl class=\"stats\">");
            for stat in stats {
                let _ = write!(out, "<div><dt>{}</dt><dd>{}</dd>", escape(&stat.label), escape(&stat.value));
                if !stat.note.is_empty() {
                    let _ = write!(out, "<dd class=\"note\">{}</dd>", escape(&stat.note));
                }
                out.push_str("</div>");
            }
            out.push_str("</dl>");
        }
        Block::Table { title, columns, rows } => {
            out.push_str("<section>");
            titled(out, title);
            table(out, columns, rows);
            out.push_str("</section>");
        }
        Block::Chart { title, kind, labels, series } => chart(out, title, *kind, labels, series),
        Block::Checklist { title, items } => {
            out.push_str("<section>");
            titled(out, if title.is_empty() { "Checklist" } else { title });
            out.push_str("<ul class=\"checks\">");
            for item in items {
                let (class, state) = if item.done { (" class=\"done\"", "Done: ") } else { ("", "To do: ") };
                let _ = write!(out, "<li{class}><i></i><span><span class=\"hidden\">{state}</span>{}</span></li>", escape(&item.text));
            }
            out.push_str("</ul></section>");
        }
        Block::Button { .. } => {}
    }
}

/// The page without its buttons, which run routines on the person's computer.
pub fn render(page: &Page) -> String {
    let mut body = String::new();
    for one in &page.blocks {
        block(&mut body, one);
    }
    let title = escape(&page.title);
    let updated = Local.timestamp_millis_opt(page.updated_at).single().map(|at| at.format("%-d %B %Y").to_string()).unwrap_or_default();
    format!(
        "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\
<meta name=\"robots\" content=\"noindex, nofollow, noarchive\"><meta name=\"referrer\" content=\"no-referrer\"><meta name=\"color-scheme\" content=\"dark light\">\
<title>{title}</title><style>{STYLE}</style></head><body><main><header><h1>{title}</h1><p>Updated {updated}</p></header>{body}<footer>Made with Silas</footer></main></body></html>\n"
    )
}

#[cfg(test)]
mod tests {
    use silas_core::pages::{Item, Stat};

    use super::*;

    fn page(blocks: Vec<Block>) -> Page {
        Page { id: "p".into(), bot_id: "b".into(), title: "A <b> & C".into(), blocks, created_at: 0, updated_at: 0, can_undo: false }
    }

    #[test]
    fn nothing_in_a_page_becomes_markup() {
        let bad = "<script>alert(1)</script><img src=x onerror=alert(1)>";
        let html = render(&page(vec![
            Block::Heading { text: bad.into() },
            Block::Text { text: format!("{bad}\n\n[x](javascript:alert(1)) ![who](https://spy.example/a.png) [ok](https://a.example/\"><script>)\n\n```\n{bad}\n```") },
            Block::Stats { stats: vec![Stat { label: bad.into(), value: bad.into(), note: bad.into() }] },
            Block::Table { title: bad.into(), columns: vec![bad.into()], rows: vec![vec![bad.into()], vec!["[x](JaVaScRiPt:alert(1))".into()]] },
            Block::Chart { title: bad.into(), kind: ChartKind::Share, labels: vec!["\" onclick=\"x".into()], series: vec![Series { name: bad.into(), values: vec![1.0] }] },
            Block::Checklist { title: bad.into(), items: vec![Item { text: bad.into(), done: true }] },
        ]));
        let lower = html.to_lowercase();
        for wrong in ["<script", "<img", "href=\"javascript", "spy.example", "title=\"\" onclick"] {
            assert!(!lower.contains(wrong), "{wrong} in {html}");
        }
        assert!(html.contains("<title>A &lt;b&gt; &amp; C</title>"));
    }

    #[test]
    fn text_keeps_its_form_and_buttons_stay_home() {
        let html = render(&page(vec![
            Block::Text { text: "**Bold** [site](https://a.example/?a=1&b=2)\nnext".into() },
            Block::Table { title: String::new(), columns: vec!["Who".into(), "Pay".into()], rows: vec![vec!["*A*".into(), "$1,200".into()], vec!["B".into(), String::new()]] },
            Block::Button { label: "Run it".into(), routine: "Secret routine".into() },
        ]));
        assert!(html.contains("<strong>Bold</strong> <a href=\"https://a.example/?a=1&amp;b=2\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">site</a><br />"));
        assert!(html.contains("<td><em>A</em></td><td class=\"number\">$1,200</td>"));
        assert!(!html.contains("Run it") && !html.contains("Secret routine"));
    }

    #[test]
    fn numbers_read_as_in_the_app() {
        assert_eq!([1_234_567.0, 0.5, -1200.25, -0.001, 3.0].map(number), ["1,234,567", "0.5", "-1,200.25", "0", "3"]);
        assert_eq!([250_000.0, 1_500_000.0, 0.0].map(short_number), ["250K", "1.5M", "0"]);
        assert_eq!(ticks(0.0, 4.0), [0.0, 1.0, 2.0, 3.0, 4.0]);
        assert_eq!(ticks(0.0, 0.0), [0.0, 0.25]);
        assert!(is_amount("-1,200.5 %") && !is_amount("1.2.3") && !is_amount("2 Dec") && !is_amount(""));
    }

    #[test]
    fn every_chart_draws_with_one_or_many_values() {
        for kind in [ChartKind::Bar, ChartKind::Line, ChartKind::Share] {
            for values in [vec![5.0], vec![0.0, 0.0, 3.0]] {
                let labels = values.iter().map(|v| format!("L{v}")).collect();
                let html = render(&page(vec![Block::Chart { title: "T".into(), kind, labels, series: vec![Series { name: String::new(), values }] }]));
                assert!(!html.contains("NaN") && !html.contains("inf%"), "{html}");
            }
        }
    }
}
