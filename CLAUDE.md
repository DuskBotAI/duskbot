# Building Silas

Follow pstack for any change to Silas beyond a small edit. It is a Claude Code
plugin. The `Skill` tool refuses most of its skills, so read them as files:

```sh
find ~/.claude/plugins/cache ~/.claude/plugins/synced -path "*/skills/poteto-mode/SKILL.md"
```

Read that file, then the playbook in `playbooks/` that fits the task, and follow
its steps. If nothing is found, say that pstack is not installed and carry on
with the rules below.

These rules win over pstack:

- Prove a change in the running app before calling it done. For a bug, reproduce
  it first.
- Test by hand, the way a person would use the feature, and A/B test the build
  with the change against the one without it. Report both results.
- Merge, release or deploy only when Hrithik has said so for that work. pstack's
  Shipping and Autopilot-full playbooks merge pull requests on their own.
- Use this repository's pull request template, not pstack's headings.

## Comments

Write a comment only for what the code cannot say: a license notice, a fact
forced by something outside this code (a vendor, OS, browser or protocol, with
its version), the doc comment of a public contract, a link to an upstream issue,
or a security invariant or known risk. Do not narrate the next line, restate a
name or record history. When our own code needs a paragraph to explain a
surprise, change the code instead. Never suppress a lint rule that guards
correctness.
