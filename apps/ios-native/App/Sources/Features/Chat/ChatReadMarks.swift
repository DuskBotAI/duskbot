import SwiftUI

/// Where the reader stopped in each thread: the newest row they had on screen when they left while scrolled up. A chat
/// left at its end has no mark and opens at its end.
@MainActor
enum ChatReadMarks {
  private static let key = "dusk.chat.readMarks"
  private static var marks: [String: String] = UserDefaults.standard.dictionary(forKey: key) as? [String: String] ?? [:]

  static func mark(thread: String) -> String? { marks[thread] }

  static func set(_ rowId: String?, thread: String) {
    guard marks[thread] != rowId else { return }
    marks[thread] = rowId
    // keep the newest few hundred threads; the dictionary is small strings
    if marks.count > 300, let drop = marks.keys.first(where: { $0 != thread }) { marks[drop] = nil }
    UserDefaults.standard.set(marks, forKey: key)
  }

  /// Drops the marks of a forgotten place's threads.
  static func forget(threads: [String]) {
    let before = marks.count
    for thread in threads { marks[thread] = nil }
    if marks.count != before { UserDefaults.standard.set(marks, forKey: key) }
  }
}
