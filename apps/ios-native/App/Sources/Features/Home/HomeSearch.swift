import DuskKit
import Foundation

extension SearchHit {
  /// The snippet with the matched words marked, attachment tags shown as their file name.
  var highlighted: AttributedString {
    let shown = Self.readable(snippet)
    var text = AttributedString(shown)
    guard let match = matchedText, let found = shown.range(of: match, options: .caseInsensitive),
          let range = Range(found, in: text) else { return text }
    text[range].inlinePresentationIntent = .stronglyEmphasized
    return text
  }

  private var matchedText: String? {
    let utf16 = snippet.utf16
    guard matchStart >= 0, matchLength > 0, matchStart + matchLength <= utf16.count,
          let lower = String.Index(utf16.index(utf16.startIndex, offsetBy: matchStart), within: snippet),
          let upper = String.Index(utf16.index(utf16.startIndex, offsetBy: matchStart + matchLength), within: snippet)
    else { return nil }
    return String(snippet[lower..<upper])
  }

  /// `<attached-image path="/tmp/x/logo.png">` reads as `logo.png`; a tag the snippet cut off is dropped.
  static func readable(_ snippet: String) -> String {
    let closed = /<attached-[a-z]+[^>]*?path="([^"]*)"[^>]*>/
    let open = /<attached-[a-z]+[^>]*$/
    let end = /<\/attached-[a-z]+>/
    return snippet
      .replacing(closed) { match in (String(match.1) as NSString).lastPathComponent }
      .replacing(end, with: "")
      .replacing(open, with: "")
      .trimmingCharacters(in: .whitespaces)
  }
}

/// Search on home: bots by name on the phone, messages on the place.
@Observable
final class HomeSearch {
  enum MessageState: Equatable { case idle, loading, loaded, failed }

  var isActive = false
  var query = ""
  private(set) var hits: [SearchHit] = []
  private(set) var messageState: MessageState = .idle
  /// The query the hits belong to.
  private(set) var answered = ""

  @ObservationIgnored weak var session: DuskSession?

  var trimmed: String { query.trimmingCharacters(in: .whitespacesAndNewlines) }

  func open() {
    isActive = true
  }

  func close() {
    isActive = false
    query = ""
    hits = []
    answered = ""
    messageState = .idle
  }

  /// Bots whose name holds the query.
  func bots(in home: HomeStore) -> [WireBot] {
    let q = trimmed
    guard !q.isEmpty else { return [] }
    return home.visibleBots.filter { $0.name.localizedStandardContains(q) }
  }

  /// The empty query shows the four chats used last.
  func recent(in home: HomeStore) -> [WireBot] {
    Array(home.visibleBots.sorted { home.lastActivity($0) > home.lastActivity($1) }.prefix(4))
  }

  /// Runs after the 180ms debounce the caller waits.
  func loadMessages() async {
    let q = trimmed
    guard !q.isEmpty else {
      hits = []
      answered = ""
      messageState = .idle
      return
    }
    guard let home = session?.home else { return }
    messageState = .loading
    do throws(DuskError) {
      let found = try await home.search(query: q)
      guard q == trimmed else { return }
      hits = found
      answered = q
      messageState = .loaded
    } catch {
      guard q == trimmed else { return }
      messageState = .failed
    }
  }
}
