import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { inviteLink, lastSeenLabel, linkStaysOnThisComputer, mergePeople, PeopleTable, type Person } from "./PeopleSection";

describe("people helpers", () => {
  it("builds an invite link that opens the sign-in page with the address filled in", () => {
    expect(inviteLink("https://acme.agentada.cc/", "Bob@Acme.test")).toBe("https://acme.agentada.cc/pair?email=Bob%40Acme.test");
    expect(inviteLink("https://acme.agentada.cc", "@acme.test")).toBe("https://acme.agentada.cc/pair");
  });

  it("knows a link on a loopback address opens only on this computer", () => {
    for (const base of ["http://127.0.0.1:5178", "http://localhost:8799", "http://[::1]:8799", "http://app.localhost"]) expect(linkStaysOnThisComputer(base), base).toBe(true);
    for (const base of ["https://acme.agentada.cc", "http://192.168.1.20:8799", "https://my-mac.tail1234.ts.net", "https://127.example.com", "not a url"]) expect(linkStaysOnThisComputer(base), base).toBe(false);
  });

  it("joins the sign-in list with devices and this month's usage, by address", () => {
    const people = mergePeople(
      { admins: ["Ada@Example.test"], members: ["bob@acme.test", "@acme.test", "ada@example.test"] },
      [
        { email: "ada@example.test", lastSeenAt: 1_000 },
        { email: "ADA@example.test", lastSeenAt: 5_000 },
        { label: "phone", lastSeenAt: 9_000 } as { email?: string; lastSeenAt: number },
      ],
      [{ key: "user:ada@example.test", turns: 12, costUsd: 3.5 }, { key: "owner", turns: 1, costUsd: 0.1 }],
    );
    expect(people).toEqual([
      { entry: "ada@example.test", role: "admin", isDomain: false, lastSeenAt: 5_000, devices: 2, turns: 12, costUsd: 3.5 },
      { entry: "bob@acme.test", role: "member", isDomain: false, lastSeenAt: null, devices: 0, turns: 0, costUsd: null },
      { entry: "@acme.test", role: "member", isDomain: true, lastSeenAt: null, devices: 0, turns: 0, costUsd: null },
    ]);
    const estimated = mergePeople({ admins: ["ada@example.test"], members: [] }, [], [{ key: "user:ada@example.test", turns: 2, costUsd: 1.5, estimatedUsd: 0.5 }]);
    expect(estimated[0]).toMatchObject({ costUsd: 1.5, estimated: true });
    expect(renderToStaticMarkup(createElement(PeopleTable, { people: estimated, busy: false, onRole() {}, onRemove() {}, onLink() {} }))).toContain("~$1.50");
    expect(lastSeenLabel(null)).toBe("Never");
    expect(lastSeenLabel(Date.now() - 60_000)).toBe("Today");
    expect(lastSeenLabel(new Date(2026, 8, 1, 12).getTime(), new Date(2026, 8, 10, 12).getTime())).toBe("2026-09-01");
  });
  it("reads last seen by the viewer's own calendar day, so yesterday stops being Today at their midnight", () => {
    const seen = new Date(2026, 8, 9, 23, 55).getTime();
    expect(lastSeenLabel(seen, new Date(2026, 8, 9, 23, 59).getTime())).toBe("Today");
    expect(lastSeenLabel(seen, new Date(2026, 8, 10, 0, 5).getTime())).toBe("2026-09-09");
    expect(lastSeenLabel(new Date(2026, 8, 10, 0, 30).getTime(), new Date(2026, 8, 10, 23, 0).getTime())).toBe("Today");
  });
  it("uses the local date where it differs from the UTC one, on both sides of local midnight", () => {
    const zone = process.env.TZ;
    process.env.TZ = "Asia/Kolkata";
    try {
      expect(lastSeenLabel(Date.parse("2026-09-09T23:30:00Z"), Date.parse("2026-09-10T00:30:00Z"))).toBe("Today");
      expect(lastSeenLabel(Date.parse("2026-09-09T18:25:00Z"), Date.parse("2026-09-09T18:35:00Z"))).toBe("2026-09-09");
    } finally {
      if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
    }
  });
});

describe("people table", () => {
  const people: Person[] = [
    { entry: "ada@example.test", role: "admin", isDomain: false, lastSeenAt: null, devices: 2, turns: 12, costUsd: 3.5 },
    { entry: "@acme.test", role: "member", isDomain: true, lastSeenAt: null, devices: 0, turns: 0, costUsd: null },
  ];
  const noop = () => {};

  it("shows role chips, devices, spend, and the actions that fit each row", () => {
    const html = renderToStaticMarkup(createElement(PeopleTable, { people, busy: false, onRole: noop, onRemove: noop, onLink: noop }));
    expect(html).toContain("ada@example.test");
    expect(html).toContain("Admin");
    expect(html).toContain("2 device(s)");
    expect(html).toContain("$3.50");
    expect(html).toContain("Never");
    expect(html).toContain("Everyone at acme.test");
    expect(html).toContain(">Make user<");
    expect(html).toContain(">Make admin<");
    expect(html).toContain(">Remove<");
    expect(html).toContain('aria-label="Invite link"');
    expect(html).not.toContain("<table");
  });

  it("says so when nobody is on the list", () => {
    expect(renderToStaticMarkup(createElement(PeopleTable, { people: [], busy: false, onRole: noop, onRemove: noop, onLink: noop }))).toContain("Nobody yet");
  });
});
