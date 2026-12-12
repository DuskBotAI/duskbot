import Foundation

/// The chat's working-line words for what a bot is doing now, in English (shared/step-words.ts, src/lib/live-step-words.ts,
/// src/lib/friendly-activity.ts, src/lib/working-mood.ts). A step names its file or site only when the name cannot be or
/// hold a credential.
public enum StatusWords {
  /// What a command is for.
  public enum CommandKind: String, Sendable, Hashable, CaseIterable {
    case tests, install, check, build, start, git, files
  }

  /// How the working mascot carries itself.
  public enum Mood: String, Sendable, Hashable, CaseIterable {
    case thinking, writing, replying, searching, browsing, running, reading, waiting, error, done
  }

  /// The line to show and the mood it stands for.
  public struct Line: Sendable, Hashable {
    public var text: String
    public var mood: Mood
    /// True when the words name the step itself ("Editing App.swift"), not just its kind.
    public var specific: Bool
  }

  static let nameMax = 32

  private static func isOpaque(_ text: String) -> Bool {
    text.lowercased().contains("«redacted") || text.firstMatch(of: /[A-Za-z0-9+\/_-]{24,}/) != nil || text.firstMatch(of: /(?i)[0-9a-f]{16,}/) != nil
  }

  private static func isPrivateFile(_ name: String) -> Bool {
    let lower = name.lowercased()
    if lower.hasPrefix(".env") || lower.firstMatch(of: /\.(?:pem|key|p12|pfx|keystore|kdbx|gpg|asc)$/) != nil { return true }
    if lower.firstMatch(of: /^id_(?:rsa|dsa|ecdsa|ed25519)/) != nil { return true }
    if ["credential", "secret", "token", "password", "passwd"].contains(where: lower.contains) { return true }
    return [".npmrc", ".netrc", ".pgpass"].contains(lower)
  }

  /// A file or program name the line may say, or nil.
  public static func sayableName(_ name: String?) -> String? {
    guard let name else { return nil }
    let clean = String(String.UnicodeScalarView(name.unicodeScalars.filter { $0.properties.generalCategory != .control })).trimmingCharacters(in: .whitespacesAndNewlines)
    guard !clean.isEmpty, clean.count <= nameMax, !isOpaque(clean), !isPrivateFile(clean), clean.firstMatch(of: /[\\\/\s]/) == nil else { return nil }
    return clean
  }

  /// A bare host name the line may say ("ikea.com"), or nil.
  public static func sayableSite(_ site: String?) -> String? {
    guard let site else { return nil }
    var lower = site.lowercased()
    if lower.hasPrefix("www.") { lower.removeFirst(4) }
    guard let name = sayableName(lower), name.wholeMatch(of: /(?:[a-z0-9-]+\.)+[a-z]{2,}/) != nil else { return nil }
    return name
  }

  private static func stripRunner(_ target: String) -> String {
    let trimmed = target.trimmingCharacters(in: .whitespacesAndNewlines)
    if let match = trimmed.prefixMatch(of: /(?i)(?:npx|pnpx|bunx|uvx|(?:npm|pnpm|yarn) (?:exec|dlx))\s+/) { return String(trimmed[match.range.upperBound...]) }
    return trimmed
  }

  /// What a command is for, from its step target ("pnpm test", "git status", "ls src").
  public static func commandKind(_ target: String?) -> CommandKind? {
    guard let target else { return nil }
    let said = stripRunner(target)
    guard !said.isEmpty else { return nil }
    let runner = "(?:npm|pnpm|yarn|bun|deno)"
    let patterns: [(String, CommandKind)] = [
      ("^(?:\(runner)(?: run)? (?:test|tests|spec)\\b|(?:cargo|go|dotnet|swift|flutter|mix|mvn|gradle|make|rake) test\\b|(?:vitest|jest|pytest|mocha|ava|rspec|phpunit|playwright|cypress|tox|nox)\\b|[\\w.-]+\\.(?:test|spec)\\.[cm]?[jt]sx?$|test_[\\w-]*\\.py$)", .tests),
      ("^(?:\(runner) (?:install|i|ci|add)\\b|(?:pip3?|uv|poetry|pipx|gem|brew|apt|apt-get|dnf|yum|apk|cargo|go) (?:install|add|get|sync)\\b|(?:npm|pnpm|yarn|bun|uv|poetry)$)", .install),
      ("^(?:\(runner)(?: run)? (?:lint|typecheck|check|format)\\b|(?:eslint|oxlint|biome|prettier|ruff|mypy|pyright|tsc|flake8|black)\\b|cargo (?:clippy|check)\\b)", .check),
      ("^(?:\(runner)(?: run)? build\\b|(?:cargo|go|dotnet|swift|gradle|mvn) build\\b|make\\b|webpack\\b|xcodebuild\\b|vite build\\b|next build\\b)", .build),
      ("^(?:\(runner)(?: run)? (?:dev|start|serve|preview)\\b|(?:uvicorn|flask|http-server|serve)\\b|vite$|next dev\\b)", .start),
      ("^(?:git|gh)\\b", .git),
      ("^(?:sed|cat|head|tail|less|rg|grep|ag|ls|find|fd|nl|wc|jq|tree|stat|file|du|pwd)\\b", .files),
    ]
    for (pattern, kind) in patterns {
      if let regex = try? Regex(pattern).ignoresCase(), said.firstMatch(of: regex) != nil { return kind }
    }
    return nil
  }

  /// A command's own name when nothing plainer fits: a script or program, or the site a downloader reads.
  public static func commandName(_ target: String?) -> (program: String?, site: String?)? {
    guard let target else { return nil }
    let parts = stripRunner(target).split(whereSeparator: \.isWhitespace)
    guard let program = parts.first.map(String.init), !isOpaque(target) else { return nil }
    if program.wholeMatch(of: /(?i)curl|wget|http|xh/) != nil {
      return sayableSite(parts.dropFirst().first.map(String.init)).map { (nil, $0) }
    }
    guard let name = sayableName(program), name.wholeMatch(of: /[A-Za-z][\w+.-]*/) != nil else { return nil }
    return (name, nil)
  }

  /// A command in plain words ("Running tests", "Running scrape.py", "Reading example.com").
  public static func commandWords(_ target: String?) -> String? {
    if let kind = commandKind(target) {
      switch kind {
      case .tests: return "Running tests"
      case .install: return "Installing packages"
      case .check: return "Checking the code"
      case .build: return "Building the app"
      case .start: return "Starting the app"
      case .git: return "Using git"
      case .files: return "Looking through files"
      }
    }
    guard let named = commandName(target) else { return nil }
    if let site = named.site { return "Reading \(site)" }
    return named.program.map { "Running \($0)" }
  }

  private static func toolName(_ name: String?) -> String {
    guard let name else { return "" }
    if let match = name.prefixMatch(of: /mcp__[^_]+(?:-[^_]+)*__/) { return String(name[match.range.upperBound...]) }
    return name
  }

  private static func isBrowser(_ tool: String?) -> Bool {
    guard let tool else { return false }
    let short = toolName(tool)
    let words = /(?i)(?:^|_)(?:browser|playwright|puppeteer|navigate|open_url|goto|click|hover|fill|type|press_key|select_option|scroll|snapshot|screenshot)(?:_|$)/
    return short.firstMatch(of: words) != nil || tool.prefixMatch(of: /(?i)mcp__(?:playwright|puppeteer|browser)/) != nil
  }

  /// The words for one step, specific to it ("Editing App.swift", "Reading 3 pages"), or nil when it has nothing safe and
  /// plain to say. `calls`: the running turn's earlier steps, for counts and whether the browser is already open.
  public static func stepWords(_ step: TurnProgress, calls: [TurnProgress] = []) -> String? {
    let target = step.file ?? step.target
    if isBrowser(step.tool) {
      if step.activity == "fetch", let site = sayableSite(target), toolName(step.tool).firstMatch(of: /(?i)(?:^|_)(?:navigate|open_url|goto|browser_open)(?:_|$)/) != nil {
        return "Opening \(site)"
      }
      let earlier = calls.prefix { $0.itemId != step.itemId || step.itemId == nil }.contains { isBrowser($0.tool) }
      return earlier ? nil : "Opening the browser"
    }
    switch step.activity {
    case "command": return commandWords(step.target)
    case "web": return "Searching the web"
    case "fetch":
      var pages = Set(calls.filter { $0.activity == "fetch" && !isBrowser($0.tool) }.compactMap(\.itemId))
      if let itemId = step.itemId { pages.insert(itemId) }
      if pages.count > 1 { return "Reading \(pages.count) pages" }
      return sayableSite(step.target).map { "Reading \($0)" }
    case "write": return sayableName(target).map { "Writing \($0)" }
    case "edit": return sayableName(target).map { "Editing \($0)" }
    case "read": return sayableName(target).map { "Reading \($0)" }
    default: return nil
    }
  }

  private static func named(_ tool: String, _ words: [String]) -> Bool {
    let pattern = "(?:^|[_\\W])(?:\(words.joined(separator: "|")))(?:$|[_\\W])"
    return (try? Regex(pattern).ignoresCase()).map { tool.firstMatch(of: $0) != nil } ?? false
  }

  /// A step's plain words by its kind, when nothing specific is safe to say, and the mood they stand for.
  static func kindWords(_ step: TurnProgress) -> (String, Mood) {
    let tool = toolName(step.tool)
    if !tool.isEmpty {
      if named(tool, ["remember", "recall", "memory", "memories"]) { return ("Remembering", .thinking) }
      if named(tool, ["fill", "form", "select_option"]) { return ("Filling a form", .writing) }
      if named(tool, ["type", "keypress", "press_key"]) { return ("Typing", .writing) }
      if named(tool, ["click", "hover", "drag"]) { return ("Clicking", .browsing) }
      if named(tool, ["navigate", "open_url", "goto"]) { return ("Opening a page", .browsing) }
      if named(tool, ["screenshot", "screen_capture"]) { return ("Looking at the screen", .browsing) }
      if named(tool, ["scroll", "browse", "browser"]) { return ("Browsing", .browsing) }
    }
    switch step.activity {
    case "command": return ("Running a command", .running)
    case "web": return ("Searching", .searching)
    case "fetch": return ("Reading", .browsing)
    case "read", "search": return ("Checking files", .reading)
    case "edit": return ("Editing files", .writing)
    case "write":
      let file = step.file ?? step.target ?? ""
      return file.firstMatch(of: /(?i)\.(?:[cm]?[jt]sx?|py|rb|go|rs|java|kt|swift|c|cc|cpp|h|hpp|cs|php|sh|sql|vue|svelte|css|scss|html?)$/) != nil ? ("Writing code", .writing) : ("Saving", .writing)
    default: return ("Working", .thinking)
    }
  }

  private static func mood(forSpecific step: TurnProgress) -> Mood {
    if isBrowser(step.tool) { return .browsing }
    switch step.activity {
    case "command": return .running
    case "web": return .searching
    case "fetch": return .browsing
    case "read": return .reading
    case "write", "edit": return .writing
    default: return .thinking
    }
  }

  /// The working line for a running turn: the bot's own words (`set_status` label) first, then the step's own words,
  /// then plain words for its kind; "Writing" while the reply streams, "Thinking" otherwise. Nil when the turn ended.
  public static func line(for turn: TurnLive?, calls: [TurnProgress] = []) -> Line? {
    guard let turn, !turn.ended else { return nil }
    if let label = turn.label?.trimmingCharacters(in: .whitespacesAndNewlines), !label.isEmpty {
      let mood: Mood = if case .step(let step) = turn.status { mood(forSpecific: step) } else if turn.status == .reply { .replying } else { .thinking }
      return Line(text: String(label.prefix(40)), mood: mood, specific: true)
    }
    switch turn.status {
    case .reply: return Line(text: "Writing", mood: .replying, specific: false)
    case .thinking, nil: return Line(text: "Thinking", mood: .thinking, specific: false)
    case .step(let step):
      if let words = stepWords(step, calls: calls) { return Line(text: words, mood: mood(forSpecific: step), specific: true) }
      let (words, mood) = kindWords(step)
      return Line(text: words, mood: mood, specific: false)
    }
  }
}
