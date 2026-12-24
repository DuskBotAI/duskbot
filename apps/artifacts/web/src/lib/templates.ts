import type { ArtifactFormat, ArtifactKind } from "./contract";

export interface Starter { key: string; title: string; kind: ArtifactKind; format: ArtifactFormat; blurb: string; content: string; lines?: string[] }

const BLANK_HTML = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>New page</title>
  <style>
    body { margin: 0; font: 16px/1.6 system-ui, sans-serif; display: grid; place-items: center; min-height: 100vh; }
  </style>
</head>
<body>
  <h1>Hello</h1>
</body>
</html>
`;

const BLANK_JSX = `import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);
  return (
    <main className="grid min-h-screen place-items-center">
      <button className="rounded-full bg-black px-5 py-2 text-white" onClick={() => setCount(count + 1)}>
        Clicked {count} times
      </button>
    </main>
  );
}
`;

export const BLANKS: Record<"doc" | "html" | "jsx", { title: string; kind: ArtifactKind; format: ArtifactFormat; content: string }> = {
  doc: { title: "Untitled document", kind: "doc", format: "pm", content: "" },
  html: { title: "Untitled page", kind: "app", format: "html", content: BLANK_HTML },
  jsx: { title: "Untitled app", kind: "app", format: "jsx", content: BLANK_JSX },
};

const MEETING = `# Meeting notes

**Date:**
**People:**

## What we decided
-

## Who does what
- [ ]

## Open questions
-
`;

const LANDING = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Coming soon</title>
  <style>
    body { margin: 0; font: 17px/1.6 system-ui, sans-serif; background: #f6f4ef; color: #1d1d1b; }
    main { max-width: 560px; margin: 18vh auto 0; padding: 0 24px; }
    h1 { font-size: 40px; line-height: 1.05; font-weight: 500; letter-spacing: -0.03em; margin: 0 0 12px; }
    form { display: flex; gap: 8px; margin-top: 28px; }
    input { flex: 1; padding: 12px 14px; border-radius: 10px; border: 1px solid #d8d4ca; font: inherit; }
    button { padding: 12px 18px; border-radius: 10px; border: 0; background: #1d1d1b; color: #fff; font: inherit; }
  </style>
</head>
<body>
  <main>
    <h1>Something new is on its way</h1>
    <p>Say what it is in one sentence, and what someone gets from it.</p>
    <form onsubmit="event.preventDefault(); this.innerHTML = '<p>Thanks. We will write when it opens.</p>'">
      <input type="email" placeholder="you@example.com" required>
      <button>Tell me</button>
    </form>
  </main>
</body>
</html>
`;

const BUDGET = `import { useState } from "react";

export default function Budget() {
  const [rows, setRows] = useState([
    { name: "Rent", amount: 1450 },
    { name: "Groceries", amount: 380 },
    { name: "Transport", amount: 96 },
  ]);
  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-2xl font-medium">This month</h1>
      {rows.map((r, i) => (
        <div key={i} className="mt-3 flex justify-between border-b pb-3">
          <span>{r.name}</span>
          <input
            type="number"
            className="w-24 text-right"
            value={r.amount}
            onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, amount: +e.target.value } : x)))}
          />
        </div>
      ))}
      <p className="mt-6 text-right text-xl">Total {total.toLocaleString()}</p>
    </main>
  );
}
`;

export const STARTERS: Starter[] = [
  { key: "meeting", title: "Meeting notes", kind: "doc", format: "pm", blurb: "Decisions, owners and open questions", content: MEETING,
    lines: ["Meeting notes", "Date:", "People:", "What we decided", "Who does what", "Open questions"] },
  { key: "landing", title: "Coming-soon page", kind: "app", format: "html", blurb: "One page with an email sign-up", content: LANDING },
  { key: "budget", title: "Budget tracker", kind: "app", format: "jsx", blurb: "A small React app you can edit", content: BUDGET },
];
