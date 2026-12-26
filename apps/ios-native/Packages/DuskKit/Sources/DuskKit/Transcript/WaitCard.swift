import Foundation

/// A step only the person can take: a secret to type, a site to sign in to, an app to connect. A port of the web chat's
/// cards (SecretRequestCard.tsx, SignInRequestCard.tsx, ConnectorCard.tsx), words included.
public struct WaitCard: Sendable, Hashable, Identifiable {
  public enum Step: Sendable, Hashable {
    case secret(Secret)
    case signIn(SignIn)
    case connector(Connector)
  }

  /// The row it is on, which is what its answers name.
  public var id: String
  /// The room member that asks; nil in a bot's own chat.
  public var askerId: String?
  public var step: Step
  /// The quiet line it leaves once nobody has to do anything.
  public var ending: String?
  /// Done, but the bot didn't go on: what went wrong, until it is tried again.
  public var stuck: String?
  public var isWaiting: Bool { ending == nil }

  /// Nil for any other row, and for a connection card put away, which leaves no trace.
  public init?(_ message: WireMessage, botName: String) {
    id = message.id
    askerId = message.from?["botId"]?.stringValue
    let name = message.from?["name"]?.stringValue ?? (botName.isEmpty ? "Your bot" : botName)
    let raw = message.raw
    switch message.kind {
    case "secret":
      guard let card = raw["secret"], let secret = Secret(card) else { return nil }
      step = .secret(secret)
      (ending, stuck) = Self.secretEnding(card, secret)
    case "signin":
      guard let card = raw["signIn"], let signIn = SignIn(card, name: name) else { return nil }
      step = .signIn(signIn)
      (ending, stuck) = Self.signInEnding(card, signIn)
    case "connector":
      guard let card = raw["connector"], !card["dismissed"].isTruthy, !card["superseded"].isTruthy, let connector = Connector(card) else { return nil }
      step = .connector(connector)
      let connected = connector.state == .connected
      ending = connected && (card["resumed"].isTruthy || card["stopped"].isTruthy) ? "Connected · \(connector.label)"
        : !connected && card["stopped"].isTruthy ? "Stopped · \(connector.label)" : nil
    default: return nil
    }
  }

  private static func secretEnding(_ card: JSONValue, _ secret: Secret) -> (String?, String?) {
    let provided = card["provided"].isTruthy, dismissed = card["dismissed"].isTruthy, stopped = card["stopped"].isTruthy
    if card["superseded"].isTruthy { return ("Replaced by a newer request · \(secret.label)", nil) }
    guard provided != dismissed else { return (stopped ? "Stopped · \(secret.label)" : nil, nil) }
    let line = dismissed ? "Cancelled" : card["kept"]?.stringValue == "once" ? "Used once" : "Saved"
    let stuck = !card["resumed"].isTruthy && !stopped && words(card["error"]) != nil
    return ("\(line) · \(secret.label)", stuck ? "Your bot didn't go on after this. Try again." : nil)
  }

  private static func signInEnding(_ card: JSONValue, _ signIn: SignIn) -> (String?, String?) {
    let what = signIn.isCheck ? "Human check on \(signIn.site)" : "Sign in to \(signIn.site)"
    if card["answeredInChat"].isTruthy { return ("You answered in the chat · \(what)", nil) }
    if card["superseded"].isTruthy { return ("Replaced by a newer request · \(what)", nil) }
    let done = card["done"].isTruthy
    guard done || card["cancelled"].isTruthy else { return (card["stopped"].isTruthy ? "Stopped · \(what)" : nil, nil) }
    let stuck = !card["resumed"].isTruthy && !card["stopped"].isTruthy && words(card["error"]) != nil
    let line = words(card["savedLogin"]).map { "Login saved for \($0)" }
      ?? (done ? (signIn.isCheck ? "\(what) cleared" : "Signed in to \(signIn.site)") : "Skipped · \(what)")
    return (line, stuck ? "Your bot didn't go on after this. Try again." : nil)
  }

  public struct Secret: Sendable, Hashable {
    /// Where the value goes, and so who gets to use it.
    public enum Use: Sendable, Hashable {
      /// Kept behind the card: dusk bot's own tools, or the bot's commands.
      case tools, commands
      case email(address: String)
      /// A site's login, typed in for the bot.
      case login
      /// A key of the place's own settings, at this path.
      case setting([String])
      case onePassword
    }

    public var label: String
    public var sentence: String
    public var placeholder: String
    public var help: URL?
    public var use: Use
    public var requestKey: String

    init?(_ card: JSONValue) {
      guard let label = words(card["label"]), let target = words(card["target"]) else { return nil }
      self.label = label
      placeholder = words(card["placeholder"]) ?? ""
      requestKey = card["requestKey"]?.stringValue ?? ""
      help = words(card["helpUrl"]).flatMap(URL.init(string:)).flatMap { $0.scheme == "https" ? $0 : nil }
      sentence = words(card["description"]) ?? ""
      if target == "customSecret" {
        sentence = words(card["reason"]) ?? sentence
        use = switch card["delivery"]?.stringValue {
        case "email": .email(address: words(card["address"]) ?? "")
        case "login": .login
        case "file": .commands
        default: .tools
        }
      } else if target == "onePasswordToken" {
        use = .onePassword
      } else if let path = Self.settings[target] {
        use = .setting(path)
      } else {
        return nil
      }
    }

    public var isLogin: Bool { use == .login }
    /// The person may keep it in the Vault, or have it used once.
    public var canBeKept: Bool { [.tools, .commands, .login].contains(use) }
    /// Changes the place's own settings, which not every phone may.
    public var needsAdmin: Bool {
      switch use {
      case .setting, .onePassword: true
      default: false
      }
    }

    public var note: String {
      switch use {
      case .commands: "Private. Your bot's commands can use it for 24 hours."
      case .login: "Private. Filled in for you, never shown to your bot."
      default: "Private. Your bot never sees it."
      }
    }

    /// `credentialConfigPatch` (shared/credential-request.ts).
    static let settings: [String: [String]] = [
      "xaiApiKey": ["xai", "key"], "opencodeGoApiKey": ["opencodeGo", "apiKey"], "ttsKey": ["tts", "key"], "geminiTtsKey": ["tts", "geminiKey"],
      "fishAudioKey": ["tts", "fishKey"], "openaiImageApiKey": ["imageGen", "key"], "composioApiKey": ["composio", "apiKey"], "openaiApiKey": ["openai", "key"],
      "anthropicApiKey": ["anthropic", "key"], "openrouterApiKey": ["openrouter", "key"], "mistralApiKey": ["mistral", "key"], "cerebrasApiKey": ["cerebras", "key"],
      "groqApiKey": ["groq", "key"], "greenferenceApiKey": ["greenference", "key"], "metaApiKey": ["meta", "key"], "deepseekApiKey": ["deepseek", "key"],
    ]
  }

  public struct SignIn: Sendable, Hashable {
    public var site: String
    public var reason: String?
    /// A "verify you are human" page rather than a login.
    public var isCheck: Bool
    /// The page is in the bot's own browser, which the phone can show and hand over.
    public var opensHere: Bool
    /// Where to do it.
    public var sentence: String

    init?(_ card: JSONValue, name: String) {
      guard let site = words(card["site"]) else { return nil }
      self.site = site
      reason = words(card["reason"])
      isCheck = card["check"].isTruthy
      let place = card["place"]?.stringValue
      opensHere = place == "browser"
      sentence = switch place {
      case "browser": isCheck ? "\(site) wants a quick human check. Open the browser, clear it, then tap Done." : "Open \(name)'s browser, sign in there, then tap Done. \(name) never sees the password."
      case "vm", "cloud": "Open dusk bot on your computer, sign in on the desktop \(name) works on, then tap Done."
      default: "Sign in on the computer your bots run on, in the browser window \(name) is using, then tap Done."
      }
    }

    public var title: String { isCheck ? "Human check on \(site)" : "Sign in to \(site)" }
  }

  public struct Connector: Sendable, Hashable {
    public enum State: String, Sendable { case required, authorizing, connected, failed }

    public var label: String
    public var sentence: String
    public var state: State
    /// A sign-in to an MCP server, which members may do; connecting an app is an admin's.
    public var isServer: Bool
    public var error: String?

    init?(_ card: JSONValue) {
      guard let label = words(card["label"]) ?? words(card["slug"]) else { return nil }
      self.label = label
      state = card["status"]?.stringValue.flatMap(State.init(rawValue:)) ?? .required
      isServer = card["source"]?.stringValue == "mcp"
      error = words(card["error"])
      sentence = switch state {
      case .authorizing: "Waiting for sign-in…"
      case .connected: "Connected. Continue the paused task when you're ready."
      default: words(card["description"]) ?? "Your bot needs \(label) to go on."
      }
    }

    public var title: String { isServer ? "Sign in to \(label)" : "Connect \(label)" }
  }
}

/// A row this app has no drawing for: what it is, and one sentence saying where to see or finish it.
public struct StandIn: Sendable, Hashable {
  public var title: String
  public var text: String?
  public var sentence: String

  public init(title: String, text: String? = nil, sentence: String) {
    self.title = title
    self.text = text
    self.sentence = sentence
  }
}

/// The rows a place can send (`WireMessage.kind`, shared/wire.ts). A test holds this list against the server's own.
public enum ChatRowKind: String, Sendable, CaseIterable {
  case text, options, activity, screen, connector, secret, signin
  case routineRun = "routine.run"
  case goalRun = "goal.run"
  case digest, compaction, call, widget, app
}

/// What a row the chat keeps draws as. Every one draws something: a kind this app doesn't know says so.
public enum ChatRowShape: Sendable, Hashable {
  case message
  case ask(AskCard)
  case wait(WaitCard)
  case standIn(StandIn)
  /// Nothing to show: the row is empty, or was put away.
  case none

  static let elsewhere = "Open this chat in dusk bot on your computer to"

  /// `text` is the row's words as the chat would show them.
  public static func of(_ message: WireMessage, botName: String, text: String) -> ChatRowShape {
    let raw = message.raw
    if message.isUser { return text.isEmpty && message.attachments.isEmpty ? .none : .message }
    if let page = raw["publishedPage"], page["state"]?.stringValue == "limit" {
      let limit = page["usage"]?["limit"]?.intValue.map { "You've used all \($0) pages. " } ?? "You've used all your pages. "
      return .standIn(StandIn(title: words(page["title"]) ?? "Page not published", sentence: limit + "Unpublish a page to make room."))
    }
    let shown: ChatRowShape = text.isEmpty && message.attachments.isEmpty ? .none : .message
    switch ChatRowKind(rawValue: message.kind) {
    case .options:
      if let ask = AskCard(message, botName: botName) { return .ask(ask) }
      guard case .none = shown else { return .message }
      guard let card = message.card, !card["answered"].isTruthy, !card["dismissed"].isTruthy else { return .none }
      return .standIn(StandIn(title: words(card["title"]) ?? "Your bot has a question", text: words(card["subtitle"]), sentence: "\(elsewhere) answer it."))
    case .secret, .signin, .connector:
      if let wait = WaitCard(message, botName: botName) { return .wait(wait) }
      let card = raw["secret"] ?? raw["signIn"] ?? raw["connector"]
      guard let card, !card["dismissed"].isTruthy, !card["superseded"].isTruthy, !card["provided"].isTruthy else { return .none }
      return .standIn(StandIn(title: words(card["label"]) ?? "Your bot needs you", sentence: "\(elsewhere) finish this step."))
    case .widget where raw["widget"].isTruthy:
      let root = raw["widget"]?["root"]
      let title = words(root?["title"]) ?? words(root?["props"]?["title"]) ?? "Card"
      // the card's words open with its own title
      let body = text.replacing("**\(title)**", with: "", maxReplacements: 1).trimmingCharacters(in: .whitespacesAndNewlines)
      return .standIn(StandIn(title: title, text: body.isEmpty ? nil : body, sentence: "\(elsewhere) use this card."))
    case .app where raw["app"].isTruthy:
      return .standIn(StandIn(title: words(raw["app"]?["title"]) ?? "Page", text: text.isEmpty ? nil : text, sentence: "\(elsewhere) see it live."))
    case .goalRun where raw["goalRun"].isTruthy:
      let goal = raw["goalRun"]
      let state = switch goal?["status"]?.stringValue {
      case "running": "Your bots are working on this goal."
      case "completed": "Goal done."
      case "needs-input": "Your bots need an answer from you. Reply here to go on."
      case let other?: "Goal \(other.replacingOccurrences(of: "-", with: " "))."
      case nil: "A goal for this room."
      }
      return .standIn(StandIn(title: words(goal?["goal"]) ?? "Goal", text: words(goal?["detail"]), sentence: state))
    case .routineRun:
      guard case .none = shown, let run = raw["routineRun"] else { return shown }
      return .standIn(StandIn(title: words(run["routineName"]) ?? "Routine", text: words(run["summary"]) ?? words(run["error"]), sentence: "Routine \(run["status"]?.stringValue ?? "run")."))
    case .call:
      guard let call = raw["call"] else { return shown }
      let minutes = max(1, Int(((call["seconds"]?.doubleValue ?? 0) / 60).rounded()))
      return .standIn(StandIn(title: words(call["title"]) ?? "Voice call", sentence: minutes == 1 ? "About a minute." : "\(minutes) minutes."))
    case .text, .widget, .app, .goalRun:
      guard case .none = shown else { return .message }
      for (field, name) in [("document", "Document"), ("artifact", "Artifact"), ("publishedPage", "Page"), ("products", "Products"), ("offer", "Suggestion"), ("setupSuggestion", "Suggestion")] {
        if let card = raw[field], card.isTruthy { return .standIn(StandIn(title: words(card["title"]) ?? name, sentence: "\(elsewhere) see it.")) }
      }
      return .none
    case .activity, .screen, .digest, .compaction:
      return shown
    case nil:
      return .standIn(StandIn(title: "Something new from your bot", text: text.isEmpty ? nil : text, sentence: "Update dusk bot on this phone, or open this chat on your computer, to see it."))
    }
  }

  /// `message` holds a card that waits on the person.
  public static func waits(_ message: WireMessage) -> Bool {
    AskCard.waits(message) || WaitCard(message, botName: "")?.isWaiting == true
  }
}
