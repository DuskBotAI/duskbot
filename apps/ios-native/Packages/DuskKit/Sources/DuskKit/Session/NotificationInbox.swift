import Foundation
import Observation

/// The place's notification inbox: loaded on demand, kept current by `notify` frames, read marks saved optimistically.
@MainActor
@Observable
public final class NotificationInbox {
  public enum State: Sendable, Equatable { case idle, loading, loaded, failed }

  private let known = LastKnown<[WireNotification]>("inbox")

  /// What arrived live before the inbox was first read.
  private var arrived: [WireNotification] = []

  public var entries: [WireNotification] { known.value ?? arrived }

  public var state: State {
    if known.value != nil { return .loaded }
    if known.failed { return .failed }
    return known.waiting ? .loading : .idle
  }

  @ObservationIgnored var client: APIClient?

  init() {}

  public var unreadCount: Int { entries.filter { !$0.read }.count }

  public func load(from session: DuskSession) async {
    await known.load(from: session) { (client) async throws(DuskError) -> [WireNotification] in try await client.notifications() }
  }

  /// Marks everything read at once; puts the unread marks back if the place refuses.
  public func readAll() async throws(DuskError) {
    guard let client else { throw .network(code: -1, description: "not connected") }
    try await mark(unread(entries)) { () async throws(DuskError) in try await client.readAllNotifications() }
  }

  /// Marks these entries read; puts them back if the place refuses.
  public func read(_ ids: [String]) async throws(DuskError) {
    guard let client else { throw .network(code: -1, description: "not connected") }
    let unread = unread(entries).intersection(ids)
    guard !unread.isEmpty else { return }
    try await mark(unread) { () async throws(DuskError) in
      for id in unread { try await client.readNotification(id: id) }
    }
  }

  private func unread(_ entries: [WireNotification]) -> Set<String> { Set(entries.filter { !$0.read }.map(\.id)) }

  private func mark(_ ids: Set<String>, save: () async throws(DuskError) -> Void) async throws(DuskError) {
    try await known.change({ Self.set(&$0, ids, read: true) }, undo: { Self.set(&$0, ids, read: false) }, save: save)
    Self.set(&arrived, ids, read: true)
  }

  private func edit(_ change: (inout [WireNotification]) -> Void) {
    if known.value == nil { change(&arrived) }
    known.change(change)
  }

  private static func set(_ entries: inout [WireNotification], _ ids: Set<String>, read: Bool) {
    for index in entries.indices where ids.contains(entries[index].id) { entries[index].read = read }
  }

  func forget() {
    known.open(nil)
    arrived = []
  }

  func apply(notify value: JSONValue) {
    guard let object = value.objectValue, let data = try? JSONEncoder().encode(object),
          let entry = try? JSONDecoder().decode(WireNotification.self, from: data) else { return }
    edit { entries in
      entries.removeAll { $0.id == entry.id }
      entries.insert(entry, at: 0)
    }
  }

  /// `notifications.read {threadId?, ids?}`: read somewhere else.
  func apply(read raw: JSONObject) {
    let ids = Set(raw["ids"]?.arrayValue?.compactMap(\.stringValue) ?? [])
    let thread = raw["threadId"]?.stringValue
    edit { entries in
      for index in entries.indices where ids.contains(entries[index].id) || (thread != nil && entries[index].threadId == thread) { entries[index].read = true }
    }
  }
}
