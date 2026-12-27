import Foundation
import Testing
@testable import DuskKit

/// A read the test answers when it chooses to.
@MainActor private final class Gate {
  private var waiting: [CheckedContinuation<Result<[String]?, DuskError>, Never>] = []
  private(set) var asked = 0

  func read() async throws(DuskError) -> [String]? {
    asked += 1
    return try await withCheckedContinuation { waiting.append($0) }.get()
  }

  func answer(_ result: Result<[String]?, DuskError>, at index: Int = 0) async {
    for _ in 0..<200 where waiting.count <= index { try? await Task.sleep(for: .milliseconds(5)) }
    waiting.remove(at: index).resume(returning: result)
  }

  func untilAsked(_ times: Int) async {
    for _ in 0..<200 where asked < times { try? await Task.sleep(for: .milliseconds(5)) }
  }
}

@MainActor
@Suite struct LastKnownTests {
  private let cache = DiskCache(scope: "last-known-\(UUID().uuidString)", base: FileManager.default.temporaryDirectory)
  private let down = DuskError.network(code: -1, description: "down")

  private func list(patience: Duration = .seconds(30), onDisk: Bool = true) -> LastKnown<[String]> {
    let list = LastKnown<[String]>("list", onDisk: onDisk, patience: patience)
    list.open(cache)
    return list
  }

  private func soon(_ met: () -> Bool) async -> Bool {
    for _ in 0..<200 {
      if met() { return true }
      try? await Task.sleep(for: .milliseconds(5))
    }
    return met()
  }

  @Test func `a quick first read never shows waiting`() async {
    let list = list(), gate = Gate()
    let load = Task { await list.load(gate.read) }
    await gate.untilAsked(1)
    #expect(!list.waiting && !list.failed && list.value == nil)
    await gate.answer(.success(["a"]))
    await load.value
    #expect(list.value == ["a"] && !list.waiting)
  }

  @Test func `a slow first read shows waiting, then its answer`() async {
    let list = list(patience: .milliseconds(20)), gate = Gate()
    let load = Task { await list.load(gate.read) }
    #expect(await soon { list.waiting })
    await gate.answer(.success(["a"]))
    await load.value
    #expect(list.value == ["a"] && !list.waiting)
  }

  @Test func `an answer on screen stays through a slow refresh and a failed one`() async {
    let list = list(patience: .milliseconds(1)), gate = Gate()
    let first = Task { await list.load(gate.read) }
    await gate.answer(.success(["a"]))
    await first.value
    let second = Task { await list.load(gate.read) }
    await gate.untilAsked(2)
    try? await Task.sleep(for: .milliseconds(60))
    #expect(list.value == ["a"] && !list.waiting)
    await gate.answer(.failure(down))
    await second.value
    #expect(list.value == ["a"] && !list.waiting && !list.failed)
  }

  @Test func `empty is an answer: it is not waiting, and it is not a failure`() async {
    let list = list(patience: .milliseconds(1)), gate = Gate()
    let first = Task { await list.load(gate.read) }
    await gate.answer(.success([]))
    await first.value
    let second = Task { await list.load(gate.read) }
    await gate.untilAsked(2)
    try? await Task.sleep(for: .milliseconds(60))
    #expect(list.value == [] && !list.waiting && !list.failed)
    await gate.answer(.success(["b"]))
    await second.value
    #expect(list.value == ["b"])
  }

  @Test func `a first read that fails says so, and trying again shows waiting at once`() async {
    let list = list(), gate = Gate()
    let first = Task { await list.load(gate.read) }
    await gate.answer(.failure(down))
    await first.value
    #expect(list.failed && list.value == nil && !list.waiting)
    let second = Task { await list.load(gate.read) }
    await gate.untilAsked(2)
    #expect(list.waiting && !list.failed)
    await gate.answer(.success(["a"]))
    await second.value
    #expect(list.value == ["a"] && !list.waiting && !list.failed)
  }

  @Test func `leaving a screen mid-read is not a failure`() async {
    let list = list(), gate = Gate()
    let load = Task { await list.load(gate.read) }
    await gate.untilAsked(1)
    load.cancel()
    await gate.answer(.failure(down))
    await load.value
    #expect(!list.failed && !list.waiting)
  }

  @Test func `a screen opened again shows the last answer at once, also after a relaunch`() async {
    let gate = Gate(), first = list()
    let load = Task { await first.load(gate.read) }
    await gate.answer(.success(["a"]))
    await load.value
    #expect(list().value == ["a"])
    DiskCache.settle()
    cache.dropHeld()
    #expect(list().value == ["a"])
    cache.remove()
  }

  @Test func `what may not be written to the phone is gone after a relaunch`() async {
    let gate = Gate(), first = list(onDisk: false)
    let load = Task { await first.load(gate.read) }
    await gate.answer(.success(["secret"]))
    await load.value
    #expect(list(onDisk: false).value == ["secret"])
    DiskCache.settle()
    cache.dropHeld()
    #expect(list(onDisk: false).value == nil)
  }

  @Test func `another place shows its own answers, and a late answer from the first is dropped`() async {
    let list = list(), gate = Gate()
    let other = DiskCache(scope: "last-known-\(UUID().uuidString)", base: FileManager.default.temporaryDirectory)
    other.keep(["theirs"], as: "list", onDisk: false)
    let load = Task { await list.load(gate.read) }
    await gate.untilAsked(1)
    list.open(other)
    #expect(list.value == ["theirs"])
    await gate.answer(.success(["ours"]))
    await load.value
    #expect(list.value == ["theirs"])
    let kept: [String]? = other.kept("list")
    #expect(kept == ["theirs"])
  }

  @Test func `forgetting a place drops what its screens showed`() async {
    cache.keep(["a"], as: "list", onDisk: true)
    cache.remove()
    DiskCache.settle()
    #expect(list().value == nil)
  }

  @Test func `a read under way never undoes a change made on the phone`() async throws {
    let list = list(), gate = Gate(), save = Gate()
    let first = Task { await list.load(gate.read) }
    await gate.answer(.success(["off"]))
    await first.value
    let refresh = Task { await list.load(gate.read) }
    await gate.untilAsked(2)
    let change = Task { try await list.change({ $0 = ["on"] }, undo: { $0 = ["off"] }) { () async throws(DuskError) in _ = try await save.read() } }
    #expect(await soon { list.value == ["on"] })
    await gate.answer(.success(["off"]))
    await refresh.value
    #expect(list.value == ["on"])
    await save.answer(.success(nil))
    try await change.value
    #expect(list.value == ["on"])
  }

  @Test func `a change the place refuses is put back`() async {
    let list = list(), gate = Gate()
    let first = Task { await list.load(gate.read) }
    await gate.answer(.success(["off"]))
    await first.value
    await #expect(throws: down) {
      try await list.change({ $0 = ["on"] }, undo: { $0 = ["off"] }) { () async throws(DuskError) in throw down }
    }
    #expect(list.value == ["off"])
  }

  @Test func `the older of two reads never replaces the newer`() async {
    let list = list(), gate = Gate()
    let older = Task { await list.load(gate.read) }
    await gate.untilAsked(1)
    let newer = Task { await list.load(gate.read) }
    await gate.untilAsked(2)
    await gate.answer(.success(["new"]), at: 1)
    await newer.value
    await gate.answer(.success(["old"]))
    await older.value
    #expect(list.value == ["new"])
  }
}

@MainActor
@Suite struct ModelsLastKnownTests {
  @Test func `the models of a place show from its cache before it answers, and go when it is left`() throws {
    let raw = #"[{"instanceId":"g","driverKind":"geminiAgent","displayName":"Gemini","snapshot":{"state":"available"},"models":{"default":"m","options":[{"id":"m","label":"M"}]},"cli":{"path":"/x"}}]"#
    let instances = try JSONDecoder().decode([EngineInstance].self, from: Data(raw.utf8))
    let cache = DiskCache(scope: "models-\(UUID().uuidString)", base: FileManager.default.temporaryDirectory)
    cache.keep(instances, as: "instances", onDisk: true)
    DiskCache.settle()
    cache.dropHeld()
    let home = HomeStore(), models = ModelStore(), chat = ChatStore(live: LiveTurnsStore())
    chat.home = home
    models.home = home
    chat.cache = cache
    #expect(models.available.map(\.displayName) == ["Gemini"])
    #expect(models.available.first?.models.map(\.id) == ["m"] && models.available.first?.mark == .named("gemini"))
    #expect(models.instances.first?.raw["cli"] == nil)
    home.forget()
    #expect(models.instances.isEmpty)
    cache.remove()
  }
}

@Suite struct EngineMarkTests {
  private static let repo = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../../../../../").standardizedFileURL

  private func instance(_ kind: String, icon: String? = nil, name: String = "My agent") throws -> EngineInstance {
    try JSONDecoder().decode(EngineInstance.self, from: Data(#"{"instanceId":"i","driverKind":"\#(kind)","displayName":"\#(name)"\#(icon.map { ",\"icon\":\($0)" } ?? "")}"#.utf8))
  }

  private func cases(_ source: String, from start: String, to end: String) throws -> [String] {
    let from = try #require(source.range(of: start)).upperBound
    let to = try #require(source.range(of: end, range: from..<source.endIndex)).lowerBound
    return source[from..<to].matches(of: /case "(\w+)":/).map { String($0.1) }
  }

  @Test func `every engine and icon the web app has a mark for has one here, and its file`() throws {
    let source = try String(contentsOf: Self.repo.appending(path: "src/components/ProviderIcons.tsx"), encoding: .utf8)
    let drivers = try cases(source, from: "export function ProviderMark(", to: "export function PresetProviderMark(")
    let presets = try cases(source, from: "export function PresetProviderMark(", to: "export function InstanceProviderMark(")
    #expect(drivers.count > 20 && presets.count > 10)
    let names = drivers.map { ($0, EngineMark.driver($0)) } + presets.map { ($0, EngineMark.preset($0)) }
    for (kind, name) in names {
      let name = try #require(name, "no mark for \(kind)")
      let file = Self.repo.appending(path: "apps/ios-native/App/Resources/Assets.xcassets/ProviderMarks/\(name).imageset/\(name).svg")
      #expect(FileManager.default.fileExists(atPath: file.path), "\(name)")
    }
  }

  @Test func `an instance's own icon wins, and an unknown engine gets its letter`() throws {
    #expect(try instance("codex").mark == .named("openai"))
    #expect(try instance("codex", icon: #"{"kind":"preset","preset":"azure"}"#).mark == .named("azure"))
    #expect(try instance("codex", icon: #"{"kind":"preset","preset":"later"}"#).mark == .named("openai"))
    #expect(try instance("codex", icon: #"{"kind":"custom","dataUrl":"data:image/png;base64,AAEC"}"#).mark == .picture(Data([0, 1, 2])))
    #expect(try instance("codex", icon: #"{"kind":"custom","dataUrl":"https://example.com/a.png"}"#).mark == .named("openai"))
    #expect(try instance("customAcp").mark == .letter("M"))
    #expect(try instance("customAcp", name: "").mark == .letter("?"))
  }
}
