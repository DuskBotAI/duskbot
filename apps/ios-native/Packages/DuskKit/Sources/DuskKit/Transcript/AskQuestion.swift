import Foundation

/// One question of a bot's question card (`AskQuestion`, shared/ask-question.ts).
public struct AskQuestion: Sendable, Hashable {
  public struct Option: Sendable, Hashable {
    public var label: String
    public var detail: String?
  }

  public var question: String
  public var header: String?
  public var multiSelect = false
  public var options: [Option] = []
  /// The person may answer in their own words.
  public var takesWords = true

  /// The longest answer in the person's own words (`MAX_CUSTOM_ANSWER`).
  public static let longestAnswer = 2000
  private static let preamble = "The user answered your questions."
  private static let jsonHead = "Answers (JSON):\n"

  init(question: String, header: String? = nil, multiSelect: Bool = false, options: [Option] = [], takesWords: Bool = true) {
    self.question = question
    self.header = header
    self.multiSelect = multiSelect
    self.options = options
    self.takesWords = takesWords || options.isEmpty
  }

  init?(_ value: JSONValue) {
    guard let question = words(value["question"]) else { return nil }
    var seen = Set<String>()
    let options = (value["options"]?.arrayValue ?? []).compactMap { raw -> Option? in
      guard let label = words(raw) ?? words(raw["label"]), seen.insert(label).inserted else { return nil }
      return Option(label: label, detail: words(raw["description"]))
    }
    self.init(question: question, header: words(value["header"]), multiSelect: value["multiSelect"]?.boolValue == true, options: options,
              takesWords: value["custom"]?.boolValue != false)
  }

  /// `formatQuestionAnswers`: each question's text beside what was picked, as the bot reads it.
  public static func message(_ questions: [AskQuestion], answers: [[String]]) -> String {
    let pairs = zip(questions, answers).compactMap { question, picked -> [String]? in
      let said = picked.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
      return said.isEmpty ? nil : [question.question, said.joined(separator: ", ")]
    }
    guard !pairs.isEmpty else { return "" }
    // a line break could hold a "Q:" of its own; JSON keeps it as answer text
    if pairs.joined().contains(where: { $0.contains(where: \.isNewline) }), let json = try? JSONEncoder().encode(pairs) {
      return "\(preamble)\n\n\(jsonHead)\(String(decoding: json, as: UTF8.self))"
    }
    return "\(preamble)\n\n" + pairs.map { "Q: \($0[0])\nA: \($0[1])" }.joined(separator: "\n\n")
  }

  /// What was answered, without the wrapper the bot read it in.
  static func shown(_ answer: String) -> String {
    guard answer.hasPrefix(preamble) else { return answer.trimmingCharacters(in: .whitespacesAndNewlines) }
    let body = answer.dropFirst(preamble.count).trimmingCharacters(in: .whitespacesAndNewlines)
    if body.hasPrefix(jsonHead), let pairs = try? JSONDecoder().decode([[String]].self, from: Data(body.dropFirst(jsonHead.count).utf8)) {
      return pairs.compactMap(\.last).joined(separator: "\n")
    }
    let answers = body.components(separatedBy: "\n\nQ: ").compactMap { block in block.range(of: "\nA: ").map { String(block[$0.upperBound...]) } }
    return answers.isEmpty ? body : answers.joined(separator: "\n")
  }
}

/// A string member's words, trimmed of plain spaces only (Foundation's set also takes zero-width ones, which a command's
/// reader must see); nil when it has none.
func words(_ value: JSONValue?) -> String? {
  guard let text = value?.stringValue?.trimmingCharacters(in: CharacterSet(charactersIn: " \n\r\t")), !text.isEmpty else { return nil }
  return text
}
