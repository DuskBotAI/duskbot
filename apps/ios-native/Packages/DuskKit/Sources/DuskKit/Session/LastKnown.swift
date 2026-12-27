import Foundation
import Observation

/// What a screen reads from its place, shown by one rule: the last known answer at once, refreshed quietly behind it.
/// `waiting` turns true only on a first read that has nothing to show and takes noticeable time, `failed` only when
/// there is nothing to show instead, and an answer already on screen is only ever replaced by a newer one.
@MainActor
@Observable
public final class LastKnown<Value: Codable & Sendable & Equatable> {
  public private(set) var value: Value?
  public private(set) var waiting = false
  public private(set) var failed = false

  @ObservationIgnored private let name: String
  @ObservationIgnored private let onDisk: Bool
  @ObservationIgnored private let patience: Duration
  @ObservationIgnored private var cache: DiskCache?
  /// Bumped when the place changes, so an answer from the one before is dropped.
  @ObservationIgnored private var epoch = 0
  /// Bumped by every change made on this phone, so an answer read before it is not taken for the newest.
  @ObservationIgnored private var revision = 0
  @ObservationIgnored private var saving = 0
  @ObservationIgnored private var reading = 0
  @ObservationIgnored private var asked = 0
  @ObservationIgnored private var taken = 0

  /// `onDisk: false` keeps the answer only while the app runs, for what should not be written to the phone.
  public init(_ name: String, onDisk: Bool = true, patience: Duration = .milliseconds(400)) {
    self.name = name
    self.onDisk = onDisk
    self.patience = patience
  }

  /// Shows what `cache` holds. Opening the place that is already open changes nothing.
  func open(_ cache: DiskCache?) {
    guard cache != self.cache else { return }
    self.cache = cache
    epoch += 1
    reading = 0
    saving = 0
    waiting = false
    failed = false
    value = cache?.kept(name)
  }

  /// Reads a newer answer. `read` returns nil when its answer no longer belongs here.
  public func load(_ read: () async throws(DuskError) -> Value?) async {
    let place = epoch
    asked += 1
    let mine = asked
    reading += 1
    if failed {
      failed = false
      waiting = true
    }
    let patience = patience
    let clock = Task { [weak self] in
      try? await Task.sleep(for: patience)
      guard !Task.isCancelled, let self, epoch == place, value == nil else { return }
      waiting = true
    }
    defer {
      clock.cancel()
      if epoch == place {
        reading -= 1
        if reading == 0 || value != nil { waiting = false }
      }
    }
    do throws(DuskError) {
      for attempt in 1...3 {
        let before = revision
        guard let answer = try await read(), epoch == place, mine > taken, saving == 0 else { return }
        if before != revision, attempt < 3 { continue }
        taken = mine
        show(answer)
        return
      }
    } catch {
      guard epoch == place, value == nil, reading == 1, error != .cancelled, !Task.isCancelled else { return }
      failed = true
    }
  }

  /// Changes the answer here, as the place already did or just said. With no answer yet there is nothing to change,
  /// and a read under way asks again.
  public func change(_ edit: (inout Value) -> Void) {
    revision += 1
    guard var next = value else { return }
    edit(&next)
    show(next)
  }

  /// Changes the answer at once while `save` tells the place; `undo` puts it back when the place refuses.
  public func change(_ edit: (inout Value) -> Void, undo: (inout Value) -> Void, save: () async throws(DuskError) -> Void) async throws(DuskError) {
    let place = epoch
    change(edit)
    saving += 1
    defer {
      if epoch == place {
        saving -= 1
        revision += 1
      }
    }
    do throws(DuskError) {
      try await save()
    } catch {
      if epoch == place { change(undo) }
      throw error
    }
  }

  private func show(_ next: Value) {
    failed = false
    waiting = false
    if next != value { value = next }
    cache?.keep(next, as: name, onDisk: onDisk)
  }
}

extension LastKnown {
  /// Shows what this phone last knew about the session's place, before anything is asked.
  public func open(in session: DuskSession) { open(session.chat.cache) }

  /// Reads from the session's place, once it has answered when it is still connecting.
  public func load(from session: DuskSession, _ read: (APIClient) async throws(DuskError) -> Value) async {
    open(in: session)
    await load { () async throws(DuskError) -> Value? in
      while session.client == nil, session.phase == .connecting, !Task.isCancelled { try? await Task.sleep(for: .milliseconds(100)) }
      guard let client = session.client else { throw .network(code: -1, description: "not connected") }
      let place = session.shownPlaceId
      let answer = try await read(client)
      return session.shownPlaceId == place ? answer : nil
    }
  }
}
