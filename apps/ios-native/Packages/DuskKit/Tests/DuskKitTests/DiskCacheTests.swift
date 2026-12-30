import Foundation
import Testing
@testable import DuskKit

@Suite struct DiskCacheTests {
  let base = FileManager.default.temporaryDirectory.appending(path: "dusk-cache-tests-\(UUID().uuidString)")

  private func eventually<T>(_ read: () -> T?) async -> T? {
    for _ in 0..<100 {
      if let value = read() { return value }
      try? await Task.sleep(for: .milliseconds(20))
    }
    return nil
  }

  @Test func `a thread keeps its newest rows and drops unsent local ones`() async throws {
    let cache = DiskCache(scope: "place/one", base: base)
    var messages = (0..<50).map { WireMessage(id: "m\($0)", role: $0 % 2 == 0 ? "user" : "bot", text: "row \($0)", at: EpochMillis($0)) }
    messages.append(WireMessage(id: "local-x", role: "user", text: "unsent", at: 99, sendId: "x"))
    cache.saveThread("t:1", page: MessagesPage(messages: messages, hasMore: false, activeLeafId: "m49"))
    let page = try #require(await eventually { cache.loadThread("t:1") })
    #expect(page.messages.count == DiskCache.rowsPerThread)
    #expect(page.messages.last?.id == "m49")
    #expect(page.hasMore)
    #expect(page.activeLeafId == "m49")
  }

  @Test func `nothing cached reads as nil`() {
    #expect(DiskCache(scope: "empty", base: base).loadThread("none") == nil)
    #expect(DiskCache(scope: "empty", base: base).loadHome() == nil)
  }
}
