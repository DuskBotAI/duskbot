import DuskKit

/// Words for the working status line. Placeholder for a port of shared/step-words.ts.
enum StatusWords {
  static func line(for turn: TurnLive?) -> String {
    if let label = turn?.label { return label }
    switch turn?.status {
    case .thinking: return "Thinking"
    case .reply: return "Writing"
    case .step(let step):
      let target = step.file ?? step.target
      return target.map { "\(step.activity.capitalized) \($0)" } ?? step.activity.capitalized
    case nil: return "Working"
    }
  }
}
