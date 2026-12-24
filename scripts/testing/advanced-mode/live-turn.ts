// The scripted turn the advanced mode live recordings play through the fake engine: each tool held long enough to be
// seen running (ms), with a search, a page, reads, a failed command, a line between steps, an edit and a passing run.
export const LIVE_TURN_REPLY = "Fixed the greeting and all 4 tests pass. Python 3.14 makes deferred annotations the default, so the __future__ import in src/app.py can go.";

const RESULTS = "1. Python 3.14 release notes\nhttps://docs.python.org/3.14/whatsnew/3.14.html\n2. What's new in Python 3.14 - Real Python\nhttps://realpython.com/python314-new-features/\n3. Python 3.14 is out - The Register\nhttps://www.theregister.com/2026/10/07/python_314/";
export const LIVE_TURN_SCRIPT = [
  { text: "On it. Checking what changed in 3.14 first." },
  { tool: { name: "WebSearch", input: { query: "python 3.14 release notes free threading" }, output: RESULTS, ms: 1400 } },
  { tool: { name: "WebFetch", input: { url: "https://docs.python.org/3.14/whatsnew/3.14.html", prompt: "breaking changes" }, output: "Free-threaded build is supported. Deferred annotations are the default.", ms: 1100 } },
  { tool: { name: "Grep", input: { pattern: "from __future__ import annotations", path: "src" }, output: "Found 2 files\nsrc/app.py\nsrc/models.py", ms: 400 } },
  { tool: { name: "Read", input: { file_path: "/Users/ada/proj/src/app.py" }, output: "     1→from __future__ import annotations\n     2→print('hi')", ms: 300 } },
  { tool: { name: "Bash", input: { command: "pytest -q", description: "Run the tests" }, ok: false, output: "FAILED tests/test_app.py::test_greet - AssertionError\n1 failed, 3 passed in 0.41s", ms: 2400 } },
  { text: "One test fails on the greeting. Fixing it." },
  { tool: { name: "Edit", input: { file_path: "/Users/ada/proj/src/app.py", old_string: "print('hi')", new_string: "print('hello world')" }, output: "updated", ms: 300 } },
  { tool: { name: "Bash", input: { command: "pytest -q", description: "Run the tests again" }, output: "4 passed in 0.38s", ms: 2600 } },
  { text: LIVE_TURN_REPLY },
];

