import DuskKit
import Foundation

/// One message `GET /api/search` found.
struct SearchHit: Decodable, Identifiable, Hashable {
  var botId: String?
  var groupId: String?
  var name: String
  var threadId: String
  var messageId: String
  var role: String
  var at: EpochMillis
  var snippet: String
  var matchStart: Int
  var matchLength: Int
  var task: String?

  var id: String { messageId }

  /// The snippet with the matched words marked.
  var highlighted: AttributedString {
    var text = AttributedString(snippet)
    let utf16 = snippet.utf16
    guard matchStart >= 0, matchLength > 0, matchStart + matchLength <= utf16.count,
          let lower = String.Index(utf16.index(utf16.startIndex, offsetBy: matchStart), within: snippet),
          let upper = String.Index(utf16.index(utf16.startIndex, offsetBy: matchStart + matchLength), within: snippet),
          let range = Range(lower..<upper, in: text) else { return text }
    text[range].inlinePresentationIntent = .stronglyEmphasized
    return text
  }
}

private struct SearchAnswer: Decodable {
  var hits: [SearchHit]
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
  func recent(in home: HomeStore, lastAt: (WireBot) -> EpochMillis) -> [WireBot] {
    Array(home.visibleBots.sorted { lastAt($0) > lastAt($1) }.prefix(4))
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
    guard let client = session?.client else { return }
    messageState = .loading
    do throws(DuskError) {
      let answer = try await client.decode(SearchAnswer.self, APIRequest("GET", "/api/search", query: [URLQueryItem(name: "q", value: q), URLQueryItem(name: "limit", value: "40")]))
      guard q == trimmed else { return }
      hits = answer.hits.filter { $0.botId != nil }
      answered = q
      messageState = .loaded
    } catch {
      guard q == trimmed else { return }
      messageState = .failed
    }
  }
}
