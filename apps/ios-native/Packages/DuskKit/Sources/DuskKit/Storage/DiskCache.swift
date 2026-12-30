import Foundation

/// The last home list and the newest rows of recently opened threads, kept per place in the caches directory, so a
/// cold open (offline, or before the place answers) shows the chats and their transcripts at once. Reads are small and
/// synchronous; writes happen off the main thread. The system may clear caches at any time, which only costs a wait.
public struct DiskCache: Sendable {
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

  /// The place's bots, for clearing what the app keeps per bot when the place is forgotten.
  public func cachedBots() -> [WireBot] {
    loadHome()?.bots ?? []
  }

  /// Deletes everything kept for this place (it was forgotten). Runs after any write already queued for it.
  public func remove() {
    let folder = root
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
