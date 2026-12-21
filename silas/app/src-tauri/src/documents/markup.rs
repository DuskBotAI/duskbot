#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Span {
    pub text: String,
    pub bold: bool,
    pub italic: bool,
}

/// One block of a document written in the small Markdown dialect `create_document` reads.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Block {
    /// `# Name`
    Title(Vec<Span>),
    /// Plain lines straight after the title, such as contact details.
    Subtitle(Vec<Span>),
    /// `## Section`
    Heading(Vec<Span>),
    /// `### Role | Dates`: bold, with the part after the last ` | ` set against the right margin.
    Entry { left: Vec<Span>, right: Vec<Span> },
    /// `#### Company | City`: like an entry, in italics.
    SubEntry { left: Vec<Span>, right: Vec<Span> },
    /// `- item`
    Bullet(Vec<Span>),
    Paragraph(Vec<Span>),
}

impl Block {
    pub fn spans(&self) -> impl Iterator<Item = &Span> {
        let (first, second): (&[Span], &[Span]) = match self {
            Block::Title(s) | Block::Subtitle(s) | Block::Heading(s) | Block::Bullet(s) | Block::Paragraph(s) => (s, &[]),
            Block::Entry { left, right } | Block::SubEntry { left, right } => (left, right),
        };
        first.iter().chain(second)
    }
}

/// One block per line: a plain line is its own paragraph, so lists like skills stay on their own lines.
pub fn parse(text: &str) -> Vec<Block> {
    let mut blocks: Vec<Block> = Vec::new();
    for raw in text.lines() {
        let line = raw.trim();
        if line.is_empty() || is_rule(line) {
            continue;
        }
        let block = if let Some(rest) = line.strip_prefix("#### ") {
            let (left, right) = split_right(rest);
            Block::SubEntry { left, right }
        } else if let Some(rest) = line.strip_prefix("### ") {
            let (left, right) = split_right(rest);
            Block::Entry { left, right }
        } else if let Some(rest) = line.strip_prefix("## ") {
            Block::Heading(inline(rest))
        } else if let Some(rest) = line.strip_prefix("# ") {
            Block::Title(inline(rest))
        } else if let Some(rest) = ["- ", "* ", "• ", "+ "].iter().find_map(|mark| line.strip_prefix(mark)) {
            Block::Bullet(inline(rest))
        } else if matches!(blocks.last(), Some(Block::Title(_) | Block::Subtitle(_))) {
            Block::Subtitle(inline(line))
        } else {
            Block::Paragraph(inline(line))
        };
        blocks.push(block);
    }
    blocks.retain(|block| block.spans().any(|span| !span.text.trim().is_empty()));
    blocks
}

fn is_rule(line: &str) -> bool {
    line.len() >= 3 && line.chars().all(|c| matches!(c, '-' | '*' | '_' | ' '))
}

fn split_right(text: &str) -> (Vec<Span>, Vec<Span>) {
    match text.rfind(" | ") {
        Some(at) => (inline(text[..at].trim()), inline(text[at + 3..].trim())),
        None => (inline(text.trim()), Vec::new()),
    }
}

/// `**bold**`, `*italic*` or `_italic_`, and `[text](address)` kept as its text.
pub fn inline(text: &str) -> Vec<Span> {
    let text = links_as_text(text);
    let mut spans: Vec<Span> = Vec::new();
    let (mut bold, mut italic) = (false, false);
    let mut current = String::new();
    let chars: Vec<char> = text.chars().collect();
    let mut i = 0;
    let push = |spans: &mut Vec<Span>, current: &mut String, bold: bool, italic: bool| {
        if current.is_empty() {
            return;
        }
        match spans.last_mut() {
            Some(last) if last.bold == bold && last.italic == italic => last.text.push_str(current),
            _ => spans.push(Span { text: current.clone(), bold, italic }),
        }
        current.clear();
    };
    while i < chars.len() {
        let c = chars[i];
        if c == '\\' && i + 1 < chars.len() && "*_\\".contains(chars[i + 1]) {
            current.push(chars[i + 1]);
            i += 2;
            continue;
        }
        if c == '*' && chars.get(i + 1) == Some(&'*') && (bold || has_closing(&chars, i + 2, "**")) {
            push(&mut spans, &mut current, bold, italic);
            bold = !bold;
            i += 2;
            continue;
        }
        let word_edge = |at: usize| at == 0 || !chars[at - 1].is_alphanumeric();
        if (c == '*' || (c == '_' && (italic || word_edge(i)))) && (italic || has_closing(&chars, i + 1, &c.to_string())) {
            push(&mut spans, &mut current, bold, italic);
            italic = !italic;
            i += 1;
            continue;
        }
        current.push(c);
        i += 1;
    }
    push(&mut spans, &mut current, bold, italic);
    spans
}

fn has_closing(chars: &[char], from: usize, marker: &str) -> bool {
    let rest: String = chars.get(from..).unwrap_or_default().iter().collect();
    rest.find(marker).is_some_and(|at| at > 0)
}

fn links_as_text(text: &str) -> String {
    let mut out = String::new();
    let mut rest = text;
    while let Some(open) = rest.find('[') {
        let Some(close) = rest[open..].find("](").map(|at| open + at) else { break };
        let Some(end) = rest[close..].find(')').map(|at| close + at) else { break };
        out.push_str(&rest[..open]);
        out.push_str(&rest[open + 1..close]);
        rest = &rest[end + 1..];
    }
    out.push_str(rest);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn plain(spans: &[Span]) -> String {
        spans.iter().map(|s| s.text.as_str()).collect()
    }

    #[test]
    fn a_resume_reads_as_title_contact_sections_entries_and_bullets() {
        let blocks = parse(
            "# Alex Smith\nalex@example.com | 0400 000 000\nSydney, NSW\n\n## Experience\n### Data Analyst | Jan 2023 – Present\n#### Acme Corp | Sydney\n- Built **dashboards** used by 40 staff\n- Cut report time by 30%\n\n## Skills\n**Data:** SQL\n**Tools:** Excel\n",
        );
        assert!(matches!(&blocks[0], Block::Title(s) if plain(s) == "Alex Smith"));
        assert!(matches!(&blocks[1], Block::Subtitle(s) if plain(s) == "alex@example.com | 0400 000 000"));
        assert!(matches!(&blocks[2], Block::Subtitle(s) if plain(s) == "Sydney, NSW"));
        assert!(matches!(&blocks[3], Block::Heading(s) if plain(s) == "Experience"));
        assert!(matches!(&blocks[4], Block::Entry { left, right } if plain(left) == "Data Analyst" && plain(right) == "Jan 2023 – Present"));
        assert!(matches!(&blocks[5], Block::SubEntry { left, right } if plain(left) == "Acme Corp" && plain(right) == "Sydney"));
        let Block::Bullet(spans) = &blocks[6] else { panic!("{:?}", blocks[6]) };
        assert_eq!(spans[1], Span { text: "dashboards".into(), bold: true, italic: false });
        assert!(matches!(&blocks[9], Block::Paragraph(s) if plain(s) == "Data: SQL"));
        assert!(matches!(&blocks[10], Block::Paragraph(s) if plain(s) == "Tools: Excel"));
        assert_eq!(blocks.len(), 11);
    }

    #[test]
    fn marks_without_a_partner_stay_as_text() {
        assert_eq!(plain(&inline("5 * 3 = 15")), "5 * 3 = 15");
        assert_eq!(plain(&inline("snake_case_name")), "snake_case_name");
        assert_eq!(inline("*Remote*")[0], Span { text: "Remote".into(), bold: false, italic: true });
        assert_eq!(plain(&inline("[LinkedIn](https://linkedin.com/in/x) and \\*stars\\*")), "LinkedIn and *stars*");
    }
}
