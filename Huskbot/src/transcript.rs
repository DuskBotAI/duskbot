use std::sync::Arc;

use eframe::egui::{self, cache::{ComputerMut, FrameCache}, text::LayoutJob, Align, Label, RichText, Ui};

use super::{panel_frame, ACCENT, BACKGROUND, BORDER, MUTED, SURFACE, TEXT};

#[derive(Debug, PartialEq)]
enum Block {
    Paragraph(String),
    Heading(usize, String),
    List(String, String),
    Quote(String),
    Code(String, String),
    Table(Vec<Vec<String>>),
    Rule,
}

fn cells(line: &str) -> Vec<String> {
    line.trim().trim_matches('|').split('|').map(|cell| cell.trim().to_owned()).collect()
}

fn table_rule(line: &str, columns: usize) -> bool {
    let parts = cells(line);
    columns >= 2 && parts.len() == columns && parts.iter().all(|cell| {
        let rule = cell.trim_matches(':');
        rule.len() >= 3 && rule.bytes().all(|b| b == b'-')
    })
}

fn list_item(line: &str) -> Option<(&str, &str)> {
    for marker in ["- ", "* ", "+ "] {
        if let Some(body) = line.strip_prefix(marker) {
            return Some(("•", body));
        }
    }
    let (digits, body) = line.split_once(". ")?;
    (!digits.is_empty() && digits.len() <= 9 && digits.bytes().all(|c| c.is_ascii_digit()))
        .then(|| (&line[..digits.len() + 1], body))
}

fn parse(source: &str) -> Vec<Block> {
    let mut blocks = Vec::new();
    let mut lines = source.lines().peekable();
    let mut paragraph = String::new();
    while let Some(line) = lines.next() {
        let trimmed = line.trim();
        let fence = trimmed.chars().next().filter(|c| *c == '`' || *c == '~')
            .map(|c| trimmed.bytes().take_while(|b| *b == c as u8).count()).unwrap_or(0);
        let heading = trimmed.bytes().take_while(|b| *b == b'#').count();
        let block = if fence >= 3 {
            let marker = &trimmed[..fence];
            let language = trimmed[fence..].split_whitespace().next().unwrap_or("");
            let mut code = Vec::new();
            for raw in lines.by_ref() {
                let closing = raw.trim();
                if closing.starts_with(marker) && closing.bytes().all(|b| b == marker.as_bytes()[0]) {
                    break;
                }
                code.push(raw);
            }
            Some(Block::Code(language.to_owned(), code.join("\n")))
        } else if trimmed.contains('|') && lines.peek().is_some_and(|line| table_rule(line, cells(trimmed).len())) {
            let header = cells(trimmed);
            let columns = header.len();
            let mut rows = vec![header];
            lines.next();
            while let Some(line) = lines.next_if(|line| line.contains('|')) {
                let mut row = cells(line);
                row.resize(row.len().max(columns), String::new());
                rows.push(row);
            }
            Some(Block::Table(rows))
        } else if (1..=6).contains(&heading) && trimmed[heading..].starts_with(' ') {
            Some(Block::Heading(heading, trimmed[heading..].trim().to_owned()))
        } else if matches!(trimmed, "---" | "***" | "___") {
            Some(Block::Rule)
        } else if let Some((marker, body)) = list_item(trimmed) {
            Some(Block::List(marker.to_owned(), body.to_owned()))
        } else if let Some(quote) = trimmed.strip_prefix('>') {
            Some(Block::Quote(quote.trim_start().to_owned()))
        } else if trimmed.is_empty() {
            None
        } else {
            if !paragraph.is_empty() { paragraph.push('\n'); }
            paragraph.push_str(line);
            continue;
        };
        if !paragraph.is_empty() { blocks.push(Block::Paragraph(std::mem::take(&mut paragraph))); }
        blocks.extend(block);
    }
    if !paragraph.is_empty() { blocks.push(Block::Paragraph(paragraph)); }
    blocks
}

#[derive(Default)]
struct Parser;

impl ComputerMut<&str, Arc<Vec<Block>>> for Parser {
    fn compute(&mut self, source: &str) -> Arc<Vec<Block>> {
        Arc::new(parse(source))
    }
}

pub(super) fn show(ui: &mut Ui, source: &str) {
    let blocks = ui.memory_mut(|m| m.caches.cache::<FrameCache<_, Parser>>().get(source));
    for (index, block) in blocks.iter().enumerate() {
        if index > 0 && !matches!(block, Block::List(..) | Block::Quote(_)) {
            ui.add_space(4.0);
        }
        match block {
            Block::Paragraph(text) => inline(ui, source, text, 15.0),
            Block::Heading(level, text) => {
                inline(ui, source, text, if *level <= 2 { 20.0 } else { 17.0 });
            }
            Block::List(marker, text) => {
                ui.horizontal_top(|ui| {
                    ui.label(RichText::new(marker).size(15.0).color(ACCENT));
                    ui.vertical(|ui| inline(ui, source, text, 15.0));
                });
            }
            Block::Quote(text) => {
                let row = ui.horizontal_top(|ui| {
                    ui.add_space(9.0);
                    ui.vertical(|ui| inline(ui, source, text, 15.0));
                }).response.rect;
                ui.painter().vline(row.left() + 2.0, row.y_range(), egui::Stroke::new(2.0_f32, BORDER));
            }
            Block::Code(language, text) => {
                panel_frame(BACKGROUND, egui::Margin::symmetric(11, 8))
                    .stroke(egui::Stroke::new(1.0_f32, BORDER)).corner_radius(8)
                    .show(ui, |ui| {
                        ui.set_width(ui.available_width());
                        ui.horizontal(|ui| {
                            ui.label(RichText::new(if language.is_empty() { "Code" } else { language }).small().color(MUTED));
                            ui.with_layout(egui::Layout::right_to_left(Align::Center), |ui| {
                                if ui.small_button("Copy code").clicked() { ui.ctx().copy_text(text.clone()); }
                            });
                        });
                        ui.separator();
                        ui.add(Label::new(RichText::new(text).monospace().size(13.5).color(TEXT)).wrap().selectable(true));
                    });
            }
            Block::Table(rows) => {
                let columns = rows.iter().map(Vec::len).max().unwrap_or(1);
                let width = (ui.available_width() / columns as f32 - 12.0).max(96.0);
                egui::ScrollArea::horizontal().id_salt(ui.next_auto_id()).show(ui, |ui| {
                    for (index, row) in rows.iter().enumerate() {
                        ui.horizontal_top(|ui| {
                            for cell in row {
                                ui.vertical(|ui| {
                                    ui.set_width(width);
                                    inline(ui, source, cell, if index == 0 { 15.5 } else { 14.0 });
                                });
                            }
                        });
                        if index == 0 { ui.separator(); }
                    }
                });
            }
            Block::Rule => { ui.separator(); }
        }
    }
}

#[derive(Clone, Copy)]
enum Mark<'a> { Plain, Code, Strong, Emphasis, Link(&'a str) }

fn http_url(url: &str) -> bool {
    (url.starts_with("https://") || url.starts_with("http://")) && !url.chars().any(|c| c.is_whitespace() || c.is_control())
}

fn bare_url(s: &str) -> Option<&str> {
    if !s.starts_with("https://") && !s.starts_with("http://") { return None; }
    let end = s.find(|c: char| c.is_whitespace() || c.is_control() || matches!(c, '<' | '>' | '"' | '`' | '*')).unwrap_or(s.len());
    let mut url = s[..end].trim_end_matches(['.', ',', ';', ':', '!', '?', '\'']);
    while url.ends_with(')') && url.matches(')').count() > url.matches('(').count() { url = &url[..url.len() - 1]; }
    (url.split_once("://")?.1.len() > 2).then_some(url)
}

fn markup(s: &str) -> Option<(usize, &str, Mark<'_>)> {
    if let Some(url) = bare_url(s) { return Some((url.len(), url, Mark::Link(url))); }
    if let Some(label) = s.strip_prefix('[') {
        let (label, tail) = label.split_once("](")?;
        let (url, _) = tail.split_once(')')?;
        if http_url(url) && !label.is_empty() {
            return Some((label.len() + url.len() + 4, label, Mark::Link(url)));
        }
    }
    for (delimiter, style) in [("`", Mark::Code), ("**", Mark::Strong), ("__", Mark::Strong), ("*", Mark::Emphasis)] {
        if let Some(body) = s.strip_prefix(delimiter) {
            let (content, _) = body.split_once(delimiter)?;
            if !content.is_empty() && !content.starts_with(char::is_whitespace) {
                return Some((delimiter.len() * 2 + content.len(), content, style));
            }
        }
    }
    None
}

pub(super) fn show_links(ui: &mut Ui, text: &str) { spans(ui, text, text, 15.0, true); }

fn inline(ui: &mut Ui, message: &str, text: &str, size: f32) { spans(ui, message, text, size, false); }

fn spans(ui: &mut Ui, message: &str, text: &str, size: f32, links_only: bool) {
    let mut job = LayoutJob::default();
    let mut links = Vec::new();
    let mut append = |span: &str, mark: Mark<'_>| {
        let base = RichText::new(span).size(size).color(TEXT);
        let rich = match mark {
            Mark::Plain => base,
            Mark::Strong => base.strong().size(size + 0.65),
            Mark::Emphasis => base.italics(),
            Mark::Code => base.monospace().size(size - 1.0).color(ACCENT).background_color(SURFACE),
            Mark::Link(url) => {
                let start = job.text.len();
                links.push((start..start + span.len(), url.to_owned()));
                base.color(ACCENT).underline()
            }
        };
        rich.append_to(&mut job, ui.style(), Default::default(), Align::Center);
        if let Some(section) = job.sections.last_mut() { section.format.line_height = Some(size * 1.42); }
    };
    let mut plain = 0;
    let mut scan = 0;
    let starts: &[char] = if links_only { &['h'] } else { &['`', '*', '_', '[', 'h'] };
    while let Some(offset) = text[scan..].find(starts) {
        let at = scan + offset;
        let found = if links_only { bare_url(&text[at..]).map(|url| (url.len(), url, Mark::Link(url))) } else { markup(&text[at..]) };
        if let Some((length, content, style)) = found {
            if plain < at { append(&text[plain..at], Mark::Plain); }
            append(content, style);
            scan = at + length;
            plain = scan;
        } else { scan = at + 1; }
    }
    if plain < text.len() { append(&text[plain..], Mark::Plain); }
    job.wrap.max_width = ui.available_width();
    let galley = ui.fonts(|fonts| fonts.layout_job(job));
    let response = ui.add(Label::new(galley.clone()).wrap().selectable(true));
    response.context_menu(|ui| {
        if ui.button("Copy message").clicked() {
            ui.ctx().copy_text(message.to_owned());
            ui.close_menu();
        }
    });
    if !links.is_empty() && response.hovered() {
        if let Some(pos) = ui.ctx().pointer_hover_pos() {
            let local = pos - response.rect.min;
            let cursor = galley.cursor_from_pos(local);
            let row = &galley.rows[cursor.rcursor.row];
            if row.rect.contains(local.to_pos2()) {
                let byte = galley.text().char_indices().nth(cursor.ccursor.index)
                    .map(|(byte, _)| byte).unwrap_or(galley.text().len());
                if let Some((_, url)) = links.iter().find(|(range, _)| range.contains(&byte)) {
                    if response.clicked() { ui.ctx().open_url(egui::OpenUrl::new_tab(url)); }
                    response.on_hover_cursor(egui::CursorIcon::PointingHand).on_hover_text(url);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clicking_rendered_links_and_code_emits_native_actions() {
        let ctx = egui::Context::default();
        let frame = |events| ctx.run(egui::RawInput {
            events,
            screen_rect: Some(egui::Rect::from_min_size(egui::Pos2::ZERO, egui::vec2(400.0, 320.0))),
            ..Default::default()
        }, |ctx| {
            egui::CentralPanel::default().show(ctx, |ui| {
                show(ui, "[Docs](https://example.org)\n\nSee https://example.com/job_1 now\n\n```rs\nlet a = 1;\n```");
            });
        });
        let output = frame(vec![]);
        let click = |text: &str| {
            let pos = output.shapes.iter().find_map(|shape| match &shape.shape {
                egui::Shape::Text(t) if t.galley.text() == text => Some(t.pos + t.galley.size() * 0.5),
                _ => None,
            }).unwrap();
            let event = |pressed| egui::Event::PointerButton {
                pos, button: egui::PointerButton::Primary, pressed, modifiers: Default::default(),
            };
            frame(vec![egui::Event::PointerMoved(pos), event(true)]);
            frame(vec![event(false)]).platform_output.commands
        };
        assert!(click("Docs").iter().any(|cmd| matches!(cmd, egui::OutputCommand::OpenUrl(url) if url.url == "https://example.org")));
        assert!(click("See https://example.com/job_1 now").iter().any(|cmd| matches!(cmd, egui::OutputCommand::OpenUrl(url) if url.url == "https://example.com/job_1")));
        assert!(click("Copy code").iter().any(|cmd| matches!(cmd, egui::OutputCommand::CopyText(text) if text == "let a = 1;")));
    }

    #[test]
    fn splits_real_chat_content_without_interpreting_code() {
        let blocks = parse("## Steps\n\n1. Run this\n```rust\n    **literal**\n```\n> ok\n\nLast");
        assert_eq!(blocks, vec![Block::Heading(2, "Steps".into()), Block::List("1.".into(), "Run this".into()),
            Block::Code("rust".into(), "    **literal**".into()), Block::Quote("ok".into()), Block::Paragraph("Last".into())]);
        assert_eq!(parse("~~~~\n~~~\nunfinished"), vec![Block::Code(String::new(), "~~~\nunfinished".into())]);
        assert!(matches!(markup("[docs](https://example.org)"), Some((_, "docs", Mark::Link(_)))));
        assert!(markup("[run](file:///example)").is_none());
        assert_eq!(bare_url("https://www.linkedin.com/jobs/view/12_3?a=b). Next"), Some("https://www.linkedin.com/jobs/view/12_3?a=b"));
        assert_eq!(bare_url("https://en.wikipedia.org/wiki/Rust_(language)."), Some("https://en.wikipedia.org/wiki/Rust_(language)"));
        assert!(bare_url("https://").is_none() && bare_url("file:///example").is_none());
        assert!(markup("**unfinished").is_none());
        assert_eq!(parse("| Name | Value |\n| :--- | ---: |\n| Alpha | 4 |"), vec![Block::Table(vec![vec!["Name".into(), "Value".into()], vec!["Alpha".into(), "4".into()]])]);
    }
}
