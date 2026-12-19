use silas_core::about_you::{self, AboutYou};
use silas_core::memory::{self, MemoryNote};
use silas_core::skills::{self, Skill};

pub const MEMORY_BYTES: usize = 6 * 1024;
pub const ABOUT_YOU_BYTES: usize = 4 * 1024;
pub const INLINE_SKILL_BYTES: usize = 12 * 1024;

/// How the bot reaches its skills: by name through `load_skill`, or as full text when its
/// connection has no tools.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SkillAccess {
    Tools,
    Inline,
}

/// The bot's instructions, then what the person told Silas about themselves, then the bot's memory
/// notes, then its skills.
pub fn system_prompt(instructions: &str, about: &AboutYou, notes: &[MemoryNote], skills: &[Skill], access: SkillAccess) -> String {
    let skills_block = match access {
        SkillAccess::Tools => skills::catalog(skills),
        SkillAccess::Inline => inline_skills(skills, INLINE_SKILL_BYTES),
    };
    [
        instructions.trim().to_owned(),
        about_you::prompt_block(about, ABOUT_YOU_BYTES),
        memory::prompt_block(notes, MEMORY_BYTES),
        skills_block,
    ]
        .into_iter()
        .map(|part| part.trim().to_owned())
        .filter(|part| !part.is_empty())
        .collect::<Vec<_>>()
        .join("\n\n")
}

fn inline_skills(skills: &[Skill], max_bytes: usize) -> String {
    if skills.is_empty() {
        return String::new();
    }
    let mut text = String::from("Skills (follow the one that fits the task):");
    let mut left_out = Vec::new();
    for skill in skills {
        let section = format!("\n\n### {}\n{}\n\n{}", skill.name, skill.description, skill.body.trim());
        if text.len() + section.len() <= max_bytes {
            text.push_str(&section);
        } else {
            left_out.push(skill.name.as_str());
        }
    }
    if !left_out.is_empty() {
        text.push_str(&format!("\n\nSkills left out for length: {}.", left_out.join(", ")));
    }
    text
}

#[cfg(test)]
mod tests {
    use super::*;

    fn skill(name: &str, body: &str) -> Skill {
        Skill { slug: skills::sanitize_slug(name), name: name.into(), description: format!("Use for {name}."), body: body.into() }
    }

    fn note(title: &str, body: &str) -> MemoryNote {
        MemoryNote { id: format!("id-{title}"), bot_id: "bot".into(), title: title.into(), body: body.into(), ..MemoryNote::default() }
    }

    #[test]
    fn tool_bots_get_instructions_memory_and_a_skill_catalog_in_that_order() {
        let notes = [note("Home", "Lives in Winnipeg")];
        let skills = [skill("Weekly review", "SECRET STEPS")];
        let prompt = system_prompt("  Be brief.  ", &AboutYou::default(), &notes, &skills, SkillAccess::Tools);
        let instructions = prompt.find("Be brief.").unwrap();
        let memory = prompt.find("Lives in Winnipeg").unwrap();
        let catalog = prompt.find("Weekly review").unwrap();
        assert!(instructions == 0 && instructions < memory && memory < catalog);
        assert!(prompt.contains("load_skill"));
        assert!(!prompt.contains("SECRET STEPS"), "tool bots load skill bodies on demand");
    }

    #[test]
    fn bots_without_tools_get_skill_bodies_within_the_budget() {
        let skills = [skill("Short", "Do the short thing."), skill("Huge", &"x".repeat(INLINE_SKILL_BYTES))];
        let prompt = system_prompt("Hi", &AboutYou::default(), &[], &skills, SkillAccess::Inline);
        assert!(prompt.contains("Do the short thing."));
        assert!(!prompt.contains("xxxx"));
        assert!(prompt.contains("left out for length: Huge"));
        assert!(!prompt.contains("load_skill"));
    }

    #[test]
    fn what_the_person_told_silas_comes_between_instructions_and_memory() {
        let about = AboutYou {
            sections: vec![about_you::AboutSection { title: "Basics".into(), facts: vec!["Name: Hrithik".into()] }],
        };
        let prompt = system_prompt("Be brief.", &about, &[note("Home", "Lives in Pune")], &[], SkillAccess::Tools);
        let instructions = prompt.find("Be brief.").unwrap();
        let fact = prompt.find("Name: Hrithik").unwrap();
        let memory = prompt.find("Lives in Pune").unwrap();
        assert!(instructions < fact && fact < memory);
    }

    #[test]
    fn empty_parts_leave_no_gaps() {
        assert_eq!(system_prompt("Only this.", &AboutYou::default(), &[], &[], SkillAccess::Tools), "Only this.");
        assert_eq!(system_prompt("", &AboutYou::default(), &[], &[], SkillAccess::Inline), "");
    }
}
