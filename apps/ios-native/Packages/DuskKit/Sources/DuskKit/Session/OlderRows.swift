import Foundation

/// The rows before a message, read a page at a time until enough of them are ones the screen draws. A place counts every
/// stored row in a page, and a bot's long run can fill several pages with steps that are never shown.
public struct OlderRows: Sendable {
  public var messages: [WireMessage] = []
  /// Nil when no page came.
  public var hasMore: Bool?
  /// Why the reading ended early; the pages that did come are kept.
  public var error: DuskError?

  public static func read(client: APIClient, threadId: String, before: String, limit: Int = 50, wanted: Int,
                          draws: (WireMessage) -> Bool) async -> OlderRows {
    var out = OlderRows()
    var cursor = before
    var drawn = 0
    var size = limit
    while true {
      do throws(DuskError) {
        let page = try await client.messages(threadId: threadId, limit: size, before: cursor)
        out.messages.insert(contentsOf: page.messages, at: 0)
        out.hasMore = page.hasMore
        drawn += page.messages.count(where: draws)
        guard page.hasMore, drawn < wanted, let first = page.messages.first, first.id != cursor, !Task.isCancelled else { return out }
        cursor = first.id
        size = 200
      } catch {
        out.error = error
        return out
      }
    }
  }

  /// A newest page with the pages between it and the rows already held: a bot can write more than a page while the phone
  /// is away.
  public static func filling(_ page: MessagesPage, upTo held: [WireMessage], client: APIClient, threadId: String) async -> MessagesPage {
    let ids = Set(held.map(\.id))
    guard !ids.isEmpty, page.hasMore, let first = page.messages.first, !page.messages.contains(where: { ids.contains($0.id) }) else { return page }
    let between = await read(client: client, threadId: threadId, before: first.id, limit: 200, wanted: 1) { ids.contains($0.id) }
    return MessagesPage(messages: between.messages + page.messages, hasMore: between.hasMore ?? page.hasMore, activeLeafId: page.activeLeafId)
  }
}

extension MessagesPage {
  /// This newest page with the older rows already held kept in front of it, so someone reading further up keeps their
  /// place. `more` says whether the place has rows before the held ones.
  public func joined(onto held: [WireMessage], hasMore more: Bool) -> MessagesPage {
    guard hasMore, let first = messages.first, let index = held.firstIndex(where: { $0.id == first.id }), index > 0 else { return self }
    return MessagesPage(messages: held[..<index] + messages, hasMore: more, activeLeafId: activeLeafId)
  }
}
