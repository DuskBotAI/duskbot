import Foundation
import Testing
@testable import DuskKit

/// Byte-safe file downloads and "Delete from here down" against the fixture (skipped without one), on a new thread of
/// the first bot so the seeded chats are left alone.
@Suite(.serialized, .enabled(if: Fixture.enabled, "set DUSK_FIXTURE_URL and DUSK_FIXTURE_TOKEN"))
struct FileAndTruncateTests {
  let client: APIClient

  init() throws {
    client = try APIClient(baseURL: Fixture.url!, token: Fixture.token!).gated(by: .open)
  }

  @Test func `a sent file downloads byte for byte with progress, and deleting from it hides it`() async throws {
    let bot = try #require(try await client.bots(messages: 1).bots.first)
    let (_, task) = try await client.newThread(botId: bot.id)
    // an 8-bit WAV whose samples run through every byte value, so any text decoding on the way would show
    let bytes = Self.wav(Data((0..<4096).map { UInt8(truncatingIfNeeded: $0 &* 7) }))
    let uploaded = try await client.uploadFile(bytes, name: "every byte.wav", mime: "audio/wav")
    let tag = UploadedAttachment(path: uploaded.path, name: uploaded.name, isImage: false).tag
    let first = try await client.send(botId: bot.id, OutgoingMessage(text: "first", threadId: task.threadId))
    guard case .sent = first else { Issue.record("first not sent"); return }
    try await idle(bot.id, task.threadId)
    let outcome = try await client.send(botId: bot.id, OutgoingMessage(text: "here it is\n\n\(tag)", threadId: task.threadId))
    guard case .sent(_, let stored, _) = outcome else { Issue.record("not sent: \(outcome)"); return }

    let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let destination = folder.appendingPathComponent("every byte.wav")
    let shares = Shares()
    try await client.downloadFile(threadId: task.threadId, messageId: stored.id, path: uploaded.path, to: destination,
                                  expectedBytes: bytes.count) { shares.add($0) }
    #expect(try Data(contentsOf: destination) == bytes)
    #expect(shares.values.last == 1)
    #expect(try FileManager.default.contentsOfDirectory(atPath: folder.path) == ["every byte.wav"])

    // a path the message doesn't share is refused, and nothing is left behind
    let refused = folder.appendingPathComponent("nope.wav")
    await #expect(throws: DuskError.self) {
      try await client.downloadFile(threadId: task.threadId, messageId: stored.id, path: "/etc/hosts", to: refused)
    }
    #expect(!FileManager.default.fileExists(atPath: refused.path))

    try await idle(bot.id, task.threadId)
    let leaf = try await client.truncate(botId: bot.id, messageId: stored.id, threadId: task.threadId)
    #expect(leaf != nil)
    #expect(leaf == stored.parentId)
    let page = try await client.messages(threadId: task.threadId)
    #expect(page.activeLeafId == leaf)
  }

  static func wav(_ samples: Data) -> Data {
    func le32(_ v: Int) -> Data { withUnsafeBytes(of: UInt32(v).littleEndian) { Data($0) } }
    func le16(_ v: Int) -> Data { withUnsafeBytes(of: UInt16(v).littleEndian) { Data($0) } }
    var out = Data("RIFF".utf8) + le32(36 + samples.count) + Data("WAVEfmt ".utf8)
    out += le32(16) + le16(1) + le16(1) + le32(8000) + le32(8000) + le16(1) + le16(8)
    return out + Data("data".utf8) + le32(samples.count) + samples
  }

  /// Waits until the thread's turn is over (the place refuses to delete while it runs).
  private func idle(_ botId: String, _ threadId: String) async throws {
    let deadline = ContinuousClock.now + .seconds(30)
    while ContinuousClock.now < deadline {
      let bot = try await client.bots(messages: 1, selected: botId).bots.first { $0.id == botId }
      let busy = bot?.tasks.first { $0.threadId == threadId }?.busy ?? bot?.busy ?? false
      if !busy { return }
      try await Task.sleep(for: .milliseconds(300))
    }
  }
}

private final class Shares: @unchecked Sendable {
  private let lock = NSLock()
  private var list: [Double] = []
  var values: [Double] { lock.withLock { list } }
  func add(_ value: Double) { lock.withLock { list.append(value) } }
}
