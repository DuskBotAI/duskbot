import Foundation

/// The logo of an AI engine, by the web app's rule (`InstanceProviderMark`, src/components/ProviderIcons.tsx): the
/// instance's own icon, else its engine's mark, else a letter.
public enum EngineMark: Sendable, Hashable {
  /// An image set in the asset catalog's `ProviderMarks` folder.
  case named(String)
  /// A picture the person uploaded for this instance.
  case picture(Data)
  case letter(String)

  static func driver(_ kind: String) -> String? {
    switch kind {
    case "grok", "grokAgent": "grok"
    case "claudeAgent": "claude"
    case "mistral": "mistral"
    case "meta", "museCode": "meta"
    case "codex": "openai"
    case "kimiAgent": "kimi"
    case "droidAgent": "droid"
    case "cursorAgent": "cursor"
    case "antigravityAgent": "antigravity"
    case "opencodeGo": "opencode"
    case "qwenAgent": "qwen"
    case "hermesAgent": "hermes"
    case "deepseekAgent": "deepseek"
    case "piAgent": "pi"
    case "copilotAgent": "copilot"
    case "greenference": "greenference"
    case "geminiAgent": "gemini"
    case "clineAgent": "cline"
    case "groq": "groq"
    case "cerebras": "cerebras"
    case "minimax": "minimax"
    default: nil
    }
  }

  static func preset(_ name: String) -> String? {
    switch name {
    case "openai", "azure", "aws", "deepseek", "meta", "mistral", "qwen", "cohere", "openrouter", "minimax": name
    case "anthropic": "claude"
    case "google": "gemini"
    case "xai": "grok"
    case "moonshot": "kimi"
    default: nil
    }
  }
}

extension EngineInstance {
  public var mark: EngineMark {
    let icon = raw["icon"]
    if icon?["kind"]?.stringValue == "preset", let name = icon?["preset"]?.stringValue.flatMap(EngineMark.preset) { return .named(name) }
    if icon?["kind"]?.stringValue == "custom", let address = icon?["dataUrl"]?.stringValue, address.hasPrefix("data:image/"),
       let comma = address.firstIndex(of: ","), let data = Data(base64Encoded: String(address[address.index(after: comma)...])) {
      return .picture(data)
    }
    return engineMark
  }

  /// The mark without the instance's own icon, for a picture this phone can't read.
  public var engineMark: EngineMark {
    EngineMark.driver(driverKind).map(EngineMark.named) ?? .letter(displayName.first.map { $0.uppercased() } ?? "?")
  }
}
