use std::collections::BTreeSet;

use super::markup::{Block, Span};
use super::metrics;
use super::pdf::win_ansi;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Family {
    /// Helvetica in the PDF, Arial in Word: the two share their widths.
    Sans,
    /// Times in the PDF, Times New Roman in Word.
    Serif,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Paper {
    A4,
    Letter,
}

impl Paper {
    /// Width and height in points.
    pub fn size(self) -> (f32, f32) {
        match self {
            Paper::A4 => (595.28, 841.89),
            Paper::Letter => (612.0, 792.0),
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord)]
pub struct Face {
    pub bold: bool,
    pub italic: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Style {
    pub family: Family,
    pub paper: Paper,
    /// Body text size in points.
    pub body: f32,
    /// Page margin in points, the same on every side.
    pub margin: f32,
    /// Scales the space between blocks.
    pub spacing: f32,
    /// Scales the height of each line (1.0 is Word's single spacing).
    pub line: f32,
}

impl Style {
    pub fn size(&self, block: &Block) -> f32 {
        match block {
            Block::Title(_) => (self.body * 2.0).round(),
            Block::Heading(_) => self.body + 1.5,
            Block::Subtitle(_) => self.body - 0.5,
            _ => self.body,
        }
    }

    pub fn line_height(&self, size: f32) -> f32 {
        size * 1.15 * self.line
    }

    pub fn text_width(&self) -> f32 {
        self.paper.size().0 - 2.0 * self.margin
    }

    /// The space above a block, in points, by what came before it.
    pub fn gap(&self, block: &Block, previous: Option<&Block>) -> f32 {
        let points = match (block, previous) {
            (_, None) => 0.0,
            (Block::Subtitle(_), Some(Block::Title(_))) => 3.0,
            (Block::Subtitle(_), _) => 1.0,
            (Block::Heading(_), _) => 10.0,
            (_, Some(Block::Heading(_))) => 4.0,
            (Block::Entry { .. }, _) => 7.0,
            (Block::SubEntry { .. }, _) => 0.5,
            (Block::Bullet(_), Some(Block::Bullet(_))) => 1.5,
            (Block::Bullet(_), _) => 2.0,
            (Block::Paragraph(_), Some(Block::Paragraph(_))) => 1.5,
            _ => 4.0,
        };
        points * self.spacing
    }

    /// Where a bullet's mark and its text start, from the left margin.
    pub const BULLET_MARK: f32 = 4.0;
    pub const BULLET_TEXT: f32 = 14.0;
    /// How far below the heading's baseline its rule runs.
    pub const RULE_DROP: f32 = 3.0;
}

/// A character's advance in points.
pub fn char_width(family: Family, face: Face, c: char, size: f32) -> f32 {
    let table = match (family, face.bold, face.italic) {
        (Family::Sans, false, _) => &metrics::HELVETICA,
        (Family::Sans, true, _) => &metrics::HELVETICA_BOLD,
        (Family::Serif, false, false) => &metrics::TIMES,
        (Family::Serif, true, false) => &metrics::TIMES_BOLD,
        (Family::Serif, false, true) => &metrics::TIMES_ITALIC,
        (Family::Serif, true, true) => &metrics::TIMES_BOLD_ITALIC,
    };
    let code = win_ansi(c).unwrap_or(b'?');
    let units = if code < 32 { table[0] } else { table[usize::from(code) - 32] };
    f32::from(units) * size / 1000.0
}

pub fn text_width(family: Family, face: Face, text: &str, size: f32) -> f32 {
    text.chars().map(|c| char_width(family, face, c, size)).sum()
}

#[derive(Clone, Debug, PartialEq)]
pub enum Mark {
    /// Text whose baseline sits `y` points below the top of the page.
    Text { x: f32, y: f32, size: f32, face: Face, text: String },
    Rule { x1: f32, x2: f32, y: f32 },
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Page {
    pub marks: Vec<Mark>,
}

#[derive(Clone, Debug)]
pub struct Layout {
    pub style: Style,
    pub pages: Vec<Page>,
    /// How much of the last page's text area is used, 0 to 1.
    pub last_fill: f32,
    /// Characters the PDF fonts cannot draw.
    pub unprintable: BTreeSet<char>,
    /// Words too long for a line, broken where they hit the margin.
    pub broken_words: Vec<String>,
}

type Fragment = (Face, String);

/// A run of fragments with no space inside, so a line never breaks within it.
struct Word {
    fragments: Vec<Fragment>,
    width: f32,
}

struct Line {
    fragments: Vec<(f32, Face, String)>,
    width: f32,
}

fn face(span: &Span, base: Face) -> Face {
    Face { bold: span.bold || base.bold, italic: span.italic || base.italic }
}

fn words(spans: &[Span], base: Face, family: Family, size: f32) -> Vec<Word> {
    let mut words: Vec<Word> = Vec::new();
    let mut joined = false;
    for span in spans {
        let face = face(span, base);
        for (index, piece) in span.text.split(' ').enumerate() {
            let attach = index == 0 && joined;
            if !piece.is_empty() {
                let width = text_width(family, face, piece, size);
                match words.last_mut() {
                    Some(last) if attach => {
                        last.fragments.push((face, piece.to_owned()));
                        last.width += width;
                    }
                    _ => words.push(Word { fragments: vec![(face, piece.to_owned())], width }),
                }
            }
            joined = !piece.is_empty();
        }
        joined = joined && !span.text.ends_with(' ');
    }
    words
}

fn split_long(word: Word, limit: f32, family: Family, size: f32, broken: &mut Vec<String>) -> Vec<Word> {
    if word.width <= limit {
        return vec![word];
    }
    broken.push(word.fragments.iter().map(|(_, text)| text.as_str()).collect());
    let mut parts = vec![Word { fragments: Vec::new(), width: 0.0 }];
    for (face, text) in word.fragments {
        for c in text.chars() {
            let width = char_width(family, face, c, size);
            let last = parts.last_mut().expect("parts start with one word");
            if last.width + width > limit && last.width > 0.0 {
                parts.push(Word { fragments: Vec::new(), width: 0.0 });
            }
            let last = parts.last_mut().expect("parts start with one word");
            match last.fragments.last_mut() {
                Some((f, t)) if *f == face => t.push(c),
                _ => last.fragments.push((face, c.to_string())),
            }
            last.width += width;
        }
    }
    parts
}

fn wrap(spans: &[Span], base: Face, family: Family, size: f32, limit: f32, broken: &mut Vec<String>) -> Vec<Line> {
    let space = char_width(family, base, ' ', size);
    let mut lines: Vec<Line> = Vec::new();
    let mut current = Line { fragments: Vec::new(), width: 0.0 };
    for word in words(spans, base, family, size).into_iter().flat_map(|w| split_long(w, limit, family, size, broken)) {
        let gap = if current.fragments.is_empty() { 0.0 } else { space };
        if !current.fragments.is_empty() && current.width + gap + word.width > limit {
            lines.push(std::mem::replace(&mut current, Line { fragments: Vec::new(), width: 0.0 }));
        }
        let mut x = current.width + if current.fragments.is_empty() { 0.0 } else { space };
        for (face, text) in word.fragments {
            let width = text_width(family, face, &text, size);
            current.fragments.push((x, face, text));
            x += width;
        }
        current.width = x;
    }
    if !current.fragments.is_empty() {
        lines.push(current);
    }
    lines
}

/// A block set into lines, before it is placed on a page.
struct Set {
    size: f32,
    lines: Vec<Vec<Mark>>,
    keep_with_next: bool,
    rule: bool,
}

fn set_block(style: &Style, block: &Block, broken: &mut Vec<String>) -> Set {
    let (family, margin, width) = (style.family, style.margin, style.text_width());
    let size = style.size(block);
    let text_marks = |line: Line, left: f32| -> Vec<Mark> {
        line.fragments.into_iter().map(|(x, face, text)| Mark::Text { x: left + x, y: 0.0, size, face, text }).collect()
    };
    let plain = Face::default();
    let mut keep_with_next = false;
    let mut rule = false;
    let lines: Vec<Vec<Mark>> = match block {
        Block::Title(spans) | Block::Subtitle(spans) => {
            let base = Face { bold: matches!(block, Block::Title(_)), italic: false };
            wrap(spans, base, family, size, width, broken)
                .into_iter()
                .map(|line| {
                    let left = margin + (width - line.width).max(0.0) / 2.0;
                    text_marks(line, left)
                })
                .collect()
        }
        Block::Heading(spans) => {
            keep_with_next = true;
            rule = true;
            wrap(spans, Face { bold: true, italic: false }, family, size, width, broken).into_iter().map(|line| text_marks(line, margin)).collect()
        }
        Block::Entry { left, right } | Block::SubEntry { left, right } => {
            keep_with_next = true;
            let base = if matches!(block, Block::Entry { .. }) { Face { bold: true, italic: false } } else { Face { bold: false, italic: true } };
            let right_base = Face { bold: false, italic: base.italic };
            let right_lines = wrap(right, right_base, family, size, width * 0.45, broken);
            let right_width = right_lines.first().map_or(0.0, |line| line.width);
            let gap = if right_width > 0.0 { 12.0 } else { 0.0 };
            let mut lines: Vec<Vec<Mark>> =
                wrap(left, base, family, size, width - right_width - gap, broken).into_iter().map(|line| text_marks(line, margin)).collect();
            for (index, line) in right_lines.into_iter().enumerate() {
                let marks = text_marks(line, margin + width - right_width);
                match lines.get_mut(index) {
                    Some(existing) => existing.extend(marks),
                    None => lines.push(marks),
                }
            }
            lines
        }
        Block::Bullet(spans) => {
            let mut lines: Vec<Vec<Mark>> = wrap(spans, plain, family, size, width - Style::BULLET_TEXT, broken)
                .into_iter()
                .map(|line| text_marks(line, margin + Style::BULLET_TEXT))
                .collect();
            if let Some(first) = lines.first_mut() {
                first.insert(0, Mark::Text { x: margin + Style::BULLET_MARK, y: 0.0, size, face: plain, text: "•".into() });
            }
            lines
        }
        Block::Paragraph(spans) => wrap(spans, plain, family, size, width, broken).into_iter().map(|line| text_marks(line, margin)).collect(),
    };
    Set { size, lines, keep_with_next, rule }
}

/// Characters of the text that the PDF's fonts have no glyph for.
fn unprintable(blocks: &[Block]) -> BTreeSet<char> {
    blocks.iter().flat_map(Block::spans).flat_map(|span| span.text.chars()).filter(|c| win_ansi(*c).is_none()).collect()
}

pub fn lay_out(blocks: &[Block], style: Style) -> Layout {
    let (_, page_height) = style.paper.size();
    let bottom = page_height - style.margin;
    let mut broken = Vec::new();
    let sets: Vec<Set> = blocks.iter().map(|block| set_block(&style, block, &mut broken)).collect();
    let mut pages = vec![Page::default()];
    let mut cursor = style.margin;
    for (index, (block, set)) in blocks.iter().zip(&sets).enumerate() {
        let line_height = style.line_height(set.size);
        let at_top = cursor <= style.margin;
        let gap = if at_top { 0.0 } else { style.gap(block, index.checked_sub(1).map(|i| &blocks[i])) };
        let mut needed = gap + line_height * set.lines.len().max(1) as f32;
        if set.keep_with_next {
            if let (Some(next_block), Some(next)) = (blocks.get(index + 1), sets.get(index + 1)) {
                needed += style.gap(next_block, Some(block)) + style.line_height(next.size);
            }
        }
        let fits_on_empty_page = needed <= bottom - style.margin;
        if !at_top && cursor + needed > bottom && (fits_on_empty_page || set.keep_with_next) {
            pages.push(Page::default());
            cursor = style.margin;
        } else {
            cursor += gap;
        }
        for line in &set.lines {
            if cursor + line_height > bottom + 0.01 && cursor > style.margin {
                pages.push(Page::default());
                cursor = style.margin;
            }
            let baseline = cursor + line_height * 0.8;
            let page = pages.last_mut().expect("there is always a page");
            for mark in line {
                if let Mark::Text { x, size, face, text, .. } = mark {
                    page.marks.push(Mark::Text { x: *x, y: baseline, size: *size, face: *face, text: text.clone() });
                }
            }
            cursor += line_height;
        }
        if set.rule {
            let y = cursor - line_height * 0.2 + Style::RULE_DROP;
            pages.last_mut().expect("there is always a page").marks.push(Mark::Rule { x1: style.margin, x2: style.margin + style.text_width(), y });
        }
    }
    let last_fill = ((cursor - style.margin) / (bottom - style.margin)).clamp(0.0, 1.0);
    Layout { style, pages, last_fill, unprintable: unprintable(blocks), broken_words: broken }
}

/// What the person or the bot asked for, before the layout is fitted.
#[derive(Clone, Copy, Debug)]
pub struct Request {
    pub family: Family,
    pub paper: Paper,
    /// The most pages wanted; `None` takes the fewest the content fits on at a readable size.
    pub pages: Option<usize>,
}

const BODY_SIZES: [f32; 4] = [11.0, 10.5, 10.0, 9.5];
const MARGINS: [f32; 3] = [54.0, 43.2, 36.0];
const SPACINGS: [f32; 3] = [1.0, 0.8, 0.65];

fn candidates(request: Request) -> impl Iterator<Item = Style> {
    BODY_SIZES.into_iter().flat_map(move |body| {
        MARGINS.into_iter().flat_map(move |margin| {
            SPACINGS.into_iter().map(move |spacing| Style { family: request.family, paper: request.paper, body, margin, spacing, line: 1.0 })
        })
    })
}

/// The most comfortable style that keeps the content within the page count, then the space
/// between blocks stretched so the last page has no large empty band.
pub fn fit(blocks: &[Block], request: Request) -> Layout {
    let tightest = candidates(request).last().expect("there are candidate styles");
    let fewest = lay_out(blocks, tightest).pages.len();
    let target = request.pages.unwrap_or(fewest).max(1);
    let chosen = candidates(request).map(|style| lay_out(blocks, style)).find(|layout| layout.pages.len() <= target);
    let Some(mut best) = chosen else { return lay_out(blocks, tightest) };
    if best.last_fill >= 0.9 {
        return best;
    }
    let pages = best.pages.len();
    for step in 1..=8 {
        let spacing = (best.style.spacing.max(1.0) + 0.1).min(1.5);
        let line = (1.0 + 0.0125 * step as f32).min(1.1);
        let looser = lay_out(blocks, Style { spacing, line, ..best.style });
        if looser.pages.len() != pages || looser.last_fill > 0.97 {
            break;
        }
        best = looser;
        if best.last_fill >= 0.9 {
            break;
        }
    }
    best
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::documents::markup::parse;

    fn resume(bullets: usize) -> Vec<Block> {
        let mut text = String::from("# Alex Smith\nalex@example.com | 0400 000 000\n\n## Experience\n### Data Analyst | 2023 – Present\n#### Acme | Sydney\n");
        for i in 0..bullets {
            text.push_str(&format!("- Built a reporting pipeline in SQL and Python that cut the weekly close by {i} hours for the finance team\n"));
        }
        parse(&text)
    }

    fn request(pages: Option<usize>) -> Request {
        Request { family: Family::Sans, paper: Paper::A4, pages }
    }

    fn texts(layout: &Layout) -> Vec<(f32, f32, String)> {
        layout.pages[0].marks.iter().filter_map(|m| if let Mark::Text { x, y, text, .. } = m { Some((*x, *y, text.clone())) } else { None }).collect()
    }

    #[test]
    fn widths_follow_the_font_metrics() {
        assert!((text_width(Family::Sans, Face::default(), "Hello", 10.0) - 22.78).abs() < 0.01);
        assert!(text_width(Family::Sans, Face { bold: true, italic: false }, "Hello", 10.0) > text_width(Family::Sans, Face::default(), "Hello", 10.0));
    }

    #[test]
    fn dates_sit_against_the_right_margin_and_lines_stay_inside_it() {
        let layout = lay_out(&resume(6), Style { family: Family::Sans, paper: Paper::A4, body: 10.0, margin: 50.0, spacing: 1.0, line: 1.0 });
        let right_edge = 595.28 - 50.0;
        let dates = texts(&layout).into_iter().find(|(_, _, t)| t == "Present").unwrap();
        assert!((dates.0 + text_width(Family::Sans, Face::default(), "Present", 10.0) - right_edge).abs() < 0.5, "{dates:?}");
        for page in &layout.pages {
            for mark in &page.marks {
                if let Mark::Text { x, size, face, text, .. } = mark {
                    assert!(x + text_width(Family::Sans, *face, text, *size) <= right_edge + 0.5, "{text}");
                }
            }
        }
    }

    #[test]
    fn a_short_resume_keeps_large_type_and_spreads_to_fill_its_page() {
        let layout = fit(&resume(8), request(None));
        assert_eq!(layout.pages.len(), 1);
        assert_eq!(layout.style.body, 11.0);
        assert!(layout.style.spacing > 1.0, "{:?}", layout.style);
    }

    #[test]
    fn a_long_resume_shrinks_to_the_pages_asked_for() {
        let blocks = resume(52);
        assert!(lay_out(&blocks, candidates(request(None)).next().unwrap()).pages.len() > 1);
        let layout = fit(&blocks, request(Some(1)));
        assert_eq!(layout.pages.len(), 1);
        assert!(layout.style.body < 11.0);
    }

    #[test]
    fn content_that_cannot_fit_is_laid_out_tight_on_more_pages() {
        let layout = fit(&resume(120), request(Some(1)));
        assert!(layout.pages.len() > 1);
        assert_eq!(layout.style.body, 9.5);
    }

    #[test]
    fn a_heading_never_ends_a_page() {
        let mut text = String::from("# A\n\n## One\n");
        text.push_str(&"- line of text\n".repeat(57));
        text.push_str("## Two\n- after\n");
        let layout = lay_out(&parse(&text), Style { family: Family::Sans, paper: Paper::A4, body: 11.0, margin: 54.0, spacing: 1.0, line: 1.0 });
        assert_eq!(layout.pages.len(), 2);
        let last_on_first = layout.pages[0].marks.iter().rev().find_map(|m| if let Mark::Text { text, .. } = m { Some(text.clone()) } else { None });
        assert_ne!(last_on_first.as_deref(), Some("Two"));
    }

    #[test]
    fn long_words_break_at_the_margin_and_are_reported() {
        let blocks = parse(&format!("{}\n", "x".repeat(400)));
        let layout = lay_out(&blocks, Style { family: Family::Sans, paper: Paper::A4, body: 10.0, margin: 54.0, spacing: 1.0, line: 1.0 });
        assert_eq!(layout.broken_words.len(), 1);
        assert!(texts(&layout).len() > 1);
    }
}
