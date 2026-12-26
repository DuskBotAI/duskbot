import Foundation

/// What a bot waits on the person for: a permission (allow or not) or a question (a choice, their own words, or both).
/// A port of the web chat's cards (PendingApproval.tsx, QuestionCard.tsx, ReviewCards.tsx), words included.
public struct AskCard: Sendable, Hashable, Identifiable {
  public enum Ask: Sendable, Hashable {
    case permission(Permission)
    case questions([AskQuestion])
  }

  /// How a card that waits on nobody any more ended.
  public enum Ending: Sendable, Hashable {
    /// One quiet line: what was asked and what came of it.
    case line(String)
    /// A question stays with only its answer.
    case answered(question: String, answer: String)
  }

  public var requestId: String
  /// The room member that asks; nil in a bot's own chat.
  public var askerId: String?
  public var ask: Ask
  /// A provider's own question set, whose answer names each question; a plain card takes the bare words.
  public var isStructured: Bool
  /// Nil while the card waits.
  public var ending: Ending?
  public var id: String { requestId }
  public var isWaiting: Bool { ending == nil }

  /// The card a stored row holds; nil for any other row, and for cards of older kinds nothing can answer.
  public init?(_ message: WireMessage, botName: String) {
    guard message.kind == "options", let card = message.card, let requestId = words(card["requestId"]) else { return nil }
    self.requestId = requestId
    askerId = message.from?["botId"]?.stringValue
    isStructured = card["questionRequest"].isTruthy
    let name = message.from?["name"]?.stringValue ?? botName
    if words(card["tool"]) == nil {
      let questions = Self.questions(card)
      guard !questions.isEmpty else { return nil }
      ask = .questions(questions)
      ending = Self.questionEnding(card, questions)
    } else if let tool = words(card["tool"]) {
      let permission = Permission(card, tool: tool, name: name)
      ask = .permission(permission)
      ending = Self.permissionEnding(card, permission)
    } else {
      return nil
    }
  }

  /// `message` holds a card that waits on the person.
  public static func waits(_ message: WireMessage) -> Bool {
    message.kind == "options" && AskCard(message, botName: "")?.isWaiting == true
  }

  private static func questions(_ card: JSONValue) -> [AskQuestion] {
    let asked = (card["questionRequest"]?["questions"]?.arrayValue ?? []).compactMap(AskQuestion.init)
    if !asked.isEmpty { return asked }
    if let access = card["accessRequest"], let who = words(access["name"]), let bot = words(access["botName"]) {
      return [AskQuestion(question: "\(who) asks to chat with \(bot). Allow lets them chat with it and start their own conversations.",
                          options: (card["options"]?.arrayValue ?? []).compactMap { words($0).map { AskQuestion.Option(label: $0) } }, takesWords: false)]
    }
    guard let line = words(card["subtitle"]) ?? words(card["title"]) else { return [] }
    let options = (card["options"]?.arrayValue ?? []).compactMap { words($0).map { AskQuestion.Option(label: $0) } }
    return [AskQuestion(question: line, options: options, takesWords: !card["fixedOptions"].isTruthy)]
  }

  private static func questionEnding(_ card: JSONValue, _ questions: [AskQuestion]) -> Ending? {
    if card["stopped"].isTruthy { return .line("Stopped before you answered") }
    if card["expired"].isTruthy { return .line("Expired before anyone answered") }
    guard card["answered"].isTruthy || card["dismissed"].isTruthy else { return nil }
    if let answer = words(card["answeredText"]) {
      let shown = AskQuestion.shown(answer)
      if card["answeredBy"]?["kind"]?.stringValue == "bot", let bot = words(card["answeredBy"]?["name"]) { return .line("Picked by \(bot): \(shown)") }
      return .answered(question: questions.count == 1 ? questions[0].question : "Answered", answer: shown)
    }
    return .line(card["answered"]?.stringValue == "answer" ? "Answered" : "Closed without an answer")
  }

  private static func permissionEnding(_ card: JSONValue, _ permission: Permission) -> Ending? {
    let answered = card["answered"]?.stringValue ?? ""
    let applies = permission.kind != .tool
    let review = permission.review != nil || permission.buys
    // a routine change applies on its own; only one that sets a script check ever waits for a Confirm
    let stale = card["routineRequest"].isTruthy && answered.isEmpty && !setsScript(card["routineRequest"]?["operation"])
    func line(_ outcome: String) -> Ending { .line("\(permission.short) · \(outcome)") }
    if card["stopped"].isTruthy { return line("Stopped") }
    if card["expired"].isTruthy || stale || answered == "unavailable" {
      if review { return .line(permission.buys ? "Not answered in time, nothing was bought" : "Not answered in time, not sent") }
      return line(applies ? "Expired. Ask for a fresh proposal." : "No answer in time. It did not run")
    }
    guard !answered.isEmpty else { return card["dismissed"].isTruthy ? line("Cancelled") : nil }
    let allowed = answered == "allow"
    if permission.buys { return .line(allowed ? "You confirmed this purchase" : "Cancelled, nothing was bought") }
    switch permission.review {
    case .email: return .line(allowed ? "Email sent" : "Email not sent")
    case .message(_, _, _, let post, _, _, _): return .line(post ? (allowed ? "Posted" : "Not posted") : (allowed ? "Message sent" : "Message not sent"))
    case .purchase, nil: break
    }
    if card["undone"].isTruthy { return line("Undone") }
    return line(allowed ? "Allowed" : applies ? "Cancelled" : "Denied")
  }

  static func setsScript(_ operation: JSONValue?) -> Bool {
    let holder = switch operation?["action"]?.stringValue {
    case "create": operation?["routine"]
    case "update": operation?["changes"]
    default: JSONValue?.none
    }
    return holder?["probe"]?["kind"]?.stringValue == "script"
  }
}

extension AskCard {
  /// A permission card: what the bot wants to do, and the answers it takes.
  public struct Permission: Sendable, Hashable {
    /// Which of the card's own buttons it carries.
    public enum Kind: Sendable, Hashable { case tool, skill, change, titled }

    /// "Always allow" in the form this card offers it.
    public enum Always: Sendable, Hashable {
      /// Remembered for the bot under this key, saved before the answer.
      case key(String)
      /// The exact command, for whoever runs the place.
      case command
      /// The provider remembers it: the session, or the rest of the task.
      case session, task

      public var label: String { self == .task ? "Allow for this task" : "Always allow" }

      /// What pressing it stops asking about, for VoiceOver and the caption.
      public func hint(name: String) -> String {
        switch self {
        case .key(let key): "Stop asking \(name) about \(key)"
        case .command: "Remembers this exact command for this bot in this folder"
        case .session: "The provider stops asking about this action until the session ends"
        case .task: "Stops asking because of what it read for the rest of this task. Terminals, settings, password apps and saved passwords still ask."
        }
      }
    }

    /// What goes out as it stands, shown whole.
    public enum Review: Sendable, Hashable {
      case email(to: [String], cc: [String], subject: String, body: String, reply: Bool, editable: Bool)
      case message(app: String, to: String, text: String, post: Bool, reply: Bool, attachments: Int, editable: Bool)
      case purchase(merchant: String, items: [Item], shipping: String?, total: String, payment: String?, address: String?, delivery: String?)

      public struct Item: Sendable, Hashable {
        public var name: String
        public var quantity: Int
        public var price: String?
      }
    }

    public var kind: Kind
    /// What it wants, in plain words.
    public var line: String
    public var summary: String?
    /// Shown whole under the line: the command that will run.
    public var inline: String?
    public var inlineIsCode = false
    /// Everything the card holds, behind Details; nil when `inline` already says it.
    public var detail: String?
    /// Why it asks although it usually wouldn't.
    public var held: String?
    public var review: Review?
    public var buys = false
    public var allowLabel: String
    public var denyLabel: String
    /// Offered only to those `alwaysNeedsAdmin` lets through.
    public var always: Always?
    public var alwaysNeedsAdmin: Bool { always == .command }
    /// The learned skill's text this card showed; sent with Allow. A skill card without one cannot be allowed.
    public var reviewedSha256: String?
    public var canAllow: Bool { kind != .skill || reviewedSha256 != nil }
    /// The action alone, for the line left once it is settled.
    public var short: String

    init(_ card: JSONValue, tool: String, name: String) {
      let titled = card["teamSetupRequest"].isTruthy || card["mcpRequest"].isTruthy
      let skill = card["skillRequest"]
      let changes = card["routineRequest"].isTruthy || card["profileRequest"].isTruthy || card["modelRequest"].isTruthy
      kind = titled ? .titled : skill.isTruthy ? .skill : changes ? .change : .tool
      let options = (card["options"]?.arrayValue ?? []).compactMap { words($0) }
      let updates = skill?["action"]?.stringValue == "update"
      let title = words(card["title"])
      let full = words(card["commandAllowlist"]?["command"]) ?? words(card["subtitle"]) ?? ""
      let outbound = card["outboundRequest"].isTruthy ? Outbound(card, subtitle: full) : nil
      buys = card["purchase"].isTruthy || card["outboundRequest"]?["purchase"].isTruthy == true
      review = Self.review(card)

      let action = AskWords.action(tool)
      let isCommand = ["Bash", "shell"].contains(tool)
      var line: String, inline: String?, detail: String? = full
      if case .purchase = review {
        (line, detail) = ("Confirm purchase", nil)
      } else if buys {
        (line, summary, inline, detail) = ("Confirm purchase", outbound?.summary, full, nil)
      } else if case .email = review {
        (line, detail) = ("Send this email?", nil)
      } else if case .message(_, _, _, let post, _, _, _) = review {
        (line, detail) = (post ? "Post this?" : "Send this message?", nil)
      } else if let outbound {
        (line, summary) = (outbound.headline, outbound.summary)
      } else if let computer = card["yourComputer"], computer.isTruthy {
        line = AskWords.yourComputer(app: words(computer["app"]), site: words(computer["site"]))
        summary = "\(name) would see your screen and click and type on it, for this request only."
        detail = nil
      } else if let app = card["appAction"], let does = words(app["action"]), let which = words(app["app"]) {
        line = "\(AskWords.upperFirst(does)) in \(which)" + (words(app["target"]).map { ": \($0)" } ?? "")
      } else if card["mcpRequest"].isTruthy {
        (line, inline) = (title ?? "Approval requested", full)
      } else if titled || kind != .tool || card["modelRequest"].isTruthy {
        line = switch kind {
        case .skill: updates ? "Update this learned skill" : "Enable this learned skill"
        case .change where card["profileRequest"].isTruthy: "Confirm this profile change"
        default: title ?? "Approval requested"
        }
        inline = full
      } else {
        line = name.isEmpty ? "Wants to \(AskWords.lowerFirst(action))" : "\(name) wants to \(AskWords.lowerFirst(action))"
        let lines = full.components(separatedBy: "\n")
        if tool.hasPrefix("mac_"), lines.count > 1 {
          // a cloud bot's card for the person's Mac ends with why it asks
          (summary, inline) = (lines.last, lines.dropLast().joined(separator: "\n"))
        } else {
          inline = full
        }
      }
      if summary?.isEmpty == true { summary = nil }
      if inline?.isEmpty == true { inline = nil }
      if detail?.isEmpty == true || detail == inline { detail = nil }
      self.line = line
      self.inline = inline.map(AskWords.revealed)
      self.detail = detail.map(AskWords.revealed)
      inlineIsCode = isCommand || inline?.first.map { "[{".contains($0) } == true
      short = kind == .tool && outbound == nil && review == nil && !card["appAction"].isTruthy && !card["yourComputer"].isTruthy ? action : line
      if !buys, review == nil {
        held = outbound?.opaque == true && card["heldCode"]?.stringValue == "approval.held.outbound"
          ? "This runs code that could send or change things in your apps, so it always asks first." : words(card["held"])
      }

      switch review {
      case .email: (allowLabel, denyLabel) = ("Send email", "Don't send")
      case .message(_, _, _, let post, _, _, _): (allowLabel, denyLabel) = (post ? "Post" : "Send", "Don't send")
      default:
        if buys {
          (allowLabel, denyLabel) = ("Confirm purchase", "Cancel")
        } else {
          switch kind {
          case .titled: (allowLabel, denyLabel) = (options.first ?? "Confirm", "Cancel")
          case .skill: (allowLabel, denyLabel) = (updates ? "Update" : "Enable", "Deny")
          case .change: (allowLabel, denyLabel) = ("Confirm", "Cancel")
          case .tool: (allowLabel, denyLabel) = ("Allow once", "Deny")
          }
        }
      }
      if let sha = words(skill?["sha256"]), skill?["preview"].isTruthy == true, sha.wholeMatch(of: /(?i)[a-f0-9]{64}/) != nil { reviewedSha256 = sha }

      if review == nil, !buys, !card["yourComputer"].isTruthy {
        let key = words(card["allowKey"])
        if kind == .tool {
          always = key.map(Always.key) ?? (card["commandAllowlist"].isTruthy ? .command : card["allowTask"].isTruthy ? .task : card["allowSession"].isTruthy ? .session : nil)
        } else if kind == .titled, key == nil, card["allowTask"].isTruthy {
          always = .task
        }
      }
    }

    private static func review(_ card: JSONValue) -> Review? {
      if let buy = card["purchase"], let merchant = words(buy["merchant"]) {
        let items = (buy["items"]?.arrayValue ?? []).compactMap { item in
          words(item["name"]).map { Review.Item(name: $0, quantity: item["quantity"]?.intValue ?? 1, price: words(item["price"])) }
        }
        return .purchase(merchant: merchant, items: items, shipping: words(buy["shipping"]), total: words(buy["total"]) ?? "", payment: words(buy["paymentMethod"]),
                         address: words(buy["address"]), delivery: words(buy["delivery"]))
      }
      if let mail = card["email"], let body = mail["body"]?.stringValue {
        func list(_ key: String) -> [String] { (mail[key]?.arrayValue ?? []).compactMap { words($0) } }
        return .email(to: list("to"), cc: list("cc"), subject: mail["subject"]?.stringValue ?? "", body: body, reply: mail["reply"].isTruthy, editable: !mail["draft"].isTruthy)
      }
      if let said = card["messageReview"], let text = said["text"]?.stringValue {
        return .message(app: said["app"]?.stringValue ?? "", to: said["to"]?.stringValue ?? "", text: text, post: said["post"].isTruthy, reply: said["reply"].isTruthy,
                        attachments: said["attachments"]?.intValue ?? 0, editable: !said["fixed"].isTruthy)
      }
      return nil
    }
  }

  /// `outboundSummary` (approval-summary.ts): which app something is sent to, and what.
  struct Outbound {
    var headline: String
    var summary: String?
    var opaque = false

    init(_ card: JSONValue, subtitle: String) {
      let request = card["outboundRequest"]
      var calls = (request?["calls"]?.arrayValue ?? []).compactMap { call in words(call["label"]).map { (app: words(call["app"]), label: $0) } }
      if calls.isEmpty {
        calls = subtitle.components(separatedBy: "\n\n").compactMap { block in
          let head = block.components(separatedBy: "\n")[0].trimmingCharacters(in: .whitespaces)
          guard !head.isEmpty else { return nil }
          guard let dot = head.range(of: " · ") else { return (nil, head) }
          return (String(head[..<dot.lowerBound]), String(head[dot.upperBound...]))
        }
      }
      let apps = Set(calls.map(\.app))
      let app = apps.count == 1 ? apps.first ?? nil : nil
      if request?["tool"]?.stringValue == "COMPOSIO_PROXY_EXECUTE" {
        headline = "Run code on \(app ?? words(request?["app"]) ?? "Composio")?"
        opaque = true
        return
      }
      headline = app.map { "Send to \($0)?" } ?? "Send on your behalf?"
      var order: [String] = [], counts: [String: Int] = [:]
      for call in calls {
        let name = app == nil && call.app != nil ? "\(call.app!) · \(call.label)" : call.label
        if counts[name] == nil { order.append(name) }
        counts[name, default: 0] += 1
      }
      let parts = order.prefix(3).map { name in counts[name]! > 1 ? "\(name) ×\(counts[name]!)" : name }
      summary = parts.joined(separator: ", ") + (order.count > 3 ? ", +\(order.count - 3) more" : "")
    }
  }
}

/// The web's words for tools and the person's own computer (en `approval.tool.*`, `approval.yourComputer.*`).
enum AskWords {
  static func action(_ tool: String) -> String {
    let bare = tool.replacing(/^mcp__[^_]+__/, with: "")
    switch tool {
    case "Bash", "shell": return "Run a command"
    case "Read", "read": return "Read a file"
    case "Write": return "Write a file"
    case "Edit", "edit": return "Edit a file"
    case "WebFetch", "fetch": return "Fetch a web page"
    case "WebSearch": return "Search the web"
    case "schedule_routine": return "Schedule a routine"
    case "manage_routine": return "Change a routine"
    case "stage_skill": return "Enable a learned skill"
    case "update_skill": return "Update a learned skill"
    case "update_profile": return "Update its profile"
    case "mac_exec": return "Run a command on your Mac"
    case "mac_read_file", "mac_send_file": return "Look at private files on your Mac"
    case "mac_write_file": return "Save a file on your Mac"
    case "mac_open": return "Open something on your Mac"
    case "mac_download": return "Download a file to your Mac"
    case "delete": return "Delete a file"
    case "think": return "Think"
    case "other": return "Take an action"
    case "tool": return "Use a tool"
    default: break
    }
    if let match = bare.wholeMatch(of: /[A-Z][A-Z0-9]+_([A-Z0-9_]+)/) { return String(match.1).replacing(/_+/, with: " ").lowercased() }
    return bare.replacingOccurrences(of: "_", with: " ")
  }

  static func yourComputer(app: String?, site: String?) -> String {
    let browsers = ["Chrome", "Chromium", "Safari", "Firefox", "Edge", "Brave", "Arc", "Opera", "Vivaldi"]
    let browser = app.flatMap { browsers.contains($0) ? $0 : nil }
    if let browser { return "I need to use your \(browser) where you're signed in\(site.map { " to \($0)" } ?? ""). Allow once?" }
    if let site { return "I need to use your browser where you're signed in to \(site). Allow once?" }
    if let app { return "I need to use \(app) on your computer. Allow once?" }
    return "I need to use your computer's screen for this. Allow once?"
  }

  /// Characters that draw nothing, turn the text around or pass for a plain space are spelled out, so a command never reads
  /// differently from what runs (shared/hidden-characters.ts).
  static func revealed(_ text: String) -> String {
    text.map { character -> String in
      let scalars = character.unicodeScalars
      if let first = scalars.first, first.properties.isEmojiPresentation || (first.properties.isEmoji && !first.isASCII && scalars.count > 1) { return String(character) }
      return scalars.map { hides($0) ? "[U+" + String(format: "%04X", $0.value) + "]" : String($0) }.joined()
    }.joined()
  }

  private static func hides(_ scalar: Unicode.Scalar) -> Bool {
    if [0x115F, 0x1160, 0x034F, 0x2800, 0x3164, 0xFFA0].contains(scalar.value) { return true }
    switch scalar.properties.generalCategory {
    case .control: return !["\n", "\t", "\r"].contains(scalar)
    case .format, .lineSeparator, .paragraphSeparator, .privateUse: return true
    case .spaceSeparator: return scalar != " "
    default: return false
    }
  }

  /// "Take an action" inside a sentence; "MCP tool" stays.
  static func lowerFirst(_ text: String) -> String {
    text.prefixMatch(of: /[A-Z][a-z]/) == nil ? text : text.prefix(1).lowercased() + text.dropFirst()
  }

  static func upperFirst(_ text: String) -> String {
    text.prefixMatch(of: /[a-z][a-z\s]/) == nil ? text : text.prefix(1).uppercased() + text.dropFirst()
  }
}
