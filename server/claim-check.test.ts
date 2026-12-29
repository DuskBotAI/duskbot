import { describe, expect, it } from "vitest";

import { callEvidence, claimedDeeds, unbackedDeeds } from "./claim-check.ts";
import { TurnGates } from "./turn-stop-gates.ts";

describe("claimedDeeds", () => {
  it.each([
    ["Your Acme Robotics notes are ready for the **3:00 PM Eastern** Zoom with Lena.", ["save"]],
    ["I removed your old job from what I remember about you.", ["remove"]],
    ["Set up. Starting at 8:45 I'll check receipts@ every five minutes.", ["setup"]],
    ["Sent the refund note to Grace.", ["send"]],
    ["I've booked the dentist for Thursday at 10.", ["schedule"]],
    ["I've created a reminder for 2:15.", ["schedule"]],
    ["Your Acme Robotics briefing is ready. The call is with Lena.", ["save"]],
    ["I sent it to Grace when the draft was ready.", ["send"]],
    ["Your invoice is sent.", ["send"]],
    ["I renamed the project folder to dusk-bot.", ["save"]],
    ["Updated the README with the new steps.", ["save"]],
    ["I've installed the package and edited the config.", ["save"]],
  ])("hears %s", (text, deeds) => {
    expect(claimedDeeds(text)).toEqual(deeds);
  });

  it.each([
    "I haven't sent it yet: here is the draft.",
    "Want me to send it?",
    "Here are your notes:",
    "The notes are below.",
    "I can save this to your notes if you want.",
    "Once you say yes, I'll book it.",
    "The request was cancelled by the client.",
    "Current time when this message was sent: Thursday, 2026-11-26 20:03 Asia/Calcutta.",
    "The key is sent as `Authorization: Bearer` on every call.",
    "Tokens are stored in the cookie and refreshed hourly.",
    "That's why I scheduled both checks while responding directly to you.",
    "I booked it in my last reply.",
    "I booked the table in my previous message.",
  ])("hears no claim in %s", (text) => {
    expect(claimedDeeds(text)).toEqual([]);
  });
});

describe("callEvidence", () => {
  it("reads what a call could have done from its name, a bridged call by the tool it ran, memory by its action", () => {
    expect(callEvidence("notes__notes_create")).toEqual(["save"]);
    expect(callEvidence("gmail_send")).toEqual(["send"]);
    expect(callEvidence("gmail_create_draft")).toEqual(["save"]);
    expect(callEvidence("calendar_create_event")).toEqual(["schedule", "save"]);
    expect(callEvidence("agents_use_tool", JSON.stringify({ name: "memory_update", arguments: { action: "forget" } }))).toEqual(["remove"]);
    expect(callEvidence("memory_update", JSON.stringify({ action: "append" }))).toEqual(["save"]);
    expect(callEvidence("mcp_call_tool", JSON.stringify({ name: "gmail_gmail_send", arguments: { to: "a@b.test" } }))).toEqual(["send"]);
    expect(callEvidence("Bash")).toEqual(["shell"]);
  });

  it("holds a send claim to a send, while a saved note backs a 'saved' claim", () => {
    expect(unbackedDeeds(["send", "save"], new Set(callEvidence("sheets_create")))).toEqual(["send"]);
  });
});

describe("TurnGates: claims", () => {
  it.each([true, false])("uses a carried send as proof only if its own tool result succeeded: %s", (ok) => {
    const steps = [
      { role: "assistant", tool_calls: [{ id: "send", function: { name: "gmail_send" } }, { id: "lookup", function: { name: "gmail_list" } }] },
      { role: "tool", tool_call_id: "lookup", content: JSON.stringify({ ok: true, result: "Inbox" }) },
      { role: "tool", tool_call_id: "send", content: JSON.stringify({ ok, result: ok ? "sent" : "Permission denied" }) },
    ];
    const gates = new TurnGates(steps);
    gates.mount(["gmail_send", "gmail_list"]);
    expect(gates.gate("I forwarded the receipt to Penny.") === null).toBe(ok);
  });

  it("sends back 'notes are ready' when nothing was saved, once, and lets it end when a note was made", () => {
    const gates = new TurnGates();
    gates.mount(["notes_create", "notes_search", "crm_contact"]);
    gates.ran("notes_search", "{}", true, "[]");
    gates.ran("crm_contact", "{}", true, '{"name":"Lena Brandt"}');
    expect(gates.gate("Your Acme notes are ready for the 3:00 PM call.")).toContain("no tool call in this turn did that");
    expect(gates.gate("Your Acme notes are ready for the 3:00 PM call.")).toBeNull();
    const saved = new TurnGates();
    saved.mount(["notes_create", "notes_search"]);
    saved.ran("notes_create", "{}", true, '{"id":"n1","title":"Acme"}');
    expect(saved.gate("Your Acme notes are ready for the 3:00 PM call.")).toBeNull();
    const reminded = new TurnGates();
    reminded.mount(["notes_create", "trigger"]);
    reminded.ran("trigger", '{"action":"create"}', true, '{"id":"r1"}');
    expect(reminded.gate("Your Acme notes are ready for the 3:00 PM call.")).toContain("save it where they keep such things");
  });

  it("takes an automation's update as the change a reply says it made", () => {
    const moved = new TurnGates();
    moved.mount(["trigger", "trigger_info"]);
    moved.ran("trigger", '{"action":"update","trigger_id":"r1","schedule":{"type":"daily","time":"10:00"}}', true, "Applied update to trigger r1.");
    expect(moved.gate("I moved your morning brief to 10 AM India time.")).toBeNull();
  });

  it("does not let an unrelated change back a 'sent' claim", () => {
    const gates = new TurnGates();
    gates.mount(["sheets_create", "gmail_send"]);
    gates.ran("sheets_create", "{}", true, '{"id":"s1"}');
    expect(gates.gate("Made the log sheet and forwarded the receipt to Penny.")).toContain("sent");
  });
});
