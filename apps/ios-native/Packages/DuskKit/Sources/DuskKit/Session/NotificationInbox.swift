import Foundation
import Observation

/// The place's notification inbox: loaded on demand, kept current by `notify` frames, read marks saved optimistically.
@MainActor
@Observable
public final class NotificationInbox {
  public enum State: Sendable, Equatable { case idle, loading, loaded, failed }

  public private(set) var entries: [WireNotification] = []
  public private(set) var state: State = .idle

  @ObservationIgnored var client: APIClient?

  init() {}

  public var unreadCount: Int { entries.filter { !$0.read }.count }

  public func load() async {
    guard let client else {
      state = .failed
      return
    }
    if entries.isEmpty { state = .loading }
    do throws(DuskError) {
      entries = try await client.notifications()
      state = .loaded
    } catch {
      if entries.isEmpty { state = .failed }
    }
  }

  /// Marks everything read at once; puts the unread marks back if the place refuses.
  public func readAll() async throws(DuskError) {
    guard let client else { throw .network(code: -1, description: "not connected") }
    let before = entries
    entries = entries.map { var entry = $0; entry.read = true; return entry }
    do throws(DuskError) {
      try await client.readAllNotifications()
    } catch {
      entries = before
      throw error
    }
  }

  /// Marks these entries read; puts them back if the place refuses.
  public func read(_ ids: [String]) async throws(DuskError) {
    guard let client else { throw .network(code: -1, description: "not connected") }
    let unread = Set(ids).intersection(entries.filter { !$0.read }.map(\.id))
    guard !unread.isEmpty else { return }
    setRead(unread, true)
    do throws(DuskError) {
      for id in unread { try await client.readNotification(id: id) }
    } catch {
      setRead(unread, false)
      throw error
    }
  }

  func forget() {
    entries = []
    state = .idle
  }

  func apply(notify value: JSONValue) {
    guard let object = value.objectValue, let data = try? JSONEncoder().encode(object),
          let entry = try? JSONDecoder().decode(WireNotification.self, from: data) else { return }
    entries.removeAll { $0.id == entry.id }
    entries.insert(entry, at: 0)
  }

  /// `notifications.read {threadId?, ids?}`: read somewhere else.
  func apply(read raw: JSONObject) {
    let ids = Set(raw["ids"]?.arrayValue?.compactMap(\.stringValue) ?? [])
    let thread = raw["threadId"]?.stringValue
    entries = entries.map { entry in
      var entry = entry
      if ids.contains(entry.id) || (thread != nil && entry.threadId == thread) { entry.read = true }
      return entry
    }
  }

  private func setRead(_ ids: Set<String>, _ read: Bool) {
    entries = entries.map { entry in
      var entry = entry
      if ids.contains(entry.id) { entry.read = read }
      return entry
    }
  }
}
