use silas_core::skills::{self, Skill};

/// Silas's own skills by slug, which is also what the name turns into: a bot's own skill of the
/// same name takes its place.
const PLAYBOOKS: [(&str, &str); 5] = [
    ("resume-document-generator", include_str!("resume-document-generator.md")),
    ("apply-for-a-job", include_str!("apply-for-a-job.md")),
    ("update-a-tracker", include_str!("update-a-tracker.md")),
    ("research-and-compare", include_str!("research-and-compare.md")),
    ("sort-the-inbox", include_str!("sort-the-inbox.md")),
];

pub fn all() -> Vec<Skill> {
    PLAYBOOKS.iter().map(|(slug, text)| skills::parse(slug, text)).collect()
}

/// A bot's own skills followed by the playbooks it hasn't replaced, for bots that can load them.
pub fn with_playbooks(mut own: Vec<Skill>) -> Vec<Skill> {
    let more: Vec<Skill> = all().into_iter().filter(|playbook| !own.iter().any(|skill| skill.slug == playbook.slug)).collect();
    own.extend(more);
    own
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_playbook_joins_unless_the_bot_has_its_own() {
        let own = Skill { slug: "update-a-tracker".into(), name: "Mine".into(), ..Skill::default() };
        let skills = with_playbooks(vec![own.clone()]);
        assert_eq!(skills.len(), PLAYBOOKS.len());
        assert_eq!(skills[0], own);
        assert_eq!(skills.iter().filter(|skill| skill.slug == own.slug).count(), 1);
    }

    #[test]
    fn every_playbook_says_when_to_use_it_ends_in_a_check_and_can_be_replaced_by_name() {
        for skill in all() {
            assert_eq!(skills::sanitize_slug(&skill.name), skill.slug);
            assert!(!skill.description.is_empty() && skill.description.len() <= 240, "{}", skill.slug);
            assert!(skill.body.contains("report_check"), "{}", skill.slug);
        }
    }
}
