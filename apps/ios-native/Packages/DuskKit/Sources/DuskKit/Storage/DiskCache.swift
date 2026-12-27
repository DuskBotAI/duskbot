import Foundation
import Synchronization

/// The last home list and the newest rows of recently opened threads, kept per place in the caches directory, so a
/// cold open (offline, or before the place answers) shows the chats and their transcripts at once. Reads are small and
/// synchronous; writes happen off the main thread. The system may clear caches at any time, which only costs a wait.
public struct DiskCache: Sendable, Equatable {
  /// Rows kept per thread: enough for a screenful and some scroll-back.
  static let rowsPerThread = 40

  private let root: URL

  /// `scope` names the place (its saved id, or the address a debug launch used).
  public init(scope: String, base: URL? = nil) {
    let caches = base ?? FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
    let safe = scope.map { $0.isLetter || $0.isNumber || $0 == "-" ? $0 : "_" }
    root = caches.appending(path: "dusk-cache").appending(path: String(safe))
  }

  struct Home: Codable {
    var bots: [WireBot]
    var groups: [WireGroup]
    var sections: [String]
  }

  struct Thread: Codable {
    var messages: [WireMessage]
    var hasMore: Bool
    var activeLeafId: String?
  }

  // MARK: home

  func saveHome(_ snapshot: BotsSnapshot) {
    write(Home(bots: snapshot.bots, groups: snapshot.groups, sections: snapshot.sections), to: "home.json")
  }

  func savePreviews(_ previews: [String: ChatPreview]) {
    write(previews, to: "previews.json")
  }

  func loadPreviews() -> [String: ChatPreview]? {
    read("previews.json")
  }

  func loadHome() -> BotsSnapshot? {
    guard let home: Home = read("home.json") else { return nil }
    return BotsSnapshot(bots: home.bots, groups: home.groups, sections: home.sections)
  }

  // MARK: threads

  func saveThread(_ id: String, page: MessagesPage) {
    let rows = page.messages.filter { !$0.id.hasPrefix(ChatStore.localPrefix) }.suffix(Self.rowsPerThread)
    // a page cut short has older rows on the place
    let hasMore = page.hasMore || rows.count < page.messages.filter { !$0.id.hasPrefix(ChatStore.localPrefix) }.count
    write(Thread(messages: Array(rows), hasMore: hasMore, activeLeafId: page.activeLeafId), to: "thread-\(Self.fileSafe(id)).json")
  }

  func loadThread(_ id: String) -> MessagesPage? {
    guard let thread: Thread = read("thread-\(Self.fileSafe(id)).json") else { return nil }
    return MessagesPage(messages: thread.messages, hasMore: thread.hasMore, activeLeafId: thread.activeLeafId)
  }

  // MARK: what screens last showed

  /// The same answers in memory, by place folder: a screen opened again reads no file, and what may not be written to
  /// the phone lives only here.
  private static let held = Mutex<[URL: [String: any Sendable]]>([:])

  func keep<T: Codable & Sendable>(_ value: T, as name: String, onDisk: Bool) {
    Self.held.withLock { $0[root, default: [:]][name] = value }
    if onDisk { write(value, to: "last-\(Self.fileSafe(name)).json") }
  }

  func kept<T: Codable & Sendable>(_ name: String) -> T? {
    if let value = Self.held.withLock({ $0[root]?[name] }) as? T { return value }
    guard let value: T = read("last-\(Self.fileSafe(name)).json") else { return nil }
    Self.held.withLock { $0[root, default: [:]][name] = value }
    return value
  }

  /// Empties the memory copy, as a fresh launch finds it (tests).
  func dropHeld() { _ = Self.held.withLock { $0.removeValue(forKey: root) } }

  /// The place's bots, for clearing what the app keeps per bot when the place is forgotten.
  public func cachedBots() -> [WireBot] {
    loadHome()?.bots ?? []
  }

  /// Deletes everything kept for this place (it was forgotten). Runs after any write already queued for it.
  public func remove() {
    let folder = root
    dropHeld()
    Self.files.async {
      try? FileManager.default.removeItem(at: folder)
    }
  }

  // MARK: files

  /// One queue for every write and delete, so they land in the order they were asked for.
  private static let files = DispatchQueue(label: "bot.dusk.cache", qos: .utility)

  /// Waits for every write and delete asked for so far (tests).
  static func settle() { files.sync {} }

  private static func fileSafe(_ id: String) -> String {
    String(id.map { $0.isLetter || $0.isNumber || $0 == "-" ? $0 : "_" })
  }

  private func read<T: Decodable>(_ name: String) -> T? {
    guard let data = try? Data(contentsOf: root.appending(path: name)) else { return nil }
    return try? JSONDecoder().decode(T.self, from: data)
  }

  private func write<T: Encodable & Sendable>(_ value: T, to name: String) {
    let url = root.appending(path: name)
    let folder = root
    Self.files.async {
      guard let data = try? JSONEncoder().encode(value) else { return }
      try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
  }
}
